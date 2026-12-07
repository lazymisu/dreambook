// Comandos mínimos para los vaults en carpeta. El resto (índice, formato, watcher) vive en src/store/vault.ts.
use std::io::Write;
use std::path::{Path, PathBuf};

use sha2::{Digest, Sha256};
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_fs::FsExt;

/// Solo se escribe dentro de las carpetas que el usuario eligió (el mismo alcance que el plugin fs).
fn allowed<R: Runtime>(app: &AppHandle<R>, path: &Path) -> Result<(), String> {
  if app.fs_scope().is_allowed(path) {
    Ok(())
  } else {
    Err(format!("ruta no permitida: {}", path.display()))
  }
}

/// Escribe un archivo de forma atómica: primero a un temporal en la misma carpeta y luego `rename`,
/// así un corte a mitad de camino nunca deja un archivo a medias (importante con sincronizadores como iCloud).
/// El contenido llega crudo en el cuerpo y la ruta en el encabezado `path` (codificada como URI).
#[tauri::command]
pub fn write_atomic<R: Runtime>(app: AppHandle<R>, request: Request<'_>) -> Result<(), String> {
  let raw = request
    .headers()
    .get("path")
    .and_then(|v| v.to_str().ok())
    .ok_or("falta el encabezado path")?;
  let path = PathBuf::from(percent_decode(raw)?);
  let InvokeBody::Raw(data) = request.body() else {
    return Err("se esperaba un cuerpo binario".into());
  };
  allowed(&app, &path)?;
  let dir = path.parent().ok_or("ruta sin carpeta")?;
  std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
  let name = path.file_name().ok_or("ruta sin nombre")?.to_string_lossy();
  let tmp = dir.join(format!(".{name}.{}.tmp", std::process::id()));
  let result = (|| {
    let mut file = std::fs::File::create(&tmp)?;
    file.write_all(data)?;
    file.sync_all()?;
    std::fs::rename(&tmp, &path)
  })();
  if result.is_err() {
    let _ = std::fs::remove_file(&tmp);
  }
  result.map_err(|e| e.to_string())
}

/// Deja mostrar con el protocolo `asset` los archivos de un vault que la app ya puede leer (alcance de fs).
/// Así, aunque se haya perdido el permiso del protocolo, las imágenes y videos del vault se ven.
#[tauri::command]
pub fn allow_vault<R: Runtime>(app: AppHandle<R>, path: PathBuf) -> Result<(), String> {
  allowed(&app, &path)?;
  app
    .asset_protocol_scope()
    .allow_directory(&path, true)
    .map_err(|e| e.to_string())
}

/// Primer uso: crea (o reutiliza) `Documentos/Dreambook Vault` y le da permiso a la app,
/// igual que si el usuario la hubiera elegido en el diálogo. Devuelve la ruta.
#[tauri::command]
pub async fn default_vault<R: Runtime>(app: AppHandle<R>) -> Result<PathBuf, String> {
  let path = app
    .path()
    .document_dir()
    .map_err(|e| e.to_string())?
    .join("Dreambook Vault");
  std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
  app.fs_scope().allow_directory(&path, true).map_err(|e| e.to_string())?;
  app
    .asset_protocol_scope()
    .allow_directory(&path, true)
    .map_err(|e| e.to_string())?;
  Ok(path)
}

/// sha256 de un archivo en hexadecimal: identifica blobs para la sincronización.
#[tauri::command]
pub async fn hash_file<R: Runtime>(app: AppHandle<R>, path: PathBuf) -> Result<String, String> {
  allowed(&app, &path)?;
  tauri::async_runtime::spawn_blocking(move || {
    let mut file = std::fs::File::open(&path).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    std::io::copy(&mut file, &mut hasher).map_err(|e| e.to_string())?;
    Ok(hex(&hasher.finalize()))
  })
  .await
  .map_err(|e| e.to_string())?
}

fn hex(bytes: &[u8]) -> String {
  bytes.iter().map(|b| format!("{b:02x}")).collect()
}

/// `encodeURIComponent` al revés: los encabezados HTTP solo aceptan ASCII.
fn percent_decode(s: &str) -> Result<String, String> {
  let bytes = s.as_bytes();
  let mut out = Vec::with_capacity(bytes.len());
  let mut i = 0;
  while i < bytes.len() {
    if bytes[i] == b'%' && i + 2 < bytes.len() {
      let h = std::str::from_utf8(&bytes[i + 1..i + 3]).map_err(|e| e.to_string())?;
      out.push(u8::from_str_radix(h, 16).map_err(|e| e.to_string())?);
      i += 3;
    } else {
      out.push(bytes[i]);
      i += 1;
    }
  }
  String::from_utf8(out).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn decodifica_rutas() {
    assert_eq!(percent_decode("%2FUsers%2Fyo%2FMi%20vault%2Fni%C3%B1o.md").unwrap(), "/Users/yo/Mi vault/niño.md");
  }

  #[test]
  fn hex_en_minusculas() {
    assert_eq!(hex(&[0, 171, 255]), "00abff");
  }
}
