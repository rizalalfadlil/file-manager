use std::collections::HashSet;
use std::fs;
use std::io::Cursor;
use std::path::{Component, Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};
use image::ImageFormat;
use mtp_rs::mtp::{ByteRange, Error as MtpError, MtpDevice, StorageId};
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
static MTP_DOWNLOAD_SEQUENCE: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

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

#[cfg(any(target_os = "linux", test))]
fn is_linux_visible_mount(
    mount: &Path,
    file_system: &str,
    is_removable: bool,
    home: &Path,
) -> bool {
    const SYSTEM_FILESYSTEMS: &[&str] = &[
        "autofs",
        "bpf",
        "cgroup",
        "cgroup2",
        "configfs",
        "debugfs",
        "devpts",
        "devtmpfs",
        "fusectl",
        "hugetlbfs",
        "mqueue",
        "overlay",
        "proc",
        "pstore",
        "ramfs",
        "securityfs",
        "squashfs",
        "sysfs",
        "tmpfs",
        "tracefs",
    ];
    if SYSTEM_FILESYSTEMS.contains(&file_system) {
        return false;
    }

    let mount_text = mount.to_string_lossy();
    let is_under = |root: &str| {
        mount_text == root
            || mount_text
                .strip_prefix(root)
                .is_some_and(|suffix| suffix.starts_with('/'))
    };

    let home = home.to_string_lossy();
    is_removable
        || mount == Path::new("/")
        || mount_text == home
        || mount == Path::new("/home")
        || is_under("/media")
        || is_under("/mnt")
        || is_under("/run/media")
        || is_under("/run/user") && (mount_text.contains("/gvfs/") || mount_text.ends_with("/gvfs"))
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

#[cfg(target_os = "linux")]
fn disk_is_visible(drive: &DriveInfo) -> bool {
    is_linux_visible_mount(
        Path::new(&drive.mount_point),
        &drive.file_system,
        drive.is_removable,
        &std::env::var_os("HOME")
            .map(PathBuf::from)
            .unwrap_or_default(),
    )
}

#[cfg(not(target_os = "linux"))]
fn disk_is_visible(_drive: &DriveInfo) -> bool {
    true
}

#[cfg(any(target_os = "linux", test))]
fn is_gvfs_mtp_mount(name: &str) -> bool {
    name.to_ascii_lowercase().starts_with("mtp:")
}

#[cfg(target_os = "linux")]
fn list_gvfs_mtp_drives() -> Vec<DriveInfo> {
    let Some(runtime_dir) = std::env::var_os("XDG_RUNTIME_DIR").map(PathBuf::from) else {
        return Vec::new();
    };
    let gvfs_dir = runtime_dir.join("gvfs");
    if !gvfs_dir.is_dir() {
        return Vec::new();
    }
    let entries = match fs::read_dir(&gvfs_dir) {
        Ok(entries) => entries,
        Err(error) => {
            eprintln!(
                "Failed to read GVFS mounts '{}': {error}",
                gvfs_dir.display()
            );
            return Vec::new();
        }
    };

    let mut drives = Vec::new();
    for entry in entries {
        let entry = match entry {
            Ok(entry) => entry,
            Err(error) => {
                eprintln!("Failed to inspect a GVFS mount: {error}");
                continue;
            }
        };
        let mount = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        if is_gvfs_mtp_mount(&name) && mount.is_dir() {
            drives.push(DriveInfo {
                name: "Phone (MTP)".to_string(),
                mount_point: mount.to_string_lossy().into_owned(),
                total_space: 0,
                available_space: 0,
                used_space: 0,
                file_system: "MTP (GVFS)".to_string(),
                is_removable: true,
            });
        }
    }
    if drives.len() > 1 {
        for (index, drive) in drives.iter_mut().enumerate() {
            drive.name = format!("Phone (MTP) {}", index + 1);
        }
    }
    drives
}

#[cfg(not(target_os = "linux"))]
fn list_gvfs_mtp_drives() -> Vec<DriveInfo> {
    Vec::new()
}

fn list_mtp_drives() -> Vec<DriveInfo> {
    let devices = match MtpDevice::list_devices() {
        Ok(devices) => devices,
        Err(error) => {
            eprintln!("Failed to detect MTP devices: {error}");
            return Vec::new();
        }
    };

    devices
        .into_iter()
        .map(|device| {
            let manufacturer = device.manufacturer.as_deref().unwrap_or_default();
            let product = device.product.as_deref().unwrap_or("USB device");
            let name = if manufacturer.is_empty() {
                product.to_string()
            } else {
                format!("{manufacturer} {product}")
            };
            let mount = format!("mtp://{:x}/", device.location_id);
            DriveInfo {
                name,
                mount_point: mount,
                total_space: 0,
                available_space: 0,
                used_space: 0,
                file_system: "MTP".to_string(),
                is_removable: true,
            }
        })
        .collect()
}

fn collect_drives(disks: &Disks) -> Vec<DriveInfo> {
    let gvfs_drives = list_gvfs_mtp_drives();
    let gvfs_mounts: HashSet<&str> = gvfs_drives
        .iter()
        .map(|drive| drive.mount_point.as_str())
        .collect();
    let mut drives: Vec<DriveInfo> = disks
        .list()
        .iter()
        .map(disk_to_drive_info)
        .filter(disk_is_visible)
        .filter(|drive| !gvfs_mounts.contains(drive.mount_point.as_str()))
        .collect();
    let has_gvfs_mtp = !gvfs_drives.is_empty();
    drives.extend(gvfs_drives);
    if !has_gvfs_mtp {
        drives.extend(list_mtp_drives());
    }
    drives.sort_by(|a, b| a.mount_point.cmp(&b.mount_point));
    drives.dedup_by(|left, right| left.mount_point == right.mount_point);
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

struct MtpPath {
    location_id: u64,
    storage_id: Option<u64>,
    folders: Vec<String>,
}

fn parse_mtp_path(path: &str) -> Result<MtpPath, String> {
    let path = path
        .strip_prefix("mtp://")
        .ok_or_else(|| format!("Not an MTP path: {path}"))?
        .trim_end_matches('/');
    let mut segments = path.split('/').filter(|segment| !segment.is_empty());
    let location_id = segments
        .next()
        .and_then(|segment| u64::from_str_radix(segment, 16).ok())
        .ok_or_else(|| format!("Invalid MTP device path: {path}"))?;
    let storage_id = segments
        .next()
        .map(|segment| {
            u64::from_str_radix(segment, 16)
                .map_err(|_| format!("Invalid MTP storage path: {path}"))
        })
        .transpose()?;
    let folders = segments
        .map(decode_mtp_segment)
        .collect::<Result<Vec<_>, _>>()?;

    Ok(MtpPath {
        location_id,
        storage_id,
        folders,
    })
}

fn encode_mtp_segment(value: &str) -> String {
    let mut encoded = String::new();
    for byte in value.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            encoded.push(char::from(byte));
        } else {
            encoded.push_str(&format!("%{byte:02X}"));
        }
    }
    encoded
}

fn decode_mtp_segment(value: &str) -> Result<String, String> {
    let bytes = value.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'%' {
            let hex = value
                .get(index + 1..index + 3)
                .ok_or_else(|| "Invalid escaped character in MTP path".to_string())?;
            decoded.push(
                u8::from_str_radix(hex, 16)
                    .map_err(|_| "Invalid escaped character in MTP path".to_string())?,
            );
            index += 3;
        } else {
            decoded.push(bytes[index]);
            index += 1;
        }
    }
    String::from_utf8(decoded).map_err(|_| "MTP path contains invalid UTF-8".to_string())
}

fn mtp_child_path(location_id: u64, storage_id: u64, folders: &[String], is_dir: bool) -> String {
    let mut path = format!("mtp://{location_id:x}/{storage_id:x}/");
    for (index, folder) in folders.iter().enumerate() {
        if index > 0 {
            path.push('/');
        }
        path.push_str(&encode_mtp_segment(folder));
    }
    if is_dir && !folders.is_empty() {
        path.push('/');
    }
    path
}

fn mtp_object_to_dto(
    location_id: u64,
    storage_id: u64,
    parent_folders: &[String],
    object: mtp_rs::mtp::ObjectInfo,
) -> FileItemDto {
    let is_dir = object.is_folder();
    let mut path_folders = parent_folders.to_vec();
    path_folders.push(object.filename.clone());
    let path = mtp_child_path(location_id, storage_id, &path_folders, is_dir);
    let extension = if is_dir {
        None
    } else {
        object
            .filename
            .rsplit_once('.')
            .map(|(_, extension)| extension.to_string())
            .filter(|extension| !extension.is_empty())
    };
    let is_hidden = object.filename.starts_with('.');

    FileItemDto {
        id: path.clone(),
        name: object.filename,
        path,
        file_type: if is_dir {
            "folder".to_string()
        } else {
            classify_extension(extension.as_deref()).to_string()
        },
        size: if is_dir { 0 } else { object.size },
        modified: None,
        is_dir,
        is_hidden,
        extension,
    }
}

fn mtp_connection_error(error: MtpError) -> String {
    #[cfg(target_os = "windows")]
    if matches!(&error, MtpError::Unsupported) {
        return format!(
            "Failed to connect to USB device: Windows could not open an MTP session ({error}). \
             Confirm that the phone appears in File Explorer or Device Manager under Portable \
             Devices. Reconnect it while unlocked with File transfer selected; if it is missing, \
             update or reinstall its MTP driver."
        );
    }

    format!("Failed to connect to USB device: {error}")
}

async fn list_mtp_directory(path: &str, show_hidden: bool) -> Result<DirListing, String> {
    let parsed = parse_mtp_path(path)?;
    let device = MtpDevice::open_by_location(parsed.location_id)
        .await
        .map_err(mtp_connection_error)?;
    let device_info = device.device_info();
    let device_name = (!device_info.model.trim().is_empty())
        .then_some(device_info.model.as_str())
        .or_else(|| {
            (!device_info.manufacturer.trim().is_empty())
                .then_some(device_info.manufacturer.as_str())
        })
        .unwrap_or("USB device")
        .to_string();
    let root_path = format!("mtp://{:x}/", parsed.location_id);

    let storages = device
        .storages()
        .await
        .map_err(|error| format!("Failed to read phone storage: {error}"))?;

    let Some(storage_id) = parsed.storage_id else {
        let mut items: Vec<FileItemDto> = storages
            .iter()
            .map(|storage| {
                let name = storage.info().description.clone();
                let storage_path = format!("mtp://{:x}/{:x}/", parsed.location_id, storage.id().0);
                FileItemDto {
                    id: storage_path.clone(),
                    name,
                    path: storage_path,
                    file_type: "folder".to_string(),
                    size: 0,
                    modified: None,
                    is_dir: true,
                    is_hidden: false,
                    extension: None,
                }
            })
            .collect();
        items.sort_by_cached_key(|item| item.name.to_lowercase());
        return Ok(DirListing {
            path: root_path.clone(),
            name: device_name.clone(),
            breadcrumbs: vec![BreadcrumbItem {
                name: device_name.clone(),
                path: root_path,
            }],
            items,
        });
    };

    let storage = storages
        .into_iter()
        .find(|storage| storage.id() == StorageId(storage_id))
        .ok_or_else(|| "Phone storage is no longer available".to_string())?;

    let mut parent = None;
    for folder in &parsed.folders {
        let children = storage
            .list_objects(parent)
            .await
            .map_err(|error| format!("Failed to read phone folder: {error}"))?;
        let object = children
            .into_iter()
            .find(|object| object.is_folder() && object.filename == *folder)
            .ok_or_else(|| format!("Phone folder is no longer available: {folder}"))?;
        parent = Some(object.handle);
    }

    let children = storage
        .list_objects(parent)
        .await
        .map_err(|error| format!("Failed to read phone folder: {error}"))?;
    let mut items: Vec<FileItemDto> = children
        .into_iter()
        .map(|object| mtp_object_to_dto(parsed.location_id, storage_id, &parsed.folders, object))
        .filter(|item| show_hidden || !item.is_hidden)
        .collect();
    items.sort_by_cached_key(|item| (!item.is_dir, item.name.to_lowercase()));

    let storage_path = format!("mtp://{:x}/{storage_id:x}/", parsed.location_id);
    let storage_name = storage.info().description.clone();
    let mut breadcrumbs = vec![
        BreadcrumbItem {
            name: device_name,
            path: root_path,
        },
        BreadcrumbItem {
            name: storage_name.clone(),
            path: storage_path.clone(),
        },
    ];
    let mut folder_path = storage_path;
    for folder in &parsed.folders {
        if !folder_path.ends_with('/') {
            folder_path.push('/');
        }
        folder_path.push_str(&encode_mtp_segment(folder));
        folder_path.push('/');
        breadcrumbs.push(BreadcrumbItem {
            name: folder.clone(),
            path: folder_path.clone(),
        });
    }
    let name = parsed.folders.last().cloned().unwrap_or(storage_name);

    Ok(DirListing {
        path: path.to_string(),
        name,
        breadcrumbs,
        items,
    })
}

#[tauri::command]
pub async fn list_directory(path: String, show_hidden: Option<bool>) -> Result<DirListing, String> {
    let show_hidden = show_hidden.unwrap_or(false);
    if path.starts_with("mtp://") {
        return list_mtp_directory(&path, show_hidden).await;
    }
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
    if path.starts_with("mtp://") {
        return list_mtp_directory(&path, show_hidden).await.map(|listing| {
            listing
                .items
                .into_iter()
                .filter(|item| item.is_dir)
                .map(|item| TreeNode {
                    name: item.name,
                    path: item.path,
                    has_children: true,
                    kind: "folder".to_string(),
                })
                .collect()
        });
    }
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
pub async fn open_item(app: tauri::AppHandle, path: String) -> Result<(), String> {
    if path.starts_with("mtp://") {
        return open_mtp_file(app, &path).await;
    }
    app.opener()
        .open_path(path, None::<&str>)
        .map_err(|e| format!("Failed to open item: {e}"))
}

async fn open_mtp_file(app: tauri::AppHandle, path: &str) -> Result<(), String> {
    let parsed = parse_mtp_path(path)?;
    let storage_id = parsed
        .storage_id
        .ok_or_else(|| "Select a file on the phone to open it".to_string())?;
    let (file_name, parent_folders) = parsed
        .folders
        .split_last()
        .ok_or_else(|| "Select a file on the phone to open it".to_string())?;

    let device = MtpDevice::open_by_location(parsed.location_id)
        .await
        .map_err(mtp_connection_error)?;
    let storage = device
        .storages()
        .await
        .map_err(|error| format!("Failed to read phone storage: {error}"))?
        .into_iter()
        .find(|storage| storage.id() == StorageId(storage_id))
        .ok_or_else(|| "Phone storage is no longer available".to_string())?;

    let mut parent = None;
    for folder in parent_folders {
        let children = storage
            .list_objects(parent)
            .await
            .map_err(|error| format!("Failed to read phone folder: {error}"))?;
        let object = children
            .into_iter()
            .find(|object| object.is_folder() && object.filename == *folder)
            .ok_or_else(|| format!("Phone folder is no longer available: {folder}"))?;
        parent = Some(object.handle);
    }
    let children = storage
        .list_objects(parent)
        .await
        .map_err(|error| format!("Failed to read phone folder: {error}"))?;
    let object = children
        .into_iter()
        .find(|object| !object.is_folder() && object.filename == *file_name)
        .ok_or_else(|| format!("Phone file is no longer available: {file_name}"))?;
    let mut download = storage
        .download(object.handle, ByteRange::Full)
        .await
        .map_err(|error| format!("Failed to download phone file: {error}"))?;

    let cache_dir = app
        .path()
        .app_cache_dir()
        .map_err(|error| format!("Failed to resolve app cache directory: {error}"))?
        .join("mtp");
    fs::create_dir_all(&cache_dir)
        .map_err(|error| format!("Failed to create phone file cache: {error}"))?;
    let extension = file_name
        .rsplit_once('.')
        .map(|(_, extension)| extension)
        .filter(|extension| {
            !extension.is_empty()
                && extension.len() <= 16
                && extension
                    .chars()
                    .all(|character| character.is_ascii_alphanumeric())
        });
    let mut output = None;
    for _ in 0..100 {
        let sequence = std::sync::atomic::AtomicU64::fetch_add(
            &MTP_DOWNLOAD_SEQUENCE,
            1,
            std::sync::atomic::Ordering::Relaxed,
        );
        let mut name = format!("phone-file-{}-{sequence}", parsed.location_id);
        if let Some(extension) = extension {
            name.push('.');
            name.push_str(extension);
        }
        let target = cache_dir.join(name);
        match fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&target)
        {
            Ok(file) => {
                output = Some((file, target));
                break;
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {}
            Err(error) => {
                return Err(format!("Failed to create cached phone file: {error}"));
            }
        }
    }
    let (mut file, target) =
        output.ok_or_else(|| "Could not create a unique cached phone file".to_string())?;

    while let Some(chunk) = download.next_chunk().await {
        let chunk = match chunk {
            Ok(chunk) => chunk,
            Err(error) => {
                drop(file);
                let _ = fs::remove_file(&target);
                return Err(format!("Failed to download phone file: {error}"));
            }
        };
        if let Err(error) = std::io::Write::write_all(&mut file, &chunk) {
            drop(file);
            let _ = fs::remove_file(&target);
            return Err(format!("Failed to cache phone file: {error}"));
        }
    }
    drop(file);
    app.opener()
        .open_path(target.to_string_lossy().into_owned(), None::<&str>)
        .map_err(|error| format!("Failed to open downloaded phone file: {error}"))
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
pub async fn list_open_with_apps(path: String) -> Result<Vec<crate::models::OpenWithApp>, String> {
    tauri::async_runtime::spawn_blocking(move || platform::list_open_with_apps(Path::new(&path)))
        .await
        .map_err(|e| format!("Task join error: {e}"))
}

#[tauri::command]
pub fn open_with_app(path: String, command: String) -> Result<(), String> {
    platform::open_with_app(Path::new(&path), &command)
}

#[tauri::command]
pub async fn get_file_app_icons(
    extensions: Vec<String>,
) -> Result<std::collections::HashMap<String, String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut map = std::collections::HashMap::new();
        for ext in extensions {
            let clean = ext.trim().trim_start_matches('.').to_lowercase();
            if clean.is_empty() || map.contains_key(&clean) {
                continue;
            }
            if let Some(icon) = platform::get_file_app_icon(&clean) {
                map.insert(clean, icon);
            }
        }
        map
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))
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

#[tauri::command]
pub async fn set_wallpaper(
    path: String,
    target: Option<crate::models::WallpaperTarget>,
) -> Result<(), String> {
    if path.starts_with("mtp://") {
        return Err("Wallpapers cannot be set from a phone".to_string());
    }
    let target = target.unwrap_or(crate::models::WallpaperTarget::Desktop);
    let image_path = PathBuf::from(&path);
    if !image_path.is_file() {
        return Err(format!("Image file not found: {path}"));
    }
    if !is_supported_image_ext(image_path.extension().and_then(|ext| ext.to_str())) {
        return Err("Selected file is not a supported image".to_string());
    }
    tauri::async_runtime::spawn_blocking(move || platform::set_wallpaper(&image_path, target))
        .await
        .map_err(|error| format!("Task join error: {error}"))?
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

    #[test]
    fn linux_mount_filter_keeps_user_storage_and_hides_system_mounts() {
        let home = Path::new("/home/alice");
        assert!(is_linux_visible_mount(Path::new("/"), "ext4", false, home));
        assert!(is_linux_visible_mount(home, "ext4", false, home));
        assert!(is_linux_visible_mount(
            Path::new("/run/media/alice/USB"),
            "exfat",
            false,
            home
        ));
        assert!(is_linux_visible_mount(
            Path::new("/run/user/1000/gvfs/mtp:host=phone"),
            "fuse.gvfsd-fuse",
            false,
            home
        ));
        assert!(is_linux_visible_mount(
            Path::new("/run/user/1000/gvfs"),
            "fuse.gvfsd-fuse",
            false,
            home
        ));
        assert!(!is_linux_visible_mount(
            Path::new("/proc"),
            "proc",
            false,
            home
        ));
        assert!(!is_linux_visible_mount(
            Path::new("/var/lib/snapd/snap"),
            "squashfs",
            false,
            home
        ));
        assert!(!is_linux_visible_mount(
            Path::new("/var/log"),
            "ext4",
            false,
            home
        ));
    }

    #[test]
    fn mtp_paths_round_trip_encoded_folder_names() {
        let folder = "Camera Roll #1";
        let path = mtp_child_path(0x2a, 0x10, &[folder.to_string()], true);
        let parsed = parse_mtp_path(&path).unwrap();

        assert_eq!(parsed.location_id, 0x2a);
        assert_eq!(parsed.storage_id, Some(0x10));
        assert_eq!(parsed.folders, vec![folder]);
        assert!(path.contains("Camera%20Roll%20%231"));
    }

    #[test]
    fn mtp_path_rejects_malformed_escapes() {
        assert!(parse_mtp_path("mtp://2a/10/folder%2").is_err());
        assert!(parse_mtp_path("mtp://not-a-location/").is_err());
    }

    #[test]
    fn gvfs_mount_filter_selects_only_mtp_mounts() {
        assert!(is_gvfs_mtp_mount("mtp:host=device"));
        assert!(!is_gvfs_mtp_mount("smb-share:server=files"));
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn windows_mtp_unsupported_error_explains_driver_recovery() {
        let error = mtp_connection_error(MtpError::Unsupported);
        assert!(error.contains("Portable Devices"));
        assert!(error.contains("MTP driver"));
    }
}
