use std::fs::Metadata;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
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
