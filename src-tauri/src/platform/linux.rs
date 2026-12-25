use std::fs::Metadata;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::Command;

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

fn read_kde_globals() -> Option<String> {
    let home = std::env::var_os("HOME")?;
    let path = PathBuf::from(home).join(".config/kdeglobals");
    std::fs::read_to_string(path).ok()
}

pub fn get_system_theme() -> crate::models::SystemThemeInfo {
    let kde = read_kde_globals();

    let mode = if let Some(scheme) = run_gsettings("org.gnome.desktop.interface", "color-scheme") {
        if scheme.contains("dark") {
            "dark".to_string()
        } else {
            "light".to_string()
        }
    } else if let Some(gtk_theme) = run_gsettings("org.gnome.desktop.interface", "gtk-theme") {
        if gtk_theme.to_lowercase().contains("dark") {
            "dark".to_string()
        } else {
            "light".to_string()
        }
    } else if let Some(ref content) = kde {
        if content.to_lowercase().contains("dark") {
            "dark".to_string()
        } else {
            "light".to_string()
        }
    } else {
        "light".to_string()
    };

    let accent_color = if let Some(accent) =
        run_gsettings("org.gnome.desktop.interface", "accent-color")
    {
        match accent.as_str() {
            "blue" => "#3584e4",
            "teal" => "#2190a4",
            "green" => "#3a944a",
            "yellow" => "#c88800",
            "orange" => "#ed5b00",
            "red" => "#e62d42",
            "pink" => "#d56199",
            "purple" => "#9141ac",
            "slate" => "#6f8396",
            other if other.starts_with('#') => other,
            _ => "#3584e4",
        }
        .to_string()
    } else if let Some(ref content) = kde {
        content
            .lines()
            .find_map(|line| {
                let trimmed = line.trim();
                let val = trimmed.strip_prefix("AccentColor=")?;
                let parts: Vec<u8> = val
                    .split(',')
                    .filter_map(|p| p.trim().parse::<u8>().ok())
                    .collect();
                if parts.len() >= 3 {
                    Some(format!("#{:02x}{:02x}{:02x}", parts[0], parts[1], parts[2]))
                } else {
                    None
                }
            })
            .unwrap_or_else(|| "#3584e4".to_string())
    } else {
        "#3584e4".to_string()
    };

    crate::models::SystemThemeInfo { mode, accent_color }
}
