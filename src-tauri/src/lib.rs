use std::fs;
use std::path::PathBuf;

/// Get the config file path (~/.windock/config.json)
fn config_path() -> PathBuf {
    let mut p = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    p.push(".windock");
    fs::create_dir_all(&p).ok();
    p.push("config.json");
    p
}

#[tauri::command]
fn load_config() -> String {
    let path = config_path();
    fs::read_to_string(&path).unwrap_or_else(|_| "{}".into())
}

#[tauri::command]
fn save_config(data: String) {
    let path = config_path();
    fs::write(&path, &data).ok();
}

#[tauri::command]
fn launch_app(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        std::process::Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn pick_file() -> Result<String, String> {
    // This is a simple stub — actual file picking uses tauri-plugin-dialog on frontend
    Err("Use frontend dialog".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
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
        .invoke_handler(tauri::generate_handler![
            load_config,
            save_config,
            launch_app,
            pick_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
