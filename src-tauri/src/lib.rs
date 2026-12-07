// Contenedor de escritorio de Dreambook. La lógica vive en el frontend (src/);
// aquí se registran los plugins y los comandos mínimos de los vaults.
mod system;
mod vault;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let builder = tauri::Builder::default()
    // persisted-scope debe ir después de fs: recuerda las carpetas de vault permitidas.
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_persisted_scope::init())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_store::Builder::new().build())
    .plugin(tauri_plugin_http::init())
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_clipboard_manager::init())
    .plugin(tauri_plugin_os::init())
    // Registros también en producción, en la carpeta de logs de la app (Ajustes → Desarrollador la abre).
    .plugin(
      tauri_plugin_log::Builder::default()
        .level(log::LevelFilter::Info)
        .targets([
          tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::LogDir { file_name: None }),
          tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Stdout),
        ])
        .max_file_size(2_000_000)
        .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepOne)
        .build(),
    );

  #[cfg(desktop)]
  let builder = builder
    .plugin(tauri_plugin_window_state::Builder::new().build())
    // Actualizaciones: el manifiesto latest.json vive en los Releases de GitHub (ver docs/releases.md).
    .plugin(tauri_plugin_updater::Builder::new().build())
    .plugin(tauri_plugin_process::init());

  // El ítem "Ajustes…" del menú de macOS se arma desde el frontend (para traducirlo), pero su
  // acción en JS no siempre llega: el evento se reenvía desde aquí y la página lo escucha.
  #[cfg(desktop)]
  let builder = builder.on_menu_event(|app, event| {
    if event.id().as_ref() == "settings" {
      use tauri::Emitter;
      let _ = app.emit("open-settings", ());
    }
  });

  builder
    .invoke_handler(tauri::generate_handler![vault::write_atomic, vault::hash_file, vault::allow_vault, vault::default_vault, system::camera_status, system::open_devtools])
    .run(tauri::generate_context!())
    .expect("no se pudo iniciar Dreambook");
}
