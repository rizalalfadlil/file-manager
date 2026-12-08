use std::fs::Metadata;
use std::path::Path;

#[cfg(target_os = "windows")]
mod windows;
#[cfg(target_os = "windows")]
use windows as imp;

#[cfg(not(target_os = "windows"))]
mod linux;
#[cfg(not(target_os = "windows"))]
use linux as imp;

pub fn is_hidden(path: &Path, metadata: &Metadata) -> bool {
    imp::is_hidden(path, metadata)
}

pub fn format_permissions(metadata: &Metadata) -> String {
    imp::format_permissions(metadata)
}

pub fn open_in_terminal(path: &Path) -> Result<(), String> {
    imp::open_in_terminal(path)
}
