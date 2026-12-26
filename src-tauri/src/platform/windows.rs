use std::fs::Metadata;
use std::os::windows::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::process::Command;

use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::SW_NORMAL;
use windows::core::{HSTRING, w};

const FILE_ATTRIBUTE_HIDDEN: u32 = 0x2;
const FILE_ATTRIBUTE_SYSTEM: u32 = 0x4;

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

    // Prefer Windows Terminal (`wt`), fall back to PowerShell, then cmd.
    if Command::new("wt").arg("-d").arg(target).spawn().is_ok() {
        return Ok(());
    }

    if Command::new("powershell")
        .args(["-NoExit", "-Command", &format!("Set-Location -LiteralPath '{}'", target.display())])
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
    let result = result.0 as usize;
    if result <= 32 {
        return Err(format!(
            "Failed to open 'Open with' dialog (error {result})"
        ));
    }
    Ok(())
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

fn read_reg_dword(key: &str, value_name: &str) -> Option<u32> {
    let output = Command::new("reg")
        .args(["query", key, "/v", value_name])
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&output.stdout);
    for line in stdout.lines() {
        if line.contains(value_name) {
            if let Some(hex_str) = line.split_whitespace().last() {
                let cleaned = hex_str.trim().trim_start_matches("0x").trim_start_matches("0X");
                if let Ok(val) = u32::from_str_radix(cleaned, 16) {
                    return Some(val);
                }
            }
        }
    }
    None
}

pub fn get_system_theme() -> crate::models::SystemThemeInfo {
    let mode = match read_reg_dword(
        r"HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize",
        "AppsUseLightTheme",
    ) {
        Some(0) => "dark".to_string(),
        _ => "light".to_string(),
    };

    // Windows DWM AccentColor is stored as 0xAABBGGRR
    let accent_dword = read_reg_dword(r"HKCU\Software\Microsoft\Windows\DWM", "AccentColor")
        .or_else(|| {
            read_reg_dword(
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\Accent",
                "AccentColorMenu",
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
