use std::collections::HashMap;
use std::fs::Metadata;
use std::io::{Read, Write};
use std::os::unix::fs::PermissionsExt;
use std::os::unix::net::UnixStream;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

pub fn is_hidden(path: &Path, _metadata: &Metadata) -> bool {
    path.file_name()
        .and_then(|n| n.to_str())
        .map(|n| n.starts_with('.'))
        .unwrap_or(false)
}

pub fn format_permissions(metadata: &Metadata) -> String {
    let mode = metadata.permissions().mode();
    let mut s = String::with_capacity(9);
    let flags = [
        (0o400, 'r'),
        (0o200, 'w'),
        (0o100, 'x'),
        (0o040, 'r'),
        (0o020, 'w'),
        (0o010, 'x'),
        (0o004, 'r'),
        (0o002, 'w'),
        (0o001, 'x'),
    ];
    for (bit, ch) in flags {
        s.push(if (mode & bit) != 0 { ch } else { '-' });
    }
    s
}

pub fn open_in_terminal(path: &Path) -> Result<(), String> {
    let target = if path.is_dir() {
        path
    } else {
        path.parent().unwrap_or(path)
    };

    let candidates: &[(&str, &[&str])] = &[
        ("x-terminal-emulator", &[]),
        ("gnome-terminal", &["--working-directory"]),
        ("konsole", &["--workdir"]),
        ("xfce4-terminal", &["--working-directory"]),
        ("kitty", &["--directory"]),
        ("alacritty", &["--working-directory"]),
        ("xterm", &[]),
    ];

    for (bin, args) in candidates {
        let mut cmd = Command::new(bin);
        if args.is_empty() {
            cmd.current_dir(target);
        } else {
            cmd.args(*args).arg(target);
        }
        if cmd.spawn().is_ok() {
            return Ok(());
        }
    }

    Err("No supported terminal emulator found".to_string())
}

pub fn open_with(path: &Path) -> Result<(), String> {
    if Command::new("gio").arg("open").arg(path).spawn().is_ok() {
        return Ok(());
    }
    Command::new("xdg-open")
        .arg(path)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Failed to open item: {e}"))
}

pub fn get_file_app_icon(_extension: &str) -> Option<String> {
    None
}

pub fn list_open_with_apps(path: &Path) -> Vec<crate::models::OpenWithApp> {
    let mut apps = Vec::new();
    if path.is_dir() {
        apps.push(crate::models::OpenWithApp {
            id: "xdg-open".to_string(),
            name: "File Manager".to_string(),
            command: "xdg-open".to_string(),
            icon: None,
            is_default: true,
        });
        apps.push(crate::models::OpenWithApp {
            id: "terminal".to_string(),
            name: "Terminal".to_string(),
            command: "terminal".to_string(),
            icon: None,
            is_default: false,
        });
        for (name, bin) in [("Visual Studio Code", "code"), ("Cursor", "cursor")] {
            if Command::new("which").arg(bin).output().map(|o| o.status.success()).unwrap_or(false) {
                apps.push(crate::models::OpenWithApp {
                    id: bin.to_string(),
                    name: name.to_string(),
                    command: bin.to_string(),
                    icon: None,
                    is_default: false,
                });
            }
        }
    } else {
        apps.push(crate::models::OpenWithApp {
            id: "xdg-open".to_string(),
            name: "System Default".to_string(),
            command: "xdg-open".to_string(),
            icon: None,
            is_default: true,
        });
        for (name, bin) in [("Visual Studio Code", "code"), ("Text Editor", "gedit")] {
            if Command::new("which").arg(bin).output().map(|o| o.status.success()).unwrap_or(false) {
                apps.push(crate::models::OpenWithApp {
                    id: bin.to_string(),
                    name: name.to_string(),
                    command: bin.to_string(),
                    icon: None,
                    is_default: false,
                });
            }
        }
    }
    apps
}

pub fn open_with_app(path: &Path, command: &str) -> Result<(), String> {
    if command == "terminal" {
        return open_in_terminal(path);
    }
    Command::new(command)
        .arg(path)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Failed to launch {command}: {e}"))
}

pub fn start_external_drag(
    window: &tauri::WebviewWindow,
    paths: Vec<PathBuf>,
    icon_bytes: Vec<u8>,
) -> Result<(), String> {
    let gtk_win = window
        .gtk_window()
        .map_err(|e| format!("Failed to acquire GTK window: {e}"))?;
    let item = drag::DragItem::Files(paths);
    let image = drag::Image::Raw(icon_bytes);
    drag::start_drag(&gtk_win, item, image, |_result, _cursor| {}, drag::Options::default())
        .map_err(|e| format!("Failed to start external drag: {e:?}"))
}

const DEFAULT_ACCENT: &str = "#3584e4";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum MediaScheme {
    Any,
    Light,
    Dark,
}

impl MediaScheme {
    fn matches(self, mode: &str) -> bool {
        match self {
            MediaScheme::Any => true,
            MediaScheme::Light => mode == "light",
            MediaScheme::Dark => mode == "dark",
        }
    }
}

struct ThemeSources {
    gtk4_css: Option<String>,
    gtk3_css: Option<String>,
    gtk3_settings: Option<String>,
    kde_globals: Option<String>,
    gtk_theme_env: Option<String>,
    gnome_color_scheme: Option<String>,
    gnome_gtk_theme: Option<String>,
    gnome_accent: Option<String>,
}

impl ThemeSources {
    fn read() -> Self {
        Self {
            gtk4_css: read_config_file("gtk-4.0/gtk.css"),
            gtk3_css: read_config_file("gtk-3.0/gtk.css"),
            gtk3_settings: read_config_file("gtk-3.0/settings.ini"),
            kde_globals: read_config_file("kdeglobals"),
            gtk_theme_env: std::env::var("GTK_THEME").ok(),
            gnome_color_scheme: run_gsettings("org.gnome.desktop.interface", "color-scheme"),
            gnome_gtk_theme: run_gsettings("org.gnome.desktop.interface", "gtk-theme"),
            gnome_accent: run_gsettings("org.gnome.desktop.interface", "accent-color"),
        }
    }

    fn detect_mode(&self) -> &'static str {
        if let Some(scheme) = &self.gnome_color_scheme {
            let lower = scheme.to_lowercase();
            if lower.contains("dark") {
                return "dark";
            }
            if lower.contains("light") {
                return "light";
            }
        }

        if let Some(ini) = &self.gtk3_settings {
            let prefer_dark =
                parse_ini_value(ini, "Settings", "gtk-application-prefer-dark-theme");
            if matches!(prefer_dark.as_deref(), Some("1" | "true" | "yes")) {
                return "dark";
            }
            if let Some(theme) = parse_ini_value(ini, "Settings", "gtk-theme-name") {
                if is_dark_name(&theme) {
                    return "dark";
                }
                if is_light_name(&theme) {
                    return "light";
                }
            }
        }

        if let Some(theme) = &self.gtk_theme_env {
            if is_dark_name(theme) {
                return "dark";
            }
            if is_light_name(theme) {
                return "light";
            }
        }

        if let Some(theme) = &self.gnome_gtk_theme {
            if is_dark_name(theme) {
                return "dark";
            }
            if is_light_name(theme) {
                return "light";
            }
        }

        if let Some(kde) = &self.kde_globals {
            for key in ["ColorScheme", "Theme"] {
                if let Some(value) = parse_ini_value(kde, "General", key) {
                    if is_dark_name(&value) {
                        return "dark";
                    }
                    if is_light_name(&value) {
                        return "light";
                    }
                }
            }
            if let Some(style) = parse_ini_value(kde, "KDE", "widgetStyle") {
                if is_dark_name(&style) {
                    return "dark";
                }
                if is_light_name(&style) {
                    return "light";
                }
            }
            for section in ["Colors:Window", "Colors:View"] {
                if let Some(bg) = parse_ini_value(kde, section, "BackgroundNormal") {
                    if let Some(mode) = mode_from_background(&bg) {
                        return mode;
                    }
                }
            }
        }

        "light"
    }

    fn detect_accent(&self, mode: &str) -> String {
        self.gtk4_css
            .as_deref()
            .and_then(|css| parse_css_accent(css, mode))
            .or_else(|| {
                self.gtk3_css
                    .as_deref()
                    .and_then(|css| parse_css_accent(css, mode))
            })
            .or_else(|| self.kde_globals.as_deref().and_then(parse_kde_accent))
            .or_else(|| self.gnome_accent.as_deref().and_then(gnome_accent_to_hex))
            .unwrap_or_else(|| DEFAULT_ACCENT.to_string())
    }
}

fn config_dir() -> Option<PathBuf> {
    if let Some(xdg) = std::env::var_os("XDG_CONFIG_HOME") {
        let path = PathBuf::from(xdg);
        if path.is_absolute() {
            return Some(path);
        }
    }
    std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".config"))
}

fn read_config_file(relative: &str) -> Option<String> {
    std::fs::read_to_string(config_dir()?.join(relative)).ok()
}

fn run_gsettings(schema: &str, key: &str) -> Option<String> {
    let out = Command::new("gsettings")
        .args(["get", schema, key])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout)
        .trim()
        .trim_matches('\'')
        .trim_matches('"')
        .to_string();
    if text.is_empty() { None } else { Some(text) }
}

fn normalize_hex(value: &str) -> Option<String> {
    let hex = value
        .trim()
        .trim_matches(|c| c == '\'' || c == '"')
        .strip_prefix('#')?;
    let hex: String = hex.chars().filter(|c| !c.is_whitespace()).collect();
    let full = match hex.len() {
        3 => hex.chars().flat_map(|c| [c, c]).collect::<String>(),
        6 | 8 => hex[..6].to_string(),
        _ => return None,
    };
    if !full.chars().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    Some(format!("#{}", full.to_lowercase()))
}

fn parse_rgb_csv(value: &str) -> Option<String> {
    let parts: Vec<u8> = value
        .split(',')
        .filter_map(|p| p.trim().parse::<u8>().ok())
        .collect();
    if parts.len() >= 3 {
        Some(format!("#{:02x}{:02x}{:02x}", parts[0], parts[1], parts[2]))
    } else {
        None
    }
}

fn parse_ini_value(content: &str, section: &str, key: &str) -> Option<String> {
    let target_section = section.to_lowercase();
    let mut current_section = String::new();
    for raw in content.lines() {
        let line = raw.trim();
        if line.is_empty() || line.starts_with('#') || line.starts_with(';') {
            continue;
        }
        if let Some(section) = line
            .strip_prefix('[')
            .and_then(|line| line.strip_suffix(']'))
        {
            current_section = section.trim().to_lowercase();
            continue;
        }
        if current_section != target_section {
            continue;
        }
        if let Some((name, value)) = line.split_once('=') {
            if name.trim().eq_ignore_ascii_case(key) {
                let value = value.trim().trim_matches(|c| c == '\'' || c == '"');
                if !value.is_empty() {
                    return Some(value.to_string());
                }
            }
        }
    }
    None
}

fn is_dark_name(value: &str) -> bool {
    let lower = value.to_lowercase();
    lower.contains("dark") || lower.contains("night")
}

fn is_light_name(value: &str) -> bool {
    value.to_lowercase().contains("light")
}

fn mode_from_background(hex: &str) -> Option<&'static str> {
    let color = normalize_hex(hex)?;
    let channel = |start: usize| -> Option<f32> {
        u8::from_str_radix(&color[start..start + 2], 16)
            .ok()
            .map(|v| v as f32)
    };
    let luminance =
        (0.2126 * channel(1)? + 0.7152 * channel(3)? + 0.0722 * channel(5)?) / 255.0;
    if luminance < 0.45 {
        Some("dark")
    } else {
        Some("light")
    }
}

fn apply_css_define(
    line: &str,
    media: MediaScheme,
    mode: &str,
    defines: &mut HashMap<String, String>,
    best: &mut Option<(u8, String)>,
) {
    let Some(rest) = line.strip_prefix("@define-color") else {
        return;
    };
    let mut parts = rest.trim().splitn(2, char::is_whitespace);
    let (Some(name), Some(value)) = (parts.next(), parts.next()) else {
        return;
    };
    let name = name.trim().to_lowercase();
    let value = value.trim().trim_end_matches(';').trim();
    let resolved = if let Some(reference) = value.strip_prefix('@') {
        defines.get(reference).cloned()
    } else {
        normalize_hex(value)
    };
    let Some(color) = resolved else { return };
    defines.insert(name.clone(), color.clone());

    let priority = match (name.as_str(), media.matches(mode)) {
        ("accent_color", true) => 0,
        ("accent_color", false) => 1,
        ("accent_bg_color", true) => 2,
        ("accent_bg_color", false) => 3,
        _ => return,
    };
    if best.as_ref().is_none_or(|(current, _)| priority < *current) {
        *best = Some((priority, color));
    }
}

/// Reads `@define-color accent_color` from GTK CSS, honoring
/// `@media (prefers-color-scheme: ...)` blocks for the requested mode.
fn parse_css_accent(css: &str, mode: &str) -> Option<String> {
    let mut media = MediaScheme::Any;
    let mut media_depth: i32 = 0;
    let mut defines: HashMap<String, String> = HashMap::new();
    // Lower is better: exact-mode accent_color, any-mode accent_color,
    // exact-mode accent_bg_color, any-mode accent_bg_color.
    let mut best: Option<(u8, String)> = None;

    for raw_line in css.lines() {
        let line = raw_line.split("/*").next().unwrap_or("").trim();
        if line.is_empty() {
            continue;
        }

        if line.starts_with("@media") {
            let lower = line.to_lowercase();
            media = if lower.contains("prefers-color-scheme: dark") {
                MediaScheme::Dark
            } else if lower.contains("prefers-color-scheme: light") {
                MediaScheme::Light
            } else {
                MediaScheme::Any
            };
            defines.clear();
            media_depth = line.chars().filter(|&c| c == '{').count() as i32
                - line.chars().filter(|&c| c == '}').count() as i32;
            if media_depth <= 0 {
                if let Some((_, block)) = line.split_once('{') {
                    let inner = block.split('}').next().unwrap_or(block);
                    for declaration in inner.split(';') {
                        let declaration = declaration.trim();
                        if declaration.is_empty() {
                            continue;
                        }
                        let define = if declaration.starts_with("@define-color") {
                            declaration.to_string()
                        } else {
                            format!("@define-color {declaration}")
                        };
                        apply_css_define(&define, media, mode, &mut defines, &mut best);
                    }
                }
                media = MediaScheme::Any;
                defines.clear();
                media_depth = 0;
            }
            continue;
        }

        if media_depth > 0 {
            media_depth += line.chars().filter(|&c| c == '{').count() as i32;
            media_depth -= line.chars().filter(|&c| c == '}').count() as i32;
            if media_depth <= 0 {
                media = MediaScheme::Any;
                media_depth = 0;
                defines.clear();
            }
        }

        apply_css_define(line, media, mode, &mut defines, &mut best);
    }

    best.map(|(_, color)| color)
}

fn parse_kde_accent(content: &str) -> Option<String> {
    parse_ini_value(content, "Colors:Selection", "BackgroundNormal")
        .and_then(|value| normalize_hex(&value))
        .or_else(|| {
            parse_ini_value(content, "Colors:Button", "DecorationFocus")
                .and_then(|value| normalize_hex(&value))
        })
        .or_else(|| {
            parse_ini_value(content, "General", "LastUsedCustomAccentColor")
                .and_then(|value| parse_rgb_csv(&value))
        })
}

fn gnome_accent_to_hex(accent: &str) -> Option<String> {
    let named = match accent {
        "blue" => "#3584e4",
        "teal" => "#2190a4",
        "green" => "#3a944a",
        "yellow" => "#c88800",
        "orange" => "#ed5b00",
        "red" => "#e62d42",
        "pink" => "#d56199",
        "purple" => "#9141ac",
        "slate" => "#6f8396",
        other => return normalize_hex(other),
    };
    Some(named.to_string())
}

pub fn get_system_theme() -> crate::models::SystemThemeInfo {
    let sources = ThemeSources::read();
    let mode = sources.detect_mode();
    let accent_color = sources.detect_accent(mode);

    crate::models::SystemThemeInfo {
        mode: mode.to_string(),
        accent_color,
    }
}

fn run_wallpaper_command(bin: &str, args: &[&str]) -> Option<Result<(), String>> {
    match Command::new(bin).args(args).output() {
        Ok(output) if output.status.success() => Some(Ok(())),
        Ok(output) => {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
            let detail = if !stderr.is_empty() { stderr } else { stdout };
            Some(Err(if detail.is_empty() {
                format!("{bin} exited with {status}", status = output.status)
            } else {
                format!("{bin}: {detail}")
            }))
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => None,
        Err(error) => Some(Err(format!("Failed to run {bin}: {error}"))),
    }
}

fn file_uri(path: &Path) -> String {
    let encoded: String = path
        .to_string_lossy()
        .bytes()
        .map(|byte| {
            if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~' | b'/') {
                (byte as char).to_string()
            } else {
                format!("%{byte:02X}")
            }
        })
        .collect();
    format!("file://{encoded}")
}

fn desktop_env() -> String {
    ["XDG_CURRENT_DESKTOP", "XDG_SESSION_DESKTOP", "DESKTOP_SESSION"]
        .iter()
        .find_map(|key| {
            std::env::var(key)
                .ok()
                .filter(|value| !value.trim().is_empty())
        })
        .unwrap_or_default()
        .to_lowercase()
}

fn set_gsettings_wallpaper(
    path: &Path,
    schema: &str,
    key: &str,
    as_uri: bool,
    dark_key: Option<&str>,
) -> Option<Result<(), String>> {
    let value = if as_uri {
        file_uri(path)
    } else {
        path.to_string_lossy().into_owned()
    };
    let result = run_wallpaper_command("gsettings", &["set", schema, key, &value])?;
    if result.is_ok() {
        // GNOME 42+ uses picture-uri-dark when the dark color scheme is active.
        if let Some(dark_key) = dark_key {
            if let Some(Err(error)) =
                run_wallpaper_command("gsettings", &["set", schema, dark_key, &value])
            {
                eprintln!("Could not set dark wallpaper for '{schema}': {error}");
            }
        }
    }
    Some(result)
}

fn set_gnome_wallpaper(path: &Path) -> Option<Result<(), String>> {
    set_gsettings_wallpaper(
        path,
        "org.gnome.desktop.background",
        "picture-uri",
        true,
        Some("picture-uri-dark"),
    )
}

fn set_gnome_lockscreen_wallpaper(path: &Path) -> Option<Result<(), String>> {
    set_gsettings_wallpaper(
        path,
        "org.gnome.desktop.screensaver",
        "picture-uri",
        true,
        Some("picture-uri-dark"),
    )
}

fn set_cinnamon_wallpaper(path: &Path) -> Option<Result<(), String>> {
    set_gsettings_wallpaper(
        path,
        "org.cinnamon.desktop.background",
        "picture-uri",
        true,
        None,
    )
}

fn set_cinnamon_lockscreen_wallpaper(path: &Path) -> Option<Result<(), String>> {
    set_gsettings_wallpaper(
        path,
        "org.cinnamon.desktop.screensaver",
        "picture-uri",
        true,
        None,
    )
}

fn set_mate_wallpaper(path: &Path) -> Option<Result<(), String>> {
    set_gsettings_wallpaper(
        path,
        "org.mate.background",
        "picture-filename",
        false,
        None,
    )
}

fn set_mate_lockscreen_wallpaper(path: &Path) -> Option<Result<(), String>> {
    set_gsettings_wallpaper(
        path,
        "org.mate.screensaver",
        "picture-uri",
        true,
        None,
    )
}

fn write_kscreenlockerrc(
    path: &Path,
    require_existing_config: bool,
) -> Option<Result<(), String>> {
    let config_path = std::env::var_os("HOME")
        .map(PathBuf::from)
        .unwrap_or_default()
        .join(".config/kscreenlockerrc");
    if require_existing_config && !config_path.exists() {
        return None;
    }
    let config_str = config_path.to_string_lossy().into_owned();
    let path_str = path.to_string_lossy().into_owned();
    let mut last_error = None;

    for bin in ["kwriteconfig6", "kwriteconfig5"] {
        let mut succeeded = true;
        for key in ["Image", "PreviewImage"] {
            let args = [
                "--file",
                config_str.as_str(),
                "--group",
                "Greeter",
                "--group",
                "Wallpaper",
                "--group",
                "org.kde.image",
                "--group",
                "General",
                "--key",
                key,
                path_str.as_str(),
            ];
            match run_wallpaper_command(bin, &args) {
                Some(Ok(())) => {}
                Some(Err(error)) => {
                    last_error = Some(error);
                    succeeded = false;
                    break;
                }
                None => {
                    succeeded = false;
                    break;
                }
            }
        }
        if succeeded {
            return Some(Ok(()));
        }
    }

    Some(Err(
        last_error.unwrap_or_else(|| "kwriteconfig6/kwriteconfig5 not found".to_string()),
    ))
}

fn set_kde_lockscreen_wallpaper(path: &Path) -> Option<Result<(), String>> {
    write_kscreenlockerrc(path, false)
}

fn set_existing_kscreenlockerrc(path: &Path) -> Option<Result<(), String>> {
    write_kscreenlockerrc(path, true)
}

fn set_plasma_wallpaper(path: &Path) -> Option<Result<(), String>> {
    let path_str = path.to_string_lossy().into_owned();
    if let Some(result) = run_wallpaper_command("plasma-apply-wallpaperimage", &[&path_str]) {
        return Some(result);
    }

    let script = format!(
        "var allDesktops = desktops(); \
         for (i = 0; i < allDesktops.length; i++) {{ \
             d = allDesktops[i]; \
             d.wallpaperPlugin = \"org.kde.image\"; \
             d.currentConfigGroup = Array(\"Wallpaper\", \"org.kde.image\", \"General\"); \
             d.writeConfig(\"Image\", \"{}\"); \
         }}",
        file_uri(path)
    );
    for (bin, args) in [
        (
            "qdbus6",
            [
                "org.kde.plasmashell",
                "/PlasmaShell",
                "org.kde.PlasmaShell.evaluateScript",
            ],
        ),
        (
            "qdbus-qt6",
            [
                "org.kde.plasmashell",
                "/PlasmaShell",
                "org.kde.PlasmaShell.evaluateScript",
            ],
        ),
        (
            "qdbus",
            [
                "org.kde.plasmashell",
                "/PlasmaShell",
                "org.kde.PlasmaShell.evaluateScript",
            ],
        ),
    ] {
        let mut call_args = args.to_vec();
        call_args.push(script.as_str());
        if let Some(result) = run_wallpaper_command(bin, &call_args) {
            return Some(result);
        }
    }

    run_wallpaper_command(
        "dbus-send",
        &[
            "--session",
            "--dest=org.kde.plasmashell",
            "--type=method_call",
            "/PlasmaShell",
            "org.kde.PlasmaShell.evaluateScript",
            &format!("string:{script}"),
        ],
    )
}

fn set_xfce_wallpaper(path: &Path) -> Option<Result<(), String>> {
    let path_str = path.to_string_lossy().into_owned();
    let list = match Command::new("xfconf-query")
        .args(["-c", "xfce4-desktop", "-l"])
        .output()
    {
        Ok(output) if output.status.success() => {
            String::from_utf8_lossy(&output.stdout).into_owned()
        }
        Ok(output) => {
            return Some(Err(format!(
                "xfconf-query: {}",
                String::from_utf8_lossy(&output.stderr).trim()
            )));
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return None,
        Err(error) => return Some(Err(format!("xfconf-query: {error}"))),
    };

    let properties: Vec<&str> = list
        .lines()
        .map(str::trim)
        .filter(|line| line.ends_with("/last-image"))
        .collect();
    if properties.is_empty() {
        return run_wallpaper_command(
            "xfconf-query",
            &[
                "-c",
                "xfce4-desktop",
                "-p",
                "/backdrop/screen0/monitor0/workspace0/last-image",
                "-s",
                &path_str,
            ],
        );
    }

    for property in properties {
        if let Some(Err(error)) = run_wallpaper_command(
            "xfconf-query",
            &["-c", "xfce4-desktop", "-p", property, "-s", &path_str],
        ) {
            return Some(Err(error));
        }
    }
    Some(Ok(()))
}

fn set_lxde_wallpaper(path: &Path) -> Option<Result<(), String>> {
    run_wallpaper_command("pcmanfm", &["--set-wallpaper", &path.to_string_lossy()])
}

fn set_feh_wallpaper(path: &Path) -> Option<Result<(), String>> {
    run_wallpaper_command("feh", &["--bg-fill", &path.to_string_lossy()])
}

fn set_swww_wallpaper(path: &Path) -> Option<Result<(), String>> {
    run_wallpaper_command(
        "swww",
        &["img", "--transition-type", "none", &path.to_string_lossy()],
    )
}

fn setwallpaper_command(path: &Path) -> Option<Result<(), String>> {
    run_wallpaper_command("setwallpaper", &[&path.to_string_lossy()])
}

fn set_swaybg_wallpaper(path: &Path) -> Option<Result<(), String>> {
    let _ = Command::new("pkill").args(["-x", "swaybg"]).status();
    Some(
        Command::new("swaybg")
            .arg("-i")
            .arg(path)
            .args(["-m", "fill"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map(|_| ())
            .map_err(|error| format!("swaybg: {error}")),
    )
}

fn hyprpaper_socket_path() -> Option<PathBuf> {
    let runtime = std::env::var_os("XDG_RUNTIME_DIR").map(PathBuf::from)?;
    if let Ok(signature) = std::env::var("HYPRLAND_INSTANCE_SIGNATURE") {
        let candidate = runtime
            .join("hypr")
            .join(signature)
            .join(".hyprpaper.sock");
        if candidate.exists() {
            return Some(candidate);
        }
    }
    let fallback = runtime.join(".hyprpaper.sock");
    fallback.exists().then_some(fallback)
}

fn set_hyprpaper_wallpaper(path: &Path) -> Option<Result<(), String>> {
    let socket = hyprpaper_socket_path()?;
    let mut stream = match UnixStream::connect(&socket) {
        Ok(stream) => stream,
        Err(error) => return Some(Err(format!("hyprpaper IPC: {error}"))),
    };
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let command = format!("wallpaper , {}\n", path.display());
    if let Err(error) = stream.write_all(command.as_bytes()) {
        return Some(Err(format!("hyprpaper IPC: {error}")));
    }
    let mut buf = [0u8; 256];
    let response = match stream.read(&mut buf) {
        Ok(count) => String::from_utf8_lossy(&buf[..count]).trim().to_string(),
        Err(_) => String::new(),
    };
    if response.to_ascii_lowercase().starts_with("err") {
        Some(Err(format!("hyprpaper: {response}")))
    } else {
        Some(Ok(()))
    }
}

fn set_desktop_wallpaper(path: &Path) -> Result<(), String> {
    let desktop = desktop_env();
    let candidates: Vec<(&str, fn(&Path) -> Option<Result<(), String>>)> =
        if desktop.contains("hyprland") {
            vec![
                ("hyprpaper", set_hyprpaper_wallpaper),
                ("swww", set_swww_wallpaper),
                ("swaybg", set_swaybg_wallpaper),
            ]
        } else if desktop.contains("gnome")
            || desktop.contains("unity")
            || desktop.contains("budgie")
            || desktop.contains("pantheon")
            || desktop.contains("ubuntu")
        {
            vec![("GNOME", set_gnome_wallpaper), ("XFCE", set_xfce_wallpaper)]
        } else if desktop.contains("plasma") || desktop.contains("kde") {
            vec![("Plasma", set_plasma_wallpaper), ("GNOME", set_gnome_wallpaper)]
        } else if desktop.contains("xfce") {
            vec![("XFCE", set_xfce_wallpaper), ("GNOME", set_gnome_wallpaper)]
        } else if desktop.contains("cinnamon") {
            vec![
                ("Cinnamon", set_cinnamon_wallpaper),
                ("GNOME", set_gnome_wallpaper),
            ]
        } else if desktop.contains("mate") {
            vec![("MATE", set_mate_wallpaper), ("GNOME", set_gnome_wallpaper)]
        } else if desktop.contains("lxde") || desktop.contains("lxqt") {
            vec![
                ("LXDE", set_lxde_wallpaper),
                ("GNOME", set_gnome_wallpaper),
                ("XFCE", set_xfce_wallpaper),
            ]
        } else if desktop.contains("sway") {
            vec![
                ("swww", set_swww_wallpaper),
                ("swaybg", set_swaybg_wallpaper),
                ("hyprpaper", set_hyprpaper_wallpaper),
            ]
        } else {
            vec![
                ("setwallpaper", setwallpaper_command),
                ("GNOME", set_gnome_wallpaper),
                ("XFCE", set_xfce_wallpaper),
                ("Plasma", set_plasma_wallpaper),
                ("Cinnamon", set_cinnamon_wallpaper),
                ("MATE", set_mate_wallpaper),
                ("LXDE", set_lxde_wallpaper),
                ("swww", set_swww_wallpaper),
                ("feh", set_feh_wallpaper),
            ]
        };

    let mut errors = Vec::new();
    for (name, method) in candidates {
        match method(path) {
            Some(Ok(())) => return Ok(()),
            Some(Err(error)) => errors.push(format!("{name}: {error}")),
            None => {}
        }
    }

    Err(format!(
        "No supported wallpaper method succeeded on this desktop{}",
        if errors.is_empty() {
            String::new()
        } else {
            format!(" ({})", errors.join("; "))
        }
    ))
}

fn set_lockscreen_wallpaper(path: &Path) -> Result<(), String> {
    let desktop = desktop_env();
    let candidates: Vec<(&str, fn(&Path) -> Option<Result<(), String>>)> =
        if desktop.contains("gnome")
            || desktop.contains("unity")
            || desktop.contains("budgie")
            || desktop.contains("pantheon")
            || desktop.contains("ubuntu")
        {
            vec![
                ("GNOME", set_gnome_lockscreen_wallpaper),
                ("KDE", set_existing_kscreenlockerrc),
            ]
        } else if desktop.contains("plasma") || desktop.contains("kde") {
            vec![
                ("KDE", set_kde_lockscreen_wallpaper),
                ("GNOME", set_gnome_lockscreen_wallpaper),
            ]
        } else if desktop.contains("cinnamon") {
            vec![
                ("Cinnamon", set_cinnamon_lockscreen_wallpaper),
                ("KDE", set_existing_kscreenlockerrc),
            ]
        } else if desktop.contains("mate") {
            vec![
                ("MATE", set_mate_lockscreen_wallpaper),
                ("KDE", set_existing_kscreenlockerrc),
            ]
        } else {
            vec![
                ("GNOME", set_gnome_lockscreen_wallpaper),
                ("KDE", set_existing_kscreenlockerrc),
            ]
        };

    let mut errors = Vec::new();
    for (name, method) in candidates {
        match method(path) {
            Some(Ok(())) => return Ok(()),
            Some(Err(error)) => errors.push(format!("{name}: {error}")),
            None => {}
        }
    }

    if errors.is_empty() {
        Err("Lock screen wallpaper is not supported on this desktop".to_string())
    } else {
        Err(format!(
            "No supported lock screen wallpaper method succeeded ({})",
            errors.join("; ")
        ))
    }
}

pub fn set_wallpaper(
    path: &Path,
    target: crate::models::WallpaperTarget,
) -> Result<(), String> {
    use crate::models::WallpaperTarget;

    match target {
        WallpaperTarget::Desktop => set_desktop_wallpaper(path),
        WallpaperTarget::Lockscreen => set_lockscreen_wallpaper(path),
        WallpaperTarget::Both => {
            let desktop_result = set_desktop_wallpaper(path);
            let lockscreen_result = set_lockscreen_wallpaper(path);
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

#[cfg(test)]
mod system_theme_tests {
    use super::*;

    #[test]
    fn parses_matugen_gtk_css_for_matching_media_block() {
        let css = r#"
@media (prefers-color-scheme: light) {
    @define-color accent_color #576151;
    @define-color accent_bg_color #576151;
}

* {
  caret-color: @accent_color;
}

@media (prefers-color-scheme: dark) {
    @define-color accent_color #bfcab6;
    @define-color accent_bg_color #bfcab6;
}
"#;
        assert_eq!(
            parse_css_accent(css, "dark").as_deref(),
            Some("#bfcab6")
        );
        assert_eq!(
            parse_css_accent(css, "light").as_deref(),
            Some("#576151")
        );
    }

    #[test]
    fn parses_gtk3_css_and_color_references() {
        let css = r#"
@define-color accent_bg_color #bbc7b5;
@define-color accent_color @accent_bg_color;
"#;
        assert_eq!(
            parse_css_accent(css, "dark").as_deref(),
            Some("#bbc7b5")
        );
    }

    #[test]
    fn ignores_non_hex_css_colors() {
        let css = "@define-color accent_color rgba(191, 202, 182, 0.8);";
        assert_eq!(parse_css_accent(css, "dark"), None);
    }

    #[test]
    fn parses_kde_selection_and_custom_accent() {
        let kde = r#"
[General]
ColorScheme=MaterialYouDark
LastUsedCustomAccentColor=184,117,220

[Colors:Selection]
BackgroundNormal=#bbc7b5
"#;
        assert_eq!(
            parse_kde_accent(kde).as_deref(),
            Some("#bbc7b5")
        );
        assert_eq!(
            parse_ini_value(kde, "General", "ColorScheme").as_deref(),
            Some("MaterialYouDark")
        );
        assert_eq!(
            parse_rgb_csv("184,117,220").as_deref(),
            Some("#b875dc")
        );
    }

    #[test]
    fn detects_mode_from_gtk_settings_and_kde() {
        let sources = ThemeSources {
            gtk4_css: None,
            gtk3_css: None,
            gtk3_settings: Some(
                "[Settings]\ngtk-theme-name=adw-gtk3-dark\ngtk-application-prefer-dark-theme=1\n"
                    .to_string(),
            ),
            kde_globals: None,
            gtk_theme_env: None,
            gnome_color_scheme: None,
            gnome_gtk_theme: None,
            gnome_accent: None,
        };
        assert_eq!(sources.detect_mode(), "dark");

        let sources = ThemeSources {
            gtk3_settings: None,
            kde_globals: Some(
                "[General]\nColorScheme=BreezeLight\n\n[Colors:Window]\nBackgroundNormal=#fbf9f5\n"
                    .to_string(),
            ),
            ..sources
        };
        assert_eq!(sources.detect_mode(), "light");
    }

    #[test]
    fn prefers_actual_accent_over_stale_gnome_setting() {
        let sources = ThemeSources {
            gtk4_css: Some(
                "@media (prefers-color-scheme: dark) { @define-color accent_color #bfcab6; }"
                    .to_string(),
            ),
            gtk3_css: None,
            gtk3_settings: None,
            kde_globals: None,
            gtk_theme_env: None,
            gnome_color_scheme: Some("prefer-dark".to_string()),
            gnome_gtk_theme: None,
            gnome_accent: Some("blue".to_string()),
        };
        let mode = sources.detect_mode();
        assert_eq!(mode, "dark");
        assert_eq!(sources.detect_accent(mode), "#bfcab6");
    }

    #[test]
    fn normalizes_hex_colors() {
        assert_eq!(normalize_hex("#ABC").as_deref(), Some("#aabbcc"));
        assert_eq!(normalize_hex("#1F201EFF").as_deref(), Some("#1f201e"));
        assert_eq!(normalize_hex("'blue'"), None);
    }

    #[test]
    fn encodes_wallpaper_file_uris() {
        assert_eq!(
            file_uri(Path::new("/home/user/Pictures/my wall #1.png")),
            "file:///home/user/Pictures/my%20wall%20%231.png"
        );
    }
}
