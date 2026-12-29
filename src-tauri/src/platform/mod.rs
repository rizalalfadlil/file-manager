use std::fs::Metadata;
use std::path::{Path, PathBuf};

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

pub fn open_with(path: &Path) -> Result<(), String> {
    imp::open_with(path)
}

pub fn get_file_app_icon(extension: &str) -> Option<String> {
    imp::get_file_app_icon(extension)
}

pub fn list_open_with_apps(path: &Path) -> Vec<crate::models::OpenWithApp> {
    imp::list_open_with_apps(path)
}

pub fn open_with_app(path: &Path, command: &str) -> Result<(), String> {
    imp::open_with_app(path, command)
}

pub fn start_external_drag(
    window: &tauri::WebviewWindow,
    paths: Vec<PathBuf>,
    icon_bytes: Vec<u8>,
) -> Result<(), String> {
    imp::start_external_drag(window, paths, icon_bytes)
}

pub fn get_system_theme() -> crate::models::SystemThemeInfo {
    imp::get_system_theme()
}

pub fn set_wallpaper(
    path: &Path,
    target: crate::models::WallpaperTarget,
) -> Result<(), String> {
    imp::set_wallpaper(path, target)
}
