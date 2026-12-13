#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod storage;

use tauri::Manager;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            // Keep the reader usable if local storage is unavailable.
            if let Ok(directory) = app.path().app_local_data_dir() {
                match storage::Storage::open(&directory) {
                    Ok(storage) => {
                        app.manage(storage);
                    }
                    Err(error) => eprintln!("Could not open the reading database: {error}"),
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            storage::read_state,
            storage::write_state
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Book Reader");
}
