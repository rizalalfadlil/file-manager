use std::collections::{HashMap, HashSet};
use std::fs::Metadata;
use std::io::Cursor;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Mutex, OnceLock};

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use image::{ImageFormat, RgbaImage};
use windows::core::{w, HSTRING, PCWSTR, PWSTR};
use windows::Win32::Graphics::Gdi::{
    CreateCompatibleDC, DeleteDC, DeleteObject, GetDIBits, GetObjectW, BITMAP, BITMAPINFO,
    BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
};
use windows::Win32::Storage::FileSystem::FILE_ATTRIBUTE_NORMAL;
use windows::Win32::System::Registry::{
    RegCloseKey, RegEnumKeyExW, RegEnumValueW, RegGetValueW, RegOpenKeyExW, HKEY,
    HKEY_CLASSES_ROOT, HKEY_CURRENT_USER, KEY_READ, RRF_RT_REG_DWORD, RRF_RT_REG_SZ,
};
use windows::Win32::UI::Shell::{
    AssocQueryStringW, SHGetFileInfoW, ShellExecuteW, ASSOCF_NONE, ASSOCSTR_EXECUTABLE,
    ASSOCSTR_FRIENDLYAPPNAME, SHFILEINFOW, SHGFI_ICON, SHGFI_LARGEICON, SHGFI_USEFILEATTRIBUTES,
};
use windows::Win32::UI::WindowsAndMessaging::{
    DestroyIcon, GetIconInfo, SystemParametersInfoW, HICON, ICONINFO, SPIF_SENDCHANGE,
    SPIF_UPDATEINIFILE, SPI_SETDESKWALLPAPER, SW_NORMAL,
};

use crate::models::OpenWithApp;

const FILE_ATTRIBUTE_HIDDEN: u32 = 0x2;
const FILE_ATTRIBUTE_SYSTEM: u32 = 0x4;

static EXT_ICON_CACHE: OnceLock<Mutex<HashMap<String, Option<String>>>> = OnceLock::new();
static EXE_ICON_CACHE: OnceLock<Mutex<HashMap<String, Option<String>>>> = OnceLock::new();

pub fn is_hidden(path: &Path, metadata: &Metadata) -> bool {
    let attrs = metadata.file_attributes();
    if (attrs & FILE_ATTRIBUTE_HIDDEN) != 0 || (attrs & FILE_ATTRIBUTE_SYSTEM) != 0 {
        return true;
    }
    path.file_name()
        .and_then(|n| n.to_str())
        .map(|n| n.starts_with('.'))
        .unwrap_or(false)
}

pub fn format_permissions(metadata: &Metadata) -> String {
    if metadata.permissions().readonly() {
        "Read-only".to_string()
    } else {
        "Read & Write".to_string()
    }
}

pub fn open_in_terminal(path: &Path) -> Result<(), String> {
    let target = if path.is_dir() {
        path
    } else {
        path.parent().unwrap_or(path)
    };

    if Command::new("wt").arg("-d").arg(target).spawn().is_ok() {
        return Ok(());
    }

    if Command::new("powershell")
        .args([
            "-NoExit",
            "-Command",
            &format!("Set-Location -LiteralPath '{}'", target.display()),
        ])
        .spawn()
        .is_ok()
    {
        return Ok(());
    }

    Command::new("cmd")
        .args(["/K", "cd", "/d", &target.to_string_lossy()])
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Failed to open terminal: {e}"))
}

pub fn open_with(path: &Path) -> Result<(), String> {
    if path.is_dir() {
        return Command::new("explorer.exe")
            .arg(path)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed to open folder in Explorer: {e}"));
    }

    let file = HSTRING::from(path);
    let result = unsafe { ShellExecuteW(None, w!("openas"), &file, None, None, SW_NORMAL) };
    let code = result.0 as usize;
    if code <= 32 {
        return Err(format!("Failed to open 'Open with' dialog (error {code})"));
    }
    Ok(())
}

unsafe fn hicon_to_png_data_url(hicon: HICON) -> Option<String> {
    if hicon.is_invalid() {
        return None;
    }

    let mut icon_info = ICONINFO::default();
    if unsafe { GetIconInfo(hicon, &mut icon_info) }.is_err() {
        return None;
    }

    let hbm = if !icon_info.hbmColor.is_invalid() {
        icon_info.hbmColor
    } else {
        icon_info.hbmMask
    };

    let mut bmp = BITMAP::default();
    let got_obj = unsafe {
        GetObjectW(
            hbm.into(),
            std::mem::size_of::<BITMAP>() as i32,
            Some(&mut bmp as *mut BITMAP as *mut std::ffi::c_void),
        )
    };

    let mut result_url = None;
    if got_obj > 0 && bmp.bmWidth > 0 && bmp.bmHeight > 0 {
        let width = bmp.bmWidth as u32;
        let height = bmp.bmHeight as u32;
        let mut bi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width as i32,
                biHeight: -(height as i32), // top-down
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };

        let mut pixels = vec![0u8; (width * height * 4) as usize];
        let hdc = unsafe { CreateCompatibleDC(None) };
        if !hdc.is_invalid() {
            let scanlines = unsafe {
                GetDIBits(
                    hdc,
                    hbm,
                    0,
                    height,
                    Some(pixels.as_mut_ptr() as *mut std::ffi::c_void),
                    &mut bi,
                    DIB_RGB_COLORS,
                )
            };
            unsafe {
                let _ = DeleteDC(hdc);
            }

            if scanlines > 0 {
                let mut has_alpha = false;
                for chunk in pixels.chunks_exact_mut(4) {
                    chunk.swap(0, 2); // BGRA -> RGBA
                    if chunk[3] != 0 {
                        has_alpha = true;
                    }
                }
                if !has_alpha {
                    for chunk in pixels.chunks_exact_mut(4) {
                        chunk[3] = 255;
                    }
                }

                if let Some(img) = RgbaImage::from_raw(width, height, pixels) {
                    let mut buf = Cursor::new(Vec::new());
                    if img.write_to(&mut buf, ImageFormat::Png).is_ok() {
                        let encoded = BASE64.encode(buf.into_inner());
                        result_url = Some(format!("data:image/png;base64,{encoded}"));
                    }
                }
            }
        }
    }

    unsafe {
        if !icon_info.hbmColor.is_invalid() {
            let _ = DeleteObject(icon_info.hbmColor.into());
        }
        if !icon_info.hbmMask.is_invalid() {
            let _ = DeleteObject(icon_info.hbmMask.into());
        }
    }

    result_url
}

fn extract_icon_from_path(path_str: &str, use_file_attrs: bool) -> Option<String> {
    let mut sfi = SHFILEINFOW::default();
    let flags = SHGFI_ICON
        | SHGFI_LARGEICON
        | if use_file_attrs {
            SHGFI_USEFILEATTRIBUTES
        } else {
            Default::default()
        };
    let wide = HSTRING::from(path_str);
    let res = unsafe {
        SHGetFileInfoW(
            &wide,
            FILE_ATTRIBUTE_NORMAL,
            Some(&mut sfi),
            std::mem::size_of::<SHFILEINFOW>() as u32,
            flags,
        )
    };
    if res == 0 || sfi.hIcon.is_invalid() {
        return None;
    }
    let png = unsafe { hicon_to_png_data_url(sfi.hIcon) };
    unsafe {
        let _ = DestroyIcon(sfi.hIcon);
    }
    png
}

fn get_cached_exe_icon(exe_path: &str) -> Option<String> {
    let cache = EXE_ICON_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    let key = exe_path.to_lowercase();
    if let Ok(guard) = cache.lock() {
        if let Some(found) = guard.get(&key) {
            return found.clone();
        }
    }
    let icon = extract_icon_from_path(exe_path, false);
    if let Ok(mut guard) = cache.lock() {
        guard.insert(key, icon.clone());
    }
    icon
}

fn assoc_query_string(ext_dot: &str, kind: windows::Win32::UI::Shell::ASSOCSTR) -> Option<String> {
    let ext_w = HSTRING::from(ext_dot);
    let mut len = 0u32;
    let _ = unsafe { AssocQueryStringW(ASSOCF_NONE, kind, &ext_w, None, None, &mut len) };
    if len == 0 {
        return None;
    }
    let mut buf = vec![0u16; len as usize];
    let hr = unsafe {
        AssocQueryStringW(
            ASSOCF_NONE,
            kind,
            &ext_w,
            None,
            Some(PWSTR(buf.as_mut_ptr())),
            &mut len,
        )
    };
    if hr.is_err() {
        return None;
    }
    let trimmed_len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    let s = String::from_utf16_lossy(&buf[..trimmed_len]).trim().to_string();
    if s.is_empty() {
        None
    } else {
        Some(s)
    }
}

fn is_generic_windows_handler(exe: &str) -> bool {
    let lower = exe.to_lowercase();
    lower.ends_with("rundll32.exe")
        || lower.ends_with("shell32.dll")
        || lower.ends_with("openwith.exe")
        || lower.ends_with("explorer.exe")
}

pub fn get_file_app_icon(extension: &str) -> Option<String> {
    let clean_ext = extension.trim().trim_start_matches('.').to_lowercase();
    if clean_ext.is_empty() {
        return None;
    }

    let cache = EXT_ICON_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    if let Ok(guard) = cache.lock() {
        if let Some(found) = guard.get(&clean_ext) {
            return found.clone();
        }
    }

    let dot_ext = format!(".{clean_ext}");
    let icon = assoc_query_string(&dot_ext, ASSOCSTR_EXECUTABLE)
        .filter(|exe| !is_generic_windows_handler(exe) && Path::new(exe).exists())
        .and_then(|exe| get_cached_exe_icon(&exe));

    if let Ok(mut guard) = cache.lock() {
        guard.insert(clean_ext, icon.clone());
    }
    icon
}

fn resolve_command_on_path(bin: &str) -> Option<PathBuf> {
    if Path::new(bin).is_absolute() && Path::new(bin).exists() {
        return Some(PathBuf::from(bin));
    }
    let out = Command::new("where.exe").arg(bin).output().ok()?;
    if !out.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&out.stdout);
    stdout
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty() && Path::new(line).exists())
        .map(PathBuf::from)
}

fn find_first_existing(candidates: &[PathBuf]) -> Option<PathBuf> {
    candidates.iter().find(|p| p.exists()).cloned()
}

fn expand_env(var: &str) -> PathBuf {
    std::env::var_os(var)
        .map(PathBuf::from)
        .unwrap_or_default()
}

fn extract_exe_from_command_template(cmd_template: &str) -> Option<String> {
    let trimmed = cmd_template.trim();
    if trimmed.is_empty() {
        return None;
    }
    if let Some(rest) = trimmed.strip_prefix('"') {
        let end = rest.find('"')?;
        return Some(rest[..end].to_string());
    }
    let first = trimmed.split_whitespace().next()?;
    Some(first.to_string())
}

fn read_reg_sz(root: HKEY, subkey: &str, value_name: Option<&str>) -> Option<String> {
    let subkey_w = HSTRING::from(subkey);
    let val_w = value_name.map(HSTRING::from);
    let val_ptr = val_w
        .as_ref()
        .map(|s| PCWSTR(s.as_ptr()))
        .unwrap_or(PCWSTR::null());

    let mut size = 0u32;
    let status = unsafe {
        RegGetValueW(root, &subkey_w, val_ptr, RRF_RT_REG_SZ, None, None, Some(&mut size))
    };
    if status.0 != 0 || size == 0 {
        return None;
    }
    let mut buf = vec![0u16; (size as usize / 2) + 1];
    let status2 = unsafe {
        RegGetValueW(
            root,
            &subkey_w,
            val_ptr,
            RRF_RT_REG_SZ,
            None,
            Some(buf.as_mut_ptr() as *mut std::ffi::c_void),
            Some(&mut size),
        )
    };
    if status2.0 != 0 {
        return None;
    }
    let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    let s = String::from_utf16_lossy(&buf[..len]).trim().to_string();
    if s.is_empty() {
        None
    } else {
        Some(s)
    }
}

fn enum_reg_values(root: HKEY, subkey: &str) -> Vec<String> {
    let subkey_w = HSTRING::from(subkey);
    let mut hkey = HKEY::default();
    if unsafe { RegOpenKeyExW(root, &subkey_w, Some(0), KEY_READ, &mut hkey) }.0 != 0 {
        return Vec::new();
    }
    let mut names = Vec::new();
    let mut index = 0u32;
    loop {
        let mut name_buf = vec![0u16; 256];
        let mut name_len = name_buf.len() as u32;
        let status = unsafe {
            RegEnumValueW(
                hkey,
                index,
                Some(PWSTR(name_buf.as_mut_ptr())),
                &mut name_len,
                None,
                None,
                None,
                None,
            )
        };
        if status.0 != 0 {
            break;
        }
        let val_name = String::from_utf16_lossy(&name_buf[..name_len as usize]);
        if !val_name.is_empty() && val_name != "MRUList" {
            names.push(val_name);
        }
        index += 1;
    }
    unsafe {
        let _ = RegCloseKey(hkey);
    }
    names
}

fn enum_reg_subkeys(root: HKEY, subkey: &str) -> Vec<String> {
    let subkey_w = HSTRING::from(subkey);
    let mut hkey = HKEY::default();
    if unsafe { RegOpenKeyExW(root, &subkey_w, Some(0), KEY_READ, &mut hkey) }.0 != 0 {
        return Vec::new();
    }
    let mut keys = Vec::new();
    let mut index = 0u32;
    loop {
        let mut name_buf = vec![0u16; 256];
        let mut name_len = name_buf.len() as u32;
        let status = unsafe {
            RegEnumKeyExW(
                hkey,
                index,
                Some(PWSTR(name_buf.as_mut_ptr())),
                &mut name_len,
                None,
                None,
                None,
                None,
            )
        };
        if status.0 != 0 {
            break;
        }
        let name = String::from_utf16_lossy(&name_buf[..name_len as usize]);
        if !name.is_empty() {
            keys.push(name);
        }
        index += 1;
    }
    unsafe {
        let _ = RegCloseKey(hkey);
    }
    keys
}

fn resolve_app_exe_by_name(app_exe: &str) -> Option<PathBuf> {
    if let Some(p) = resolve_command_on_path(app_exe) {
        return Some(p);
    }
    for root_key in [
        format!("Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\{app_exe}"),
        format!("Applications\\{app_exe}\\shell\\open\\command"),
    ] {
        if let Some(cmd) = read_reg_sz(HKEY_CLASSES_ROOT, &root_key, None)
            .or_else(|| read_reg_sz(HKEY_CURRENT_USER, &root_key, None))
        {
            if let Some(exe) = extract_exe_from_command_template(&cmd) {
                let p = PathBuf::from(&exe);
                if p.exists() {
                    return Some(p);
                }
            }
        }
    }
    None
}

fn push_unique_exe_app(
    out: &mut Vec<OpenWithApp>,
    seen: &mut HashSet<String>,
    exe: &Path,
    display_name: Option<String>,
    is_default: bool,
) {
    if !exe.exists() {
        return;
    }
    let key = exe.to_string_lossy().to_lowercase();
    if seen.contains(&key) || is_generic_windows_handler(&key) {
        return;
    }
    seen.insert(key);
    let name = display_name.unwrap_or_else(|| {
        exe.file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| "Application".to_string())
    });
    let exe_str = exe.to_string_lossy().into_owned();
    let icon = get_cached_exe_icon(&exe_str);
    out.push(OpenWithApp {
        id: exe_str.clone(),
        name,
        command: exe_str,
        icon,
        is_default,
    });
}

pub fn list_open_with_apps(path: &Path) -> Vec<OpenWithApp> {
    let mut apps = Vec::new();
    let mut seen = HashSet::new();

    if path.is_dir() {
        let local_app = expand_env("LOCALAPPDATA");
        let prog_files = expand_env("ProgramFiles");
        let windir = std::env::var_os("WINDIR")
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("C:\\Windows"));

        // 1. File Explorer
        let explorer = windir.join("explorer.exe");
        apps.push(OpenWithApp {
            id: "explorer".to_string(),
            name: "File Explorer".to_string(),
            command: "explorer".to_string(),
            icon: explorer.exists().then(|| get_cached_exe_icon(&explorer.to_string_lossy())).flatten(),
            is_default: true,
        });

        // 2. Windows Terminal
        if let Some(wt) = resolve_command_on_path("wt.exe")
            .or_else(|| find_first_existing(&[local_app.join("Microsoft\\WindowsApps\\wt.exe")]))
        {
            apps.push(OpenWithApp {
                id: "wt".to_string(),
                name: "Windows Terminal".to_string(),
                command: "wt".to_string(),
                icon: get_cached_exe_icon(&wt.to_string_lossy()),
                is_default: false,
            });
        }

        // 3. PowerShell
        if let Some(ps) = resolve_command_on_path("pwsh.exe")
            .or_else(|| resolve_command_on_path("powershell.exe"))
        {
            apps.push(OpenWithApp {
                id: "powershell".to_string(),
                name: "PowerShell".to_string(),
                command: "powershell".to_string(),
                icon: get_cached_exe_icon(&ps.to_string_lossy()),
                is_default: false,
            });
        }

        // 4. Command Prompt
        let cmd_exe = windir.join("System32\\cmd.exe");
        if cmd_exe.exists() {
            apps.push(OpenWithApp {
                id: "cmd".to_string(),
                name: "Command Prompt".to_string(),
                command: "cmd".to_string(),
                icon: get_cached_exe_icon(&cmd_exe.to_string_lossy()),
                is_default: false,
            });
        }

        // 5. Installed IDEs & Code Editors
        let ide_candidates: [(&str, &str, Vec<PathBuf>); 7] = [
            (
                "Visual Studio Code",
                "code.exe",
                vec![
                    local_app.join("Programs\\Microsoft VS Code\\Code.exe"),
                    prog_files.join("Microsoft VS Code\\Code.exe"),
                ],
            ),
            (
                "Cursor",
                "Cursor.exe",
                vec![local_app.join("Programs\\cursor\\Cursor.exe")],
            ),
            (
                "Windsurf",
                "Windsurf.exe",
                vec![local_app.join("Programs\\Windsurf\\Windsurf.exe")],
            ),
            (
                "Antigravity",
                "Antigravity.exe",
                vec![local_app.join("Programs\\Antigravity\\Antigravity.exe")],
            ),
            (
                "Zed",
                "Zed.exe",
                vec![local_app.join("Programs\\Zed\\Zed.exe")],
            ),
            (
                "Sublime Text",
                "sublime_text.exe",
                vec![prog_files.join("Sublime Text\\sublime_text.exe")],
            ),
            (
                "Notepad++",
                "notepad++.exe",
                vec![prog_files.join("Notepad++\\notepad++.exe")],
            ),
        ];

        for (label, bin, fallbacks) in ide_candidates {
            if let Some(exe) = resolve_command_on_path(bin).or_else(|| find_first_existing(&fallbacks)) {
                push_unique_exe_app(&mut apps, &mut seen, &exe, Some(label.to_string()), false);
            }
        }

        return apps;
    }

    // File: query default handler + OpenWithList + OpenWithProgids
    if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
        let dot_ext = format!(".{}", ext.to_lowercase());

        if let Some(def_exe) = assoc_query_string(&dot_ext, ASSOCSTR_EXECUTABLE) {
            let def_name = assoc_query_string(&dot_ext, ASSOCSTR_FRIENDLYAPPNAME);
            push_unique_exe_app(&mut apps, &mut seen, Path::new(&def_exe), def_name, true);
        }

        let user_list_key =
            format!("Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\{dot_ext}\\OpenWithList");
        for val_name in enum_reg_values(HKEY_CURRENT_USER, &user_list_key) {
            if let Some(exe_name) = read_reg_sz(HKEY_CURRENT_USER, &user_list_key, Some(&val_name)) {
                if let Some(exe_path) = resolve_app_exe_by_name(&exe_name) {
                    push_unique_exe_app(&mut apps, &mut seen, &exe_path, None, false);
                }
            }
        }

        let progid_keys = [
            (
                HKEY_CURRENT_USER,
                format!("Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\{dot_ext}\\OpenWithProgids"),
            ),
            (HKEY_CLASSES_ROOT, format!("{dot_ext}\\OpenWithProgids")),
        ];
        for (root, key) in progid_keys {
            for progid in enum_reg_values(root, &key) {
                let cmd_key = format!("{progid}\\shell\\open\\command");
                if let Some(cmd) = read_reg_sz(HKEY_CLASSES_ROOT, &cmd_key, None) {
                    if let Some(exe_str) = extract_exe_from_command_template(&cmd) {
                        let friendly = read_reg_sz(HKEY_CLASSES_ROOT, &progid, None);
                        push_unique_exe_app(&mut apps, &mut seen, Path::new(&exe_str), friendly, false);
                    }
                }
            }
        }

        let openwith_list_subkeys = format!("{dot_ext}\\OpenWithList");
        for exe_name in enum_reg_subkeys(HKEY_CLASSES_ROOT, &openwith_list_subkeys) {
            if let Some(exe_path) = resolve_app_exe_by_name(&exe_name) {
                push_unique_exe_app(&mut apps, &mut seen, &exe_path, None, false);
            }
        }
    }

    // Add universal editors as helpful fallbacks for files
    let local_app = expand_env("LOCALAPPDATA");
    let windir = std::env::var_os("WINDIR")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("C:\\Windows"));
    let universal = [
        ("Notepad", windir.join("System32\\notepad.exe")),
        ("Visual Studio Code", local_app.join("Programs\\Microsoft VS Code\\Code.exe")),
        ("Cursor", local_app.join("Programs\\cursor\\Cursor.exe")),
    ];
    for (name, exe) in universal {
        push_unique_exe_app(&mut apps, &mut seen, &exe, Some(name.to_string()), false);
    }

    apps
}

pub fn open_with_app(path: &Path, command: &str) -> Result<(), String> {
    match command {
        "explorer" => Command::new("explorer.exe")
            .arg(path)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed to open in File Explorer: {e}")),
        "wt" => Command::new("wt.exe")
            .arg("-d")
            .arg(path)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed to open in Windows Terminal: {e}")),
        "powershell" => Command::new("powershell.exe")
            .args([
                "-NoExit",
                "-Command",
                &format!("Set-Location -LiteralPath '{}'", path.display()),
            ])
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed to open in PowerShell: {e}")),
        "cmd" => Command::new("cmd.exe")
            .args(["/K", "cd", "/d", &path.to_string_lossy()])
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed to open in Command Prompt: {e}")),
        exe => Command::new(exe)
            .arg(path)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed to launch application: {e}")),
    }
}

pub fn start_external_drag(
    window: &tauri::WebviewWindow,
    paths: Vec<PathBuf>,
    icon_bytes: Vec<u8>,
) -> Result<(), String> {
    let item = drag::DragItem::Files(paths);
    let image = drag::Image::Raw(icon_bytes);
    drag::start_drag(window, item, image, |_result, _cursor| {}, drag::Options::default())
        .map_err(|e| format!("Failed to start external drag: {e:?}"))
}

fn read_reg_dword(key: PCWSTR, value_name: PCWSTR) -> Option<u32> {
    let mut value = 0u32;
    let mut size = std::mem::size_of_val(&value) as u32;
    let status = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            key,
            value_name,
            RRF_RT_REG_DWORD,
            None,
            Some(&mut value as *mut u32 as *mut std::ffi::c_void),
            Some(&mut size),
        )
    };
    (status.0 == 0).then_some(value)
}

pub fn get_system_theme() -> crate::models::SystemThemeInfo {
    let mode = match read_reg_dword(
        w!("Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize"),
        w!("AppsUseLightTheme"),
    ) {
        Some(0) => "dark".to_string(),
        _ => "light".to_string(),
    };

    // Windows DWM AccentColor is stored as 0xAABBGGRR
    let accent_dword = read_reg_dword(w!("Software\\Microsoft\\Windows\\DWM"), w!("AccentColor"))
        .or_else(|| {
            read_reg_dword(
                w!("Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Accent"),
                w!("AccentColorMenu"),
            )
        });

    let accent_color = match accent_dword {
        Some(val) => {
            let r = val & 0xff;
            let g = (val >> 8) & 0xff;
            let b = (val >> 16) & 0xff;
            format!("#{r:02x}{g:02x}{b:02x}")
        }
        None => "#0078d4".to_string(),
    };

    crate::models::SystemThemeInfo { mode, accent_color }
}

fn prepare_wallpaper_image(path: &Path) -> Result<PathBuf, String> {
    let extension = path
        .extension()
        .and_then(|ext| ext.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();

    // Windows only accepts BMP, JPEG, and PNG files directly.
    if matches!(extension.as_str(), "bmp" | "jpg" | "jpeg" | "png") {
        return Ok(path.to_path_buf());
    }
    let image = image::open(path).map_err(|error| format!("Failed to decode image: {error}"))?;
    let output_dir = std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir)
        .join("Mochi Hako");
    std::fs::create_dir_all(&output_dir)
        .map_err(|error| format!("Failed to prepare wallpaper directory: {error}"))?;
    let converted = output_dir.join("wallpaper.png");
    image
        .save_with_format(&converted, ImageFormat::Png)
        .map_err(|error| format!("Failed to convert image to PNG: {error}"))?;
    Ok(converted)
}

fn set_desktop_wallpaper(wallpaper_path: &Path) -> Result<(), String> {
    let wide: Vec<u16> = wallpaper_path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let result = unsafe {
        SystemParametersInfoW(
            SPI_SETDESKWALLPAPER,
            0,
            Some(wide.as_ptr() as *mut std::ffi::c_void),
            SPIF_UPDATEINIFILE | SPIF_SENDCHANGE,
        )
    };
    result.map_err(|error| format!("Failed to set desktop wallpaper: {error}"))
}

fn set_lockscreen_wallpaper(wallpaper_path: &Path) -> Result<(), String> {
    let escaped_path = wallpaper_path.to_string_lossy().replace('\'', "''");
    let script = format!(
        "$p = '{escaped_path}'; \
         [Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime] | Out-Null; \
         $f = [Windows.Storage.StorageFile]::GetFileFromPathAsync($p).GetAwaiter().GetResult(); \
         [Windows.System.UserProfile.LockScreen,Windows.System.UserProfile,ContentType=WindowsRuntime] | Out-Null; \
         [Windows.System.UserProfile.LockScreen]::SetImageFileAsync($f).GetAwaiter().GetResult();"
    );
    let output = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-Command", &script])
        .output()
        .map_err(|error| format!("Failed to run PowerShell: {error}"))?;
    if output.status.success() {
        Ok(())
    } else {
        let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
        Err(if detail.is_empty() {
            "Failed to set lock screen image".to_string()
        } else {
            format!("Failed to set lock screen image: {detail}")
        })
    }
}

pub fn set_wallpaper(
    path: &Path,
    target: crate::models::WallpaperTarget,
) -> Result<(), String> {
    use crate::models::WallpaperTarget;

    let prepared = prepare_wallpaper_image(path)?;
    match target {
        WallpaperTarget::Desktop => set_desktop_wallpaper(&prepared),
        WallpaperTarget::Lockscreen => set_lockscreen_wallpaper(&prepared),
        WallpaperTarget::Both => {
            let desktop_result = set_desktop_wallpaper(&prepared);
            let lockscreen_result = set_lockscreen_wallpaper(&prepared);
            match (desktop_result, lockscreen_result) {
                (Ok(()), Ok(())) => Ok(()),
                (Ok(()), Err(error)) => {
                    Err(format!("Desktop wallpaper set, but lock screen failed: {error}"))
                }
                (Err(error), Ok(())) => {
                    Err(format!("Lock screen set, but desktop wallpaper failed: {error}"))
                }
                (Err(desktop_error), Err(lockscreen_error)) => Err(format!(
                    "Desktop wallpaper: {desktop_error}; lock screen: {lockscreen_error}"
                )),
            }
        }
    }
}
