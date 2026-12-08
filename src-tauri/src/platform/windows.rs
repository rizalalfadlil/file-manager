use std::fs::Metadata;
use std::os::windows::fs::MetadataExt;
use std::path::Path;
use std::process::Command;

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
