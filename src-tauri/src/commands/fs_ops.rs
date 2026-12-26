use std::fs;
use std::path::{Path, PathBuf};

use crate::commands::browse::entry_to_dto;
use crate::models::{FileItemDto, TrashItemDto};

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst)
        .map_err(|e| format!("Failed to create directory '{}': {e}", dst.display()))?;
    let entries = fs::read_dir(src)
        .map_err(|e| format!("Failed to read directory '{}': {e}", src.display()))?;

    for entry in entries.flatten() {
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());
        let meta = entry
            .metadata()
            .map_err(|e| format!("Failed to read metadata '{}': {e}", src_path.display()))?;
        if meta.is_dir() {
            copy_dir_recursive(&src_path, &dst_path)?;
        } else {
            fs::copy(&src_path, &dst_path).map_err(|e| {
                format!(
                    "Failed to copy '{}' to '{}': {e}",
                    src_path.display(),
                    dst_path.display()
                )
            })?;
        }
    }
    Ok(())
}

fn unique_destination(dest_dir: &Path, file_name: &std::ffi::OsStr) -> PathBuf {
    let candidate = dest_dir.join(file_name);
    if !candidate.exists() {
        return candidate;
    }

    let path = Path::new(file_name);
    let stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| file_name.to_string_lossy().into_owned());
    let ext = path.extension().map(|e| e.to_string_lossy().into_owned());

    for idx in 1..10_000 {
        let new_name = match &ext {
            Some(e) => format!("{stem} ({idx}).{e}"),
            None => format!("{stem} ({idx})"),
        };
        let next = dest_dir.join(new_name);
        if !next.exists() {
            return next;
        }
    }
    candidate
}

#[tauri::command]
pub async fn create_file(path: String) -> Result<FileItemDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let target = PathBuf::from(&path);
        if target.exists() {
            return Err(format!("File already exists: {path}"));
        }
        fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&target)
            .map_err(|e| format!("Failed to create file '{path}': {e}"))?;
        let meta = fs::metadata(&target)
            .map_err(|e| format!("Failed to read created file metadata: {e}"))?;
        Ok(entry_to_dto(&target, &meta))
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn create_folder(path: String) -> Result<FileItemDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let target = PathBuf::from(&path);
        if target.exists() {
            return Err(format!("Folder already exists: {path}"));
        }
        fs::create_dir_all(&target)
            .map_err(|e| format!("Failed to create folder '{path}': {e}"))?;
        let meta = fs::metadata(&target)
            .map_err(|e| format!("Failed to read created folder metadata: {e}"))?;
        Ok(entry_to_dto(&target, &meta))
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn rename_item(path: String, new_name: String) -> Result<FileItemDto, String> {
    let trimmed = new_name.trim().to_string();
    if trimmed.is_empty() || trimmed.contains(['/', '\\']) {
        return Err("Invalid file or folder name".to_string());
    }

    tauri::async_runtime::spawn_blocking(move || {
        let src = PathBuf::from(&path);
        let parent = src
            .parent()
            .ok_or_else(|| "Cannot rename root path".to_string())?;
        let dst = parent.join(&trimmed);
        if dst.exists() {
            return Err(format!("Target already exists: {}", dst.display()));
        }
        fs::rename(&src, &dst).map_err(|e| format!("Failed to rename '{path}': {e}"))?;
        let meta =
            fs::metadata(&dst).map_err(|e| format!("Failed to read renamed item metadata: {e}"))?;
        Ok(entry_to_dto(&dst, &meta))
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn copy_items(
    sources: Vec<String>,
    destination_dir: String,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dest = PathBuf::from(&destination_dir);
        if !dest.is_dir() {
            return Err(format!("Destination is not a directory: {destination_dir}"));
        }

        let mut created = Vec::with_capacity(sources.len());
        for src_str in sources {
            let src = PathBuf::from(&src_str);
            let file_name = src
                .file_name()
                .ok_or_else(|| format!("Invalid source path: {src_str}"))?;
            let target = unique_destination(&dest, file_name);

            if src.is_dir() {
                if target.starts_with(&src) {
                    return Err(format!("Cannot copy folder '{src_str}' into itself"));
                }
                copy_dir_recursive(&src, &target)?;
            } else {
                fs::copy(&src, &target).map_err(|e| {
                    format!("Failed to copy '{src_str}' to '{}': {e}", target.display())
                })?;
            }
            created.push(target.to_string_lossy().into_owned());
        }

        Ok(created)
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn move_items(
    sources: Vec<String>,
    destination_dir: String,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dest = PathBuf::from(&destination_dir);
        if !dest.is_dir() {
            return Err(format!("Destination is not a directory: {destination_dir}"));
        }

        let mut moved = Vec::with_capacity(sources.len());
        for src_str in sources {
            let src = PathBuf::from(&src_str);
            let file_name = src
                .file_name()
                .ok_or_else(|| format!("Invalid source path: {src_str}"))?;
            let target = unique_destination(&dest, file_name);

            if src.is_dir() && target.starts_with(&src) {
                return Err(format!("Cannot move folder '{src_str}' into itself"));
            }

            if fs::rename(&src, &target).is_err() {
                // Cross-device/filesystem fallback: copy then remove
                if src.is_dir() {
                    copy_dir_recursive(&src, &target)?;
                    fs::remove_dir_all(&src)
                        .map_err(|e| format!("Failed to remove source folder '{src_str}': {e}"))?;
                } else {
                    fs::copy(&src, &target).map_err(|e| {
                        format!("Failed to copy '{src_str}' to '{}': {e}", target.display())
                    })?;
                    fs::remove_file(&src)
                        .map_err(|e| format!("Failed to remove source file '{src_str}': {e}"))?;
                }
            }

            moved.push(target.to_string_lossy().into_owned());
        }

        Ok(moved)
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn delete_to_trash(paths: Vec<String>) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path_refs: Vec<PathBuf> = paths.iter().map(PathBuf::from).collect();
        #[cfg(any(
            target_os = "windows",
            all(
                unix,
                not(target_os = "macos"),
                not(target_os = "ios"),
                not(target_os = "android")
            )
        ))]
        {
            let before: std::collections::HashSet<_> = trash::os_limited::list()
                .map_err(|e| format!("Failed to inspect trash before deletion: {e}"))?
                .into_iter()
                .map(|item| item.id)
                .collect();
            trash::delete_all(&path_refs)
                .map_err(|e| format!("Failed to move items to trash: {e}"))?;
            let deleted: Vec<_> = trash::os_limited::list()
                .map_err(|e| format!("Failed to inspect trash after deletion: {e}"))?
                .into_iter()
                .filter(|item| {
                    !before.contains(&item.id)
                        && paths.iter().any(|path| {
                            let requested = PathBuf::from(path);
                            let original = item.original_path();
                            requested == original
                                || requested
                                    .canonicalize()
                                    .map(|canonical| canonical == original)
                                    .unwrap_or(false)
                        })
                })
                .map(|item| item.id.to_string_lossy().into_owned())
                .collect();
            Ok(deleted)
        }
        #[cfg(not(any(
            target_os = "windows",
            all(
                unix,
                not(target_os = "macos"),
                not(target_os = "ios"),
                not(target_os = "android")
            )
        )))]
        {
            trash::delete_all(&path_refs)
                .map_err(|e| format!("Failed to move items to trash: {e}"))?;
            Ok(Vec::new())
        }
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn restore_from_trash(ids: Vec<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(any(
            target_os = "windows",
            all(
                unix,
                not(target_os = "macos"),
                not(target_os = "ios"),
                not(target_os = "android"),
            )
        ))]
        {
            let id_set: std::collections::HashSet<_> = ids.into_iter().collect();
            let items: Vec<_> = trash::os_limited::list()
                .map_err(|e| format!("Failed to inspect trash: {e}"))?
                .into_iter()
                .filter(|item| id_set.contains(&item.id.to_string_lossy().into_owned()))
                .collect();
            if items.len() != id_set.len() {
                return Err("Some deleted items are no longer available in trash".to_string());
            }
            trash::os_limited::restore_all(items)
                .map_err(|e| format!("Failed to restore items: {e}"))
        }
        #[cfg(not(any(
            target_os = "windows",
            all(
                unix,
                not(target_os = "macos"),
                not(target_os = "ios"),
                not(target_os = "android"),
            )
        )))]
        {
            let _ = ids;
            Err("Restoring items from trash is not supported on this platform".to_string())
        }
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn list_trash() -> Result<Vec<TrashItemDto>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(any(
            target_os = "windows",
            all(
                unix,
                not(target_os = "macos"),
                not(target_os = "ios"),
                not(target_os = "android")
            )
        ))]
        {
            trash::os_limited::list()
                .map_err(|error| format!("Failed to list Trash: {error}"))?
                .into_iter()
                .map(|item| {
                    let size = trash::os_limited::metadata(&item)
                        .map_err(|error| format!("Failed to read Trash item metadata: {error}"))?
                        .size;
                    let (size_bytes, entry_count) = match size {
                        trash::TrashItemSize::Bytes(bytes) => (Some(bytes), None),
                        trash::TrashItemSize::Entries(count) => (None, Some(count)),
                    };
                    Ok(TrashItemDto {
                        id: item.id.to_string_lossy().into_owned(),
                        name: item.name.to_string_lossy().into_owned(),
                        original_path: item.original_path().to_string_lossy().into_owned(),
                        size_bytes,
                        entry_count,
                        time_deleted: item.time_deleted,
                    })
                })
                .collect()
        }
        #[cfg(not(any(
            target_os = "windows",
            all(
                unix,
                not(target_os = "macos"),
                not(target_os = "ios"),
                not(target_os = "android")
            )
        )))]
        {
            Err("Listing Trash is not supported on this platform".to_string())
        }
    })
    .await
    .map_err(|error| format!("Task join error: {error}"))?
}

#[tauri::command]
pub async fn delete_from_trash(ids: Vec<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        if ids.is_empty() {
            return Ok(());
        }

        #[cfg(any(
            target_os = "windows",
            all(
                unix,
                not(target_os = "macos"),
                not(target_os = "ios"),
                not(target_os = "android")
            )
        ))]
        {
            let requested: std::collections::HashSet<_> = ids.into_iter().collect();
            let items: Vec<_> = trash::os_limited::list()
                .map_err(|error| format!("Failed to inspect Trash: {error}"))?
                .into_iter()
                .filter(|item| requested.contains(&item.id.to_string_lossy().into_owned()))
                .collect();
            if items.len() != requested.len() {
                return Err("Some selected items are no longer available in Trash".to_string());
            }
            trash::os_limited::purge_all(items)
                .map_err(|error| format!("Failed to permanently delete Trash items: {error}"))
        }
        #[cfg(not(any(
            target_os = "windows",
            all(
                unix,
                not(target_os = "macos"),
                not(target_os = "ios"),
                not(target_os = "android")
            )
        )))]
        {
            Err("Permanently deleting Trash items is not supported on this platform".to_string())
        }
    })
    .await
    .map_err(|error| format!("Task join error: {error}"))?
}

#[tauri::command]
pub async fn delete_permanently(paths: Vec<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        for p in paths {
            let target = PathBuf::from(&p);
            if target.is_dir() {
                fs::remove_dir_all(&target)
                    .map_err(|e| format!("Failed to delete folder '{p}': {e}"))?;
            } else if target.exists() {
                fs::remove_file(&target)
                    .map_err(|e| format!("Failed to delete file '{p}': {e}"))?;
            }
        }
        Ok(())
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn write_clipboard_files(paths: Vec<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        use clipboard_rs::{Clipboard, ClipboardContext};
        let ctx =
            ClipboardContext::new().map_err(|e| format!("Failed to open system clipboard: {e}"))?;
        let valid: Vec<String> = paths
            .into_iter()
            .filter(|p| Path::new(p).exists())
            .collect();
        if valid.is_empty() {
            return Err("No valid file paths to copy to clipboard".to_string());
        }
        ctx.set_files(valid)
            .map_err(|e| format!("Failed to write files to system clipboard: {e}"))
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn read_clipboard_files() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        use clipboard_rs::{Clipboard, ClipboardContext, ContentFormat};
        let ctx =
            ClipboardContext::new().map_err(|e| format!("Failed to open system clipboard: {e}"))?;
        if !ctx.has(ContentFormat::Files) {
            return Ok(Vec::new());
        }
        let files = ctx
            .get_files()
            .map_err(|e| format!("Failed to read files from system clipboard: {e}"))?;
        Ok(files
            .into_iter()
            .map(|p| {
                if let Some(stripped) = p.strip_prefix("file://") {
                    // Handle file:// URIs on Unix/macOS if returned raw
                    #[cfg(target_os = "windows")]
                    {
                        stripped.trim_start_matches('/').replace('/', "\\")
                    }
                    #[cfg(not(target_os = "windows"))]
                    {
                        stripped.to_string()
                    }
                } else {
                    p
                }
            })
            .filter(|p| Path::new(p).exists())
            .collect())
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn clear_clipboard() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        use clipboard_rs::{Clipboard, ClipboardContext};
        let ctx =
            ClipboardContext::new().map_err(|e| format!("Failed to open system clipboard: {e}"))?;
        ctx.clear()
            .map_err(|e| format!("Failed to clear system clipboard: {e}"))
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub fn start_external_drag(window: tauri::WebviewWindow, paths: Vec<String>) -> Result<(), String> {
    let resolved: Vec<PathBuf> = paths
        .into_iter()
        .filter_map(|p| {
            let pb = PathBuf::from(&p);
            if !pb.exists() {
                return None;
            }
            let canon = fs::canonicalize(&pb).unwrap_or(pb);
            #[cfg(target_os = "windows")]
            {
                let s = canon.to_string_lossy();
                if let Some(stripped) = s.strip_prefix(r"\\?\") {
                    return Some(PathBuf::from(stripped));
                }
            }
            Some(canon)
        })
        .collect();

    if resolved.is_empty() {
        return Err("No valid files to drag".to_string());
    }

    let icon_bytes = include_bytes!("../../icons/32x32.png").to_vec();
    crate::platform::start_external_drag(&window, resolved, icon_bytes)
}
