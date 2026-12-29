mod commands;
mod models;
mod platform;

use commands::{browse, fs_ops};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            browse::start_drive_watcher(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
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
