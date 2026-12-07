// Comandos mínimos para los vaults en carpeta. El resto (índice, formato, watcher) vive en src/store/vault.ts.
use std::io::{Read, Write};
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
  tauri::async_runtime::spawn_blocking(move || sha256_file(&path))
    .await
    .map_err(|e| e.to_string())?
}

fn sha256_file(path: &Path) -> Result<String, String> {
  let mut file = std::fs::File::open(path).map_err(|e| e.to_string())?;
  let mut hasher = Sha256::new();
  // sha2 0.11 ya no implementa io::Write: se lee por bloques en lugar de io::copy.
  let mut buffer = vec![0u8; 64 * 1024];
  loop {
    let read = file.read(&mut buffer).map_err(|e| e.to_string())?;
    if read == 0 {
      break;
    }
    hasher.update(&buffer[..read]);
  }
  Ok(hex(&hasher.finalize()))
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

  #[test]
  fn sha256_de_un_archivo() {
    let dir = std::env::temp_dir().join(format!("dreambook-hash-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("abc.txt");
    std::fs::write(&path, b"abc").unwrap();
    assert_eq!(sha256_file(&path).unwrap(), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    // Más grande que el bloque de lectura (64 KiB), para cubrir varias vueltas.
    std::fs::write(&path, vec![b'a'; 200_000]).unwrap();
    assert_eq!(sha256_file(&path).unwrap(), "2287d207f24a941ff3b56c04c8a25ad56b63e3023207b3bb5b4ac0c9869d74be");
    std::fs::remove_dir_all(&dir).unwrap();
  }
}
