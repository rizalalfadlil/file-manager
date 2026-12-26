use std::fs;
use std::io::Cursor;
use std::path::{Component, Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};
use image::ImageFormat;
use sysinfo::{Disk, DiskRefreshKind, Disks};
use tauri::{Emitter, Manager};
use tauri_plugin_opener::OpenerExt;

use crate::models::{
    BreadcrumbItem, DirListing, DriveInfo, FileItemDto, ItemProperties, LargeFileScanBatch,
    ScanWarning, StandardFolders, TreeNode,
};
use crate::platform;

const MAX_SCAN_DIRECTORIES_PER_BATCH: usize = 24;
const DRIVE_WATCH_INTERVAL: Duration = Duration::from_secs(1);
const DRIVES_CHANGED_EVENT: &str = "drives-changed";

fn to_unix_ms(time: std::io::Result<SystemTime>) -> Option<u64> {
    time.ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
}

pub(crate) fn classify_extension(ext: Option<&str>) -> &'static str {
    let Some(ext) = ext else {
        return "other";
    };
    match ext.to_ascii_lowercase().as_str() {
        "png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp" | "ico" | "svg" | "tiff" | "avif" => {
            "image"
        }
        "mp4" | "mkv" | "avi" | "mov" | "webm" | "flv" | "wmv" | "m4v" => "video",
        "mp3" | "wav" | "flac" | "ogg" | "aac" | "m4a" | "opus" => "audio",
        "pdf" | "doc" | "docx" | "odt" | "rtf" => "document",
        "xls" | "xlsx" | "ods" | "csv" | "tsv" => "spreadsheet",
        "ppt" | "pptx" | "odp" | "key" => "presentation",
        "zip" | "rar" | "7z" | "tar" | "gz" | "bz2" | "xz" | "zst" => "archive",
        "txt" | "md" | "log" | "ini" | "cfg" | "conf" => "text",
        "rs" | "ts" | "tsx" | "js" | "jsx" | "py" | "go" | "java" | "c" | "cpp" | "h" | "hpp"
        | "cs" | "json" | "toml" | "yaml" | "yml" | "xml" | "html" | "css" | "scss" | "sh"
        | "ps1" | "sql" => "code",
        "exe" | "msi" | "appimage" | "deb" | "rpm" | "bat" | "cmd" => "executable",
        _ => "other",
    }
}

pub(crate) fn is_supported_image_ext(ext: Option<&str>) -> bool {
    let Some(ext) = ext else {
        return false;
    };
    matches!(
        ext.to_ascii_lowercase().as_str(),
        "png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp" | "ico"
    )
}

pub(crate) fn entry_to_dto(path: &Path, metadata: &fs::Metadata) -> FileItemDto {
    let is_dir = metadata.is_dir();
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.to_string_lossy().into_owned());
    let extension = if is_dir {
        None
    } else {
        path.extension().map(|e| e.to_string_lossy().into_owned())
    };
    let file_type = if is_dir {
        "folder".to_string()
    } else {
        classify_extension(extension.as_deref()).to_string()
    };
    let path_str = path.to_string_lossy().into_owned();

    FileItemDto {
        id: path_str.clone(),
        name,
        path: path_str,
        file_type,
        size: if is_dir { 0 } else { metadata.len() },
        modified: to_unix_ms(metadata.modified()),
        is_dir,
        is_hidden: platform::is_hidden(path, metadata),
        extension,
    }
}

fn build_breadcrumbs(path: &Path) -> Vec<BreadcrumbItem> {
    let mut result = Vec::new();
    let mut acc = PathBuf::new();

    for comp in path.components() {
        match comp {
            Component::Prefix(prefix) => {
                acc.push(prefix.as_os_str());
            }
            Component::RootDir => {
                acc.push(comp.as_os_str());
                let label = if acc.to_string_lossy() == "/" {
                    "/".to_string()
                } else {
                    acc.to_string_lossy()
                        .trim_end_matches(['\\', '/'])
                        .to_string()
                };
                result.push(BreadcrumbItem {
                    name: label,
                    path: acc.to_string_lossy().into_owned(),
                });
            }
            Component::Normal(part) => {
                acc.push(part);
                result.push(BreadcrumbItem {
                    name: part.to_string_lossy().into_owned(),
                    path: acc.to_string_lossy().into_owned(),
                });
            }
            Component::CurDir | Component::ParentDir => {}
        }
    }

    if result.is_empty() {
        let p = path.to_string_lossy().into_owned();
        result.push(BreadcrumbItem {
            name: p.clone(),
            path: p,
        });
    }

    result
}

fn has_subdirectories(path: &Path, show_hidden: bool) -> bool {
    let Ok(entries) = fs::read_dir(path) else {
        return false;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if let Ok(meta) = entry.metadata() {
            if meta.is_dir() && (show_hidden || !platform::is_hidden(&p, &meta)) {
                return true;
            }
        }
    }
    false
}

#[tauri::command]
pub fn get_standard_folders(app: tauri::AppHandle) -> Result<StandardFolders, String> {
    let resolver = app.path();
    let to_str = |res: tauri::Result<PathBuf>| -> Option<String> {
        res.ok()
            .filter(|p| p.exists())
            .map(|p| p.to_string_lossy().into_owned())
    };

    Ok(StandardFolders {
        home: to_str(resolver.home_dir()),
        desktop: to_str(resolver.desktop_dir()),
        documents: to_str(resolver.document_dir()),
        downloads: to_str(resolver.download_dir()),
        pictures: to_str(resolver.picture_dir()),
        videos: to_str(resolver.video_dir()),
        music: to_str(resolver.audio_dir()),
    })
}

fn drive_refresh_kind() -> DiskRefreshKind {
    DiskRefreshKind::nothing().with_storage()
}

fn disk_to_drive_info(disk: &Disk) -> DriveInfo {
    let total = disk.total_space();
    let available = disk.available_space();
    let used = total.saturating_sub(available);
    let mount = disk.mount_point().to_string_lossy().into_owned();
    let raw_name = disk.name().to_string_lossy().into_owned();
    let name = if raw_name.trim().is_empty() {
        mount.trim_end_matches(['\\', '/']).to_string()
    } else {
        raw_name
    };

    DriveInfo {
        name: if name.is_empty() { mount.clone() } else { name },
        mount_point: mount,
        total_space: total,
        available_space: available,
        used_space: used,
        file_system: disk.file_system().to_string_lossy().into_owned(),
        is_removable: disk.is_removable(),
    }
}

fn collect_drives(disks: &Disks) -> Vec<DriveInfo> {
    let mut drives: Vec<DriveInfo> = disks.list().iter().map(disk_to_drive_info).collect();
    drives.sort_by(|a, b| a.mount_point.cmp(&b.mount_point));
    drives
}

#[tauri::command]
pub fn list_drives() -> Result<Vec<DriveInfo>, String> {
    let disks = Disks::new_with_refreshed_list_specifics(drive_refresh_kind());
    Ok(collect_drives(&disks))
}

pub fn start_drive_watcher(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let mut disks = Disks::new();
        disks.refresh_specifics(true, drive_refresh_kind());
        let mut previous_drives = collect_drives(&disks);

        loop {
            std::thread::sleep(DRIVE_WATCH_INTERVAL);
            disks.refresh_specifics(true, drive_refresh_kind());
            let drives = collect_drives(&disks);
            if drives != previous_drives {
                previous_drives = drives.clone();
                let _ = app.emit(DRIVES_CHANGED_EVENT, drives);
            }
        }
    });
}

#[tauri::command]
pub async fn list_directory(path: String, show_hidden: Option<bool>) -> Result<DirListing, String> {
    let show_hidden = show_hidden.unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || {
        let dir_path = PathBuf::from(&path);
        if !dir_path.exists() {
            return Err(format!("Path does not exist: {path}"));
        }
        if !dir_path.is_dir() {
            return Err(format!("Path is not a directory: {path}"));
        }

        let entries = fs::read_dir(&dir_path)
            .map_err(|e| format!("Failed to read directory '{path}': {e}"))?;

        let mut items = Vec::new();
        for entry in entries.flatten() {
            let entry_path = entry.path();
            // Use DirEntry::metadata() first (on Windows this reuses FindNextFileW data with no extra syscall)
            let is_symlink = entry.file_type().map(|ft| ft.is_symlink()).unwrap_or(false);
            let Ok(meta) = (if is_symlink {
                fs::metadata(&entry_path).or_else(|_| entry.metadata())
            } else {
                entry.metadata()
            }) else {
                continue;
            };
            let dto = entry_to_dto(&entry_path, &meta);
            if !show_hidden && dto.is_hidden {
                continue;
            }
            items.push(dto);
        }

        // Default order: folders first, then alphabetical case-insensitive
        items.sort_by_cached_key(|item| (!item.is_dir, item.name.to_lowercase()));

        let breadcrumbs = build_breadcrumbs(&dir_path);
        let dir_name = dir_path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| {
                breadcrumbs
                    .last()
                    .map(|b| b.name.clone())
                    .unwrap_or_else(|| path.clone())
            });

        Ok(DirListing {
            path: dir_path.to_string_lossy().into_owned(),
            name: dir_name,
            breadcrumbs,
            items,
        })
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

fn scan_large_files_batch_inner(
    directories: Vec<String>,
    roots: &[PathBuf],
    minimum_size: u64,
) -> Result<LargeFileScanBatch, String> {
    let mut input = directories.into_iter();
    let batch: Vec<_> = input
        .by_ref()
        .take(MAX_SCAN_DIRECTORIES_PER_BATCH)
        .collect();
    let mut pending_directories: Vec<String> = input.collect();
    let mut files = Vec::new();
    let mut warnings = Vec::new();

    for directory in &batch {
        let path = PathBuf::from(directory);
        let canonical_path = match fs::canonicalize(&path) {
            Ok(path) => path,
            Err(error) => {
                warnings.push(ScanWarning {
                    path: path.to_string_lossy().into_owned(),
                    error: error.to_string(),
                });
                continue;
            }
        };
        if !roots.iter().any(|root| canonical_path.starts_with(root)) {
            return Err(format!(
                "Scan path is outside the standard user folders: {}",
                path.display()
            ));
        }
        if !canonical_path.is_dir() {
            warnings.push(ScanWarning {
                path: path.to_string_lossy().into_owned(),
                error: "Path is not a directory".to_string(),
            });
            continue;
        }

        let entries = match fs::read_dir(&canonical_path) {
            Ok(entries) => entries,
            Err(error) => {
                warnings.push(ScanWarning {
                    path: canonical_path.to_string_lossy().into_owned(),
                    error: error.to_string(),
                });
                continue;
            }
        };

        for entry in entries {
            let entry = match entry {
                Ok(entry) => entry,
                Err(error) => {
                    warnings.push(ScanWarning {
                        path: canonical_path.to_string_lossy().into_owned(),
                        error: error.to_string(),
                    });
                    continue;
                }
            };
            let entry_path = entry.path();
            let metadata = match fs::symlink_metadata(&entry_path) {
                Ok(metadata) => metadata,
                Err(error) => {
                    warnings.push(ScanWarning {
                        path: entry_path.to_string_lossy().into_owned(),
                        error: error.to_string(),
                    });
                    continue;
                }
            };
            if metadata.file_type().is_symlink() || platform::is_hidden(&entry_path, &metadata) {
                continue;
            }

            if metadata.is_dir() {
                pending_directories.push(entry_path.to_string_lossy().into_owned());
            } else if metadata.is_file() && metadata.len() >= minimum_size {
                files.push(entry_to_dto(&entry_path, &metadata));
            }
        }
    }

    files.sort_by(|left, right| {
        right
            .size
            .cmp(&left.size)
            .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
    });

    Ok(LargeFileScanBatch {
        files,
        pending_directories,
        scanned_directories: batch.len(),
        warnings,
    })
}

#[tauri::command]
pub async fn scan_large_files_batch(
    app: tauri::AppHandle,
    directories: Vec<String>,
    minimum_size: u64,
) -> Result<LargeFileScanBatch, String> {
    let standard_folders = get_standard_folders(app)?;
    let roots: Vec<PathBuf> = [
        standard_folders.desktop,
        standard_folders.documents,
        standard_folders.downloads,
        standard_folders.pictures,
        standard_folders.videos,
        standard_folders.music,
    ]
    .into_iter()
    .flatten()
    .filter_map(|path| fs::canonicalize(path).ok())
    .collect();

    tauri::async_runtime::spawn_blocking(move || {
        scan_large_files_batch_inner(directories, &roots, minimum_size)
    })
    .await
    .map_err(|error| format!("Task join error: {error}"))?
}

#[tauri::command]
pub async fn list_subdirectories(
    path: String,
    show_hidden: Option<bool>,
) -> Result<Vec<TreeNode>, String> {
    let show_hidden = show_hidden.unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || {
        let dir_path = PathBuf::from(&path);
        let entries = fs::read_dir(&dir_path)
            .map_err(|e| format!("Failed to read subdirectories of '{path}': {e}"))?;

        let mut nodes = Vec::new();
        for entry in entries.flatten() {
            let entry_path = entry.path();
            let Ok(meta) = entry.metadata() else {
                continue;
            };
            if !meta.is_dir() {
                continue;
            }
            if !show_hidden && platform::is_hidden(&entry_path, &meta) {
                continue;
            }
            let name = entry_path
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| entry_path.to_string_lossy().into_owned());
            let has_children = has_subdirectories(&entry_path, show_hidden);
            nodes.push(TreeNode {
                name,
                path: entry_path.to_string_lossy().into_owned(),
                has_children,
                kind: "folder".to_string(),
            });
        }

        nodes.sort_by_cached_key(|n| n.name.to_lowercase());
        Ok(nodes)
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn get_item_properties(path: String) -> Result<ItemProperties, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let target = PathBuf::from(&path);
        let symlink_meta = fs::symlink_metadata(&target)
            .map_err(|e| format!("Failed to read metadata for '{path}': {e}"))?;
        let is_symlink = symlink_meta.file_type().is_symlink();
        let meta = if is_symlink {
            fs::metadata(&target).unwrap_or(symlink_meta)
        } else {
            symlink_meta
        };

        let is_dir = meta.is_dir();
        let name = target
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| path.clone());
        let parent = target.parent().map(|p| p.to_string_lossy().into_owned());
        let extension = if is_dir {
            None
        } else {
            target.extension().map(|e| e.to_string_lossy().into_owned())
        };
        let item_type = if is_dir {
            "folder".to_string()
        } else {
            classify_extension(extension.as_deref()).to_string()
        };

        let item_count = if is_dir {
            fs::read_dir(&target)
                .ok()
                .map(|entries| entries.flatten().count() as u64)
        } else {
            None
        };

        Ok(ItemProperties {
            name,
            path: target.to_string_lossy().into_owned(),
            parent,
            item_type,
            size: if is_dir { 0 } else { meta.len() },
            created: to_unix_ms(meta.created()),
            modified: to_unix_ms(meta.modified()),
            accessed: to_unix_ms(meta.accessed()),
            is_dir,
            is_readonly: meta.permissions().readonly(),
            is_hidden: platform::is_hidden(&target, &meta),
            is_symlink,
            permissions: platform::format_permissions(&meta),
            item_count,
            extension,
        })
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn get_thumbnail(path: String, max_size: Option<u32>) -> Result<Option<String>, String> {
    let max_dim = max_size.unwrap_or(256).clamp(32, 1024);
    tauri::async_runtime::spawn_blocking(move || {
        let target = PathBuf::from(&path);
        let ext = target.extension().and_then(|e| e.to_str());
        if !is_supported_image_ext(ext) || !target.is_file() {
            return Ok(None);
        }

        // Skip huge files (> 30 MB) to keep UI responsive
        if let Ok(meta) = fs::metadata(&target) {
            if meta.len() > 30 * 1024 * 1024 {
                return Ok(None);
            }
        }

        let reader = match image::ImageReader::open(&target) {
            Ok(r) => r,
            Err(_) => return Ok(None),
        };
        let Ok(reader) = reader.with_guessed_format() else {
            return Ok(None);
        };
        let Ok(img) = reader.decode() else {
            return Ok(None);
        };

        let thumb = img.thumbnail(max_dim, max_dim);
        let has_alpha = thumb.color().has_alpha();
        let (fmt, mime) = if has_alpha {
            (ImageFormat::Png, "image/png")
        } else {
            (ImageFormat::Jpeg, "image/jpeg")
        };

        let mut buf = Cursor::new(Vec::new());
        if thumb.write_to(&mut buf, fmt).is_err() {
            return Ok(None);
        }

        let encoded = BASE64.encode(buf.into_inner());
        Ok(Some(format!("data:{mime};base64,{encoded}")))
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub fn open_item(app: tauri::AppHandle, path: String) -> Result<(), String> {
    app.opener()
        .open_path(path, None::<&str>)
        .map_err(|e| format!("Failed to open item: {e}"))
}

#[tauri::command]
pub fn open_terminal(path: String) -> Result<(), String> {
    platform::open_in_terminal(Path::new(&path))
}

#[tauri::command]
pub async fn open_with(path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || platform::open_with(Path::new(&path)))
        .await
        .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn search_directory(
    path: String,
    query: String,
    max_results: Option<usize>,
) -> Result<Vec<FileItemDto>, String> {
    let limit = max_results.unwrap_or(100).min(500);
    let needle = query.trim().to_lowercase();
    if needle.is_empty() {
        return Ok(Vec::new());
    }

    tauri::async_runtime::spawn_blocking(move || {
        let root = PathBuf::from(&path);
        if !root.is_dir() {
            return Err(format!("Path is not a directory: {path}"));
        }

        let mut results = Vec::new();
        let mut queue = std::collections::VecDeque::new();
        queue.push_back((root, 0usize));
        const MAX_DEPTH: usize = 5;

        while let Some((dir, depth)) = queue.pop_front() {
            if results.len() >= limit {
                break;
            }
            let Ok(entries) = fs::read_dir(&dir) else {
                continue;
            };
            for entry in entries.flatten() {
                if results.len() >= limit {
                    break;
                }
                let entry_path = entry.path();
                let Ok(meta) = entry.metadata() else {
                    continue;
                };
                if platform::is_hidden(&entry_path, &meta) {
                    continue;
                }

                let name = entry_path
                    .file_name()
                    .map(|n| n.to_string_lossy().into_owned())
                    .unwrap_or_default();
                if name.to_lowercase().contains(&needle) {
                    results.push(entry_to_dto(&entry_path, &meta));
                }

                if meta.is_dir() && depth < MAX_DEPTH {
                    queue.push_back((entry_path, depth + 1));
                }
            }
        }

        Ok(results)
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub fn get_system_theme() -> crate::models::SystemThemeInfo {
    platform::get_system_theme()
}

#[cfg(test)]
mod large_file_scan_tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static NEXT_TEMP_DIR: AtomicU64 = AtomicU64::new(0);

    struct TestDirectory(PathBuf);

    impl TestDirectory {
        fn new() -> Self {
            let unique = NEXT_TEMP_DIR.fetch_add(1, Ordering::Relaxed);
            let path = std::env::temp_dir().join(format!(
                "fm-large-file-scan-{}-{unique}",
                std::process::id()
            ));
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }
    }

    impl Drop for TestDirectory {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn scan_returns_only_threshold_sized_files_and_descends_by_batch() {
        let temporary = TestDirectory::new();
        let root = fs::canonicalize(&temporary.0).unwrap();
        let nested = root.join("nested");
        fs::create_dir(&nested).unwrap();
        fs::write(root.join("small.bin"), vec![0; 511]).unwrap();
        fs::write(root.join("large.bin"), vec![0; 512]).unwrap();
        fs::write(nested.join("larger.bin"), vec![0; 768]).unwrap();

        let first = scan_large_files_batch_inner(
            vec![root.to_string_lossy().into_owned()],
            std::slice::from_ref(&root),
            512,
        )
        .unwrap();
        assert_eq!(
            first
                .files
                .iter()
                .map(|file| file.name.as_str())
                .collect::<Vec<_>>(),
            vec!["large.bin"]
        );
        assert_eq!(
            first.pending_directories,
            vec![nested.to_string_lossy().into_owned()]
        );

        let second = scan_large_files_batch_inner(
            first.pending_directories,
            std::slice::from_ref(&root),
            512,
        )
        .unwrap();
        assert_eq!(
            second
                .files
                .iter()
                .map(|file| file.name.as_str())
                .collect::<Vec<_>>(),
            vec!["larger.bin"]
        );
    }

    #[test]
    fn scan_limits_each_batch_and_rejects_paths_outside_allowed_roots() {
        let temporary = TestDirectory::new();
        let root = fs::canonicalize(&temporary.0).unwrap();
        let directories: Vec<_> = (0..=MAX_SCAN_DIRECTORIES_PER_BATCH)
            .map(|index| {
                let path = root.join(format!("folder-{index}"));
                fs::create_dir(&path).unwrap();
                path.to_string_lossy().into_owned()
            })
            .collect();

        let batch =
            scan_large_files_batch_inner(directories, std::slice::from_ref(&root), 512).unwrap();
        assert_eq!(batch.scanned_directories, MAX_SCAN_DIRECTORIES_PER_BATCH);
        assert_eq!(batch.pending_directories.len(), 1);

        let outside = TestDirectory::new();
        let error = scan_large_files_batch_inner(
            vec![outside.0.to_string_lossy().into_owned()],
            std::slice::from_ref(&root),
            512,
        )
        .unwrap_err();
        assert!(error.contains("outside the standard user folders"));
    }

    #[test]
    fn scan_reports_unavailable_directories_without_aborting_the_batch() {
        let temporary = TestDirectory::new();
        let root = fs::canonicalize(&temporary.0).unwrap();
        let available = root.join("available");
        fs::create_dir(&available).unwrap();
        let unavailable = root.join("unavailable");

        let batch = scan_large_files_batch_inner(
            vec![
                unavailable.to_string_lossy().into_owned(),
                available.to_string_lossy().into_owned(),
            ],
            std::slice::from_ref(&root),
            512,
        )
        .unwrap();

        assert_eq!(batch.scanned_directories, 2);
        assert_eq!(batch.warnings.len(), 1);
        assert_eq!(
            batch.warnings[0].path,
            unavailable.to_string_lossy().into_owned()
        );
    }
}
