//! Edits: changed files are written to the `mods` folder of the game folder, under the path of the original. The
//! originals are never written to; nothing is written outside `mods`.

use std::path::{Component, Path, PathBuf};

use anyhow::{Context, Result, ensure};
use serde::Deserialize;

use crate::fs::{Located, locate};

/// Where edits go, in the game folder.
const FOLDER: &str = "mods";

/// What an edit puts in place of a file.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Content {
    /// The text of a text file, edited in the app.
    Text(String),
    /// Another file the user picked.
    File(PathBuf),
}

/// `name` as one file name every system takes: no separators, no reserved characters, no trailing dot.
fn file_name(name: &str) -> Result<String> {
    let clean: String = name
        .chars()
        .map(|letter| match letter {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            letter if letter.is_control() => '_',
            letter => letter,
        })
        .collect();
    let clean = clean.trim().trim_end_matches('.').to_owned();
    ensure!(
        !clean.is_empty() && clean != "..",
        "{name:?} cannot be the name of a file"
    );
    Ok(clean)
}

/// Where the edit of `path` goes from the `mods` folder: the path of the original from the game folder; for a
/// resource (`<archive>#<offset>`), a file called `name` in a folder called like its archive.
fn target(root: &Path, path: &str, name: &str) -> Result<PathBuf> {
    let (file, is_resource) = match path.rsplit_once('#') {
        // A loose file can have a `#` in its own name.
        Some((archive, offset)) if u64::from_str_radix(offset, 16).is_ok() && !Path::new(path).exists() => {
            (archive, true)
        }
        _ => (path, false),
    };
    let Located {
        path: file, relative, ..
    } = locate(root, Path::new(file))?;
    ensure!(file.is_file(), "{} is not a file", file.display());
    let mut relative = PathBuf::from(relative);
    // A file that is in the mods folder already is its own edit.
    if let Ok(inside) = relative.strip_prefix(FOLDER) {
        relative = inside.to_owned();
    }
    if is_resource {
        relative.push(file_name(name)?);
    }
    ensure!(
        relative.components().all(|part| matches!(part, Component::Normal(_))),
        "{} cannot be written to the mods folder",
        relative.display()
    );
    Ok(relative)
}

/// Writes `content` as the edit of `path`; returns where it went.
fn save(root: &Path, path: &str, name: &str, content: Content) -> Result<PathBuf> {
    let root = dunce::canonicalize(root)?;
    let relative = target(&root, path, name)?;
    let mods = root.join(FOLDER);
    std::fs::create_dir_all(&mods).with_context(|| format!("cannot make {}", mods.display()))?;
    // Links are followed before anything is written: `mods`, or a folder in it, may lead elsewhere.
    ensure!(
        dunce::canonicalize(&mods)? == mods,
        "{} is a link to another folder",
        mods.display()
    );
    let dest = mods.join(&relative);
    let folder = dest.parent().context("the edit has no folder")?;
    std::fs::create_dir_all(folder).with_context(|| format!("cannot make {}", folder.display()))?;
    ensure!(
        dunce::canonicalize(folder)?.starts_with(&mods),
        "{} leads out of the mods folder",
        folder.display()
    );

    let bytes = match content {
        Content::Text(text) => {
            let marked = std::fs::read(path).is_ok_and(|original| original.starts_with(b"\xEF\xBB\xBF"));
            let mut bytes = if marked { b"\xEF\xBB\xBF".to_vec() } else { Vec::new() };
            bytes.extend_from_slice(text.as_bytes());
            bytes
        }
        Content::File(source) => std::fs::read(&source).with_context(|| format!("cannot read {}", source.display()))?,
    };
    // Written beside, then put in place at once: a full disk never leaves half a file.
    let part = folder.join(format!(
        ".{}.part",
        dest.file_name().unwrap_or_default().to_string_lossy()
    ));
    let written = std::fs::write(&part, bytes).and_then(|()| std::fs::rename(&part, &dest));
    if written.is_err() {
        let _ = std::fs::remove_file(&part);
    }
    written.with_context(|| format!("cannot write {}", dest.display()))?;
    Ok(dest)
}

/// The text of the edit of `path`; nothing when there is none, or when it is no text the app could edit.
fn read(root: &Path, path: &str, name: &str) -> Result<Option<String>> {
    let root = dunce::canonicalize(root)?;
    let mods = root.join(FOLDER);
    let Ok(file) = dunce::canonicalize(mods.join(target(&root, path, name)?)) else {
        return Ok(None);
    };
    ensure!(
        file.starts_with(&mods),
        "{} leads out of the mods folder",
        file.display()
    );
    if std::fs::metadata(&file)?.len() > crate::file::TEXT_LIMIT as u64 {
        return Ok(None);
    }
    let bytes = std::fs::read(&file).with_context(|| format!("cannot read {}", file.display()))?;
    let text = String::from_utf8(bytes).ok().filter(|text| !text.contains('\0'));
    Ok(text.map(|text| text.trim_start_matches('\u{FEFF}').to_owned()))
}

/// Every file of the `mods` folder, from it, with forward slashes; empty when there is no such folder.
fn list(root: &Path) -> Vec<String> {
    fn walk(folder: &Path, from: &str, found: &mut Vec<String>) {
        let Ok(entries) = std::fs::read_dir(folder) else {
            return;
        };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            // `file_type` does not follow links, so a link loop cannot hang the walk.
            let Ok(kind) = entry.file_type() else { continue };
            if name.starts_with('.') {
                continue;
            }
            let path = if from.is_empty() {
                name
            } else {
                format!("{from}/{name}")
            };
            if kind.is_dir() {
                walk(&entry.path(), &path, found);
            } else if kind.is_file() {
                found.push(path);
            }
        }
    }
    let mut found = Vec::new();
    walk(&root.join(FOLDER), "", &mut found);
    found.sort();
    found
}

/// Writes an edit of `path` (a file of the game folder, or a resource as `<archive>#<offset>`, then called `name`)
/// to the mods folder; returns where it went.
#[tauri::command]
pub async fn save_mod(root: PathBuf, path: String, name: String, content: Content) -> Result<PathBuf, String> {
    tauri::async_runtime::spawn_blocking(move || save(&root, &path, &name, content))
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| format!("{error:#}"))
}

/// The text of the edit of `path` in the mods folder, `name` as [`save_mod`] takes it; null when there is none.
#[tauri::command]
pub async fn read_mod(root: PathBuf, path: String, name: String) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || read(&root, &path, &name))
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| format!("{error:#}"))
}

/// The files of the mods folder, from it.
#[tauri::command]
pub async fn list_mods(root: PathBuf) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || list(&root))
        .await
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn game_folder(test: &str) -> PathBuf {
        let root = std::env::temp_dir().join(format!("plonk-mods-{test}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(root.join("data")).unwrap();
        std::fs::write(root.join("data/settings.xml"), "\u{FEFF}<a/>").unwrap();
        std::fs::write(root.join("common.rpf"), b"synthetic").unwrap();
        dunce::canonicalize(root).unwrap()
    }

    fn text(value: &str) -> Content {
        Content::Text(value.to_owned())
    }

    #[test]
    fn an_edit_leaves_the_original_alone() {
        let root = game_folder("original");
        let original = root.join("data/settings.xml");
        let dest = save(&root, original.to_str().unwrap(), "ignored", text("<b/>")).unwrap();
        assert_eq!(dest, root.join("mods/data/settings.xml"));
        // The mark at the start of the original is kept.
        assert_eq!(std::fs::read_to_string(&dest).unwrap(), "\u{FEFF}<b/>");
        assert_eq!(std::fs::read_to_string(&original).unwrap(), "\u{FEFF}<a/>");
        assert_eq!(list(&root), ["data/settings.xml"]);
    }

    #[test]
    fn a_saved_edit_is_read_back() {
        let root = game_folder("read");
        let original = root.join("data/settings.xml");
        let path = original.to_str().unwrap();
        assert_eq!(read(&root, path, "").unwrap(), None);
        save(&root, path, "", text("<b/>")).unwrap();
        assert_eq!(read(&root, path, "").unwrap().as_deref(), Some("<b/>"));
        let resource = format!("{}#1f00", root.join("common.rpf").display());
        save(&root, &resource, "notes.txt", text("mine")).unwrap();
        assert_eq!(read(&root, &resource, "notes.txt").unwrap().as_deref(), Some("mine"));
        // What replaced it is not text: there is nothing to show in an editor.
        std::fs::write(root.join("mods/data/settings.xml"), [0u8, 159, 146, 150]).unwrap();
        assert_eq!(read(&root, path, "").unwrap(), None);
    }

    #[test]
    fn a_file_of_the_mods_folder_is_its_own_edit() {
        let root = game_folder("again");
        let original = root.join("data/settings.xml");
        let first = save(&root, original.to_str().unwrap(), "", text("1")).unwrap();
        let second = save(&root, first.to_str().unwrap(), "", text("2")).unwrap();
        assert_eq!(first, second);
        assert_eq!(list(&root).len(), 1);
    }

    #[test]
    fn a_resource_goes_to_a_folder_called_like_its_archive() {
        let root = game_folder("resource");
        let source = root.join("data/settings.xml");
        let path = format!("{}#1f00", root.join("common.rpf").display());
        let dest = save(&root, &path, "surf/van.ytd", Content::File(source)).unwrap();
        assert_eq!(dest, root.join("mods/common.rpf/surf_van.ytd"));
        assert_eq!(std::fs::read(root.join("common.rpf")).unwrap(), b"synthetic");
    }

    #[test]
    fn names_and_paths_cannot_lead_out() {
        let root = game_folder("out");
        let path = format!("{}#1f00", root.join("common.rpf").display());
        assert_eq!(
            save(&root, &path, "../../evil.txt", text("x")).unwrap(),
            root.join("mods/common.rpf/.._.._evil.txt")
        );
        assert!(save(&root, &path, "..", text("x")).is_err());
        let outside = std::env::temp_dir().join(format!("plonk-mods-outside-{}", std::process::id()));
        std::fs::write(&outside, "x").unwrap();
        assert!(save(&root, outside.to_str().unwrap(), "", text("x")).is_err());
        std::fs::remove_file(outside).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn a_mods_folder_that_is_a_link_is_refused() {
        let root = game_folder("link");
        let elsewhere = game_folder("link-elsewhere");
        std::os::unix::fs::symlink(&elsewhere, root.join("mods")).unwrap();
        let original = root.join("data/settings.xml");
        assert!(save(&root, original.to_str().unwrap(), "", text("x")).is_err());
    }
}
