// Contenedor de escritorio de Dreambook. La lógica vive en el frontend (src/);
// aquí se registran los plugins y los comandos mínimos de los vaults.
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
    .plugin(tauri_plugin_clipboard_manager::init());

  #[cfg(desktop)]
  let builder = builder.plugin(tauri_plugin_window_state::Builder::new().build());

  builder
    .invoke_handler(tauri::generate_handler![vault::write_atomic, vault::hash_file, vault::allow_vault, vault::default_vault])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("no se pudo iniciar Dreambook");
}
