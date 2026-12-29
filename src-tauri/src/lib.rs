mod commands;
mod models;
mod platform;

use std::path::PathBuf;
use std::sync::Mutex;

use commands::{browse, fs_ops};

struct StartupPath(Mutex<Option<String>>);

fn normalize_startup_path(path: PathBuf) -> Option<String> {
    let path = if path.is_dir() {
        path
    } else if path.is_file() {
        path.parent()?.to_path_buf()
    } else {
        return None;
    };
    Some(path.to_string_lossy().into_owned())
}

fn extract_startup_path<I, S>(args: I) -> Option<String>
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    for arg in args.into_iter().skip(1) {
        let arg = arg.as_ref().trim();
        if arg.is_empty() || arg.starts_with('-') {
            continue;
        }
        let raw = arg.strip_prefix("file://").unwrap_or(arg);
        let decoded = urlencoding_decode(raw);
        let path = PathBuf::from(&decoded);
        if let Some(normalized) = normalize_startup_path(path) {
            return Some(normalized);
        }
    }
    None
}

fn urlencoding_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(h1), Some(h2)) = (hex_val(bytes[i + 1]), hex_val(bytes[i + 2])) {
                out.push((h1 << 4) | h2);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8(out).unwrap_or_else(|_| input.to_string())
}

fn hex_val(b: u8) -> Option<u8> {
    match b {
        b'0'..=b'9' => Some(b - b'0'),
        b'a'..=b'f' => Some(b - b'a' + 10),
        b'A'..=b'F' => Some(b - b'A' + 10),
        _ => None,
    }
}

#[tauri::command]
fn get_startup_path(state: tauri::State<'_, StartupPath>) -> Option<String> {
    state.0.lock().ok().and_then(|mut value| value.take())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let startup_path = extract_startup_path(std::env::args());
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(StartupPath(Mutex::new(startup_path)))
        .setup(|app| {
            browse::start_drive_watcher(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_startup_path,
            // Browse, metadata, thumbnail & navigation commands
            browse::get_standard_folders,
            browse::list_drives,
            browse::list_directory,
            browse::list_subdirectories,
            browse::get_item_properties,
            browse::get_thumbnail,
            browse::open_item,
            browse::open_terminal,
            browse::open_with,
            browse::list_open_with_apps,
            browse::open_with_app,
            browse::get_file_app_icons,
            browse::search_directory,
            browse::get_system_theme,
            browse::set_wallpaper,
            browse::scan_large_files_batch,
            // File operation commands (API ready)
            fs_ops::create_file,
            fs_ops::create_folder,
            fs_ops::rename_item,
            fs_ops::copy_items,
            fs_ops::move_items,
            fs_ops::delete_to_trash,
            fs_ops::restore_from_trash,
            fs_ops::list_trash,
            fs_ops::delete_from_trash,
            fs_ops::delete_permanently,
            fs_ops::write_clipboard_files,
            fs_ops::read_clipboard_files,
            fs_ops::clear_clipboard,
            fs_ops::start_external_drag,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
