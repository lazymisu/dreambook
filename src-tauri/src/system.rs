// Comandos de sistema para Ajustes y la bienvenida: estado de la cámara y herramientas de desarrollo.

/// Estado del permiso de cámara: "granted", "denied", "prompt" o "unknown".
/// En macOS lo decide el sistema (TCC), no el webview, así que se pregunta a AVFoundation.
#[tauri::command]
pub fn camera_status() -> &'static str {
  #[cfg(target_os = "macos")]
  {
    use objc2_av_foundation::{AVAuthorizationStatus, AVCaptureDevice, AVMediaTypeVideo};
    let Some(video) = (unsafe { AVMediaTypeVideo }) else { return "unknown" };
    let status = unsafe { AVCaptureDevice::authorizationStatusForMediaType(video) };
    return match status {
      AVAuthorizationStatus::Authorized => "granted",
      AVAuthorizationStatus::Denied | AVAuthorizationStatus::Restricted => "denied",
      AVAuthorizationStatus::NotDetermined => "prompt",
      _ => "unknown",
    };
  }
  #[allow(unreachable_code)]
  "unknown"
}

/// Abre el inspector web (Ajustes → Desarrollador).
#[tauri::command]
pub fn open_devtools(window: tauri::WebviewWindow) {
  window.open_devtools();
}
