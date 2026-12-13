use rusqlite::{params, Connection, OptionalExtension};
use std::{path::Path, sync::Mutex};
use tauri::{AppHandle, Manager};

pub struct Storage(Mutex<Connection>);

impl Storage {
    pub fn open(directory: &Path) -> Result<Self, Box<dyn std::error::Error>> {
        std::fs::create_dir_all(directory)?;
        let connection = Connection::open(directory.join("reader.sqlite3"))?;
        connection.execute_batch(
            "CREATE TABLE IF NOT EXISTS reading_state (
                key TEXT PRIMARY KEY NOT NULL,
                value TEXT NOT NULL
            );",
        )?;
        Ok(Self(Mutex::new(connection)))
    }

    fn read(&self, key: &str) -> Result<Option<String>, String> {
        let db = self.0.lock().map_err(|_| "Storage unavailable")?;
        db.query_row(
            "SELECT value FROM reading_state WHERE key = ?1",
            [key],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| error.to_string())
    }

    fn write(&self, key: &str, value: &str) -> Result<(), String> {
        let db = self.0.lock().map_err(|_| "Storage unavailable")?;
        db.execute(
            "INSERT INTO reading_state (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )
        .map(|_| ())
        .map_err(|error| error.to_string())
    }
}

#[tauri::command]
pub fn read_state(app: AppHandle, key: String) -> Result<Option<String>, String> {
    app.try_state::<Storage>()
        .ok_or("Storage unavailable")?
        .read(&key)
}

#[tauri::command]
pub fn write_state(app: AppHandle, key: String, value: String) -> Result<(), String> {
    app.try_state::<Storage>()
        .ok_or("Storage unavailable")?
        .write(&key, &value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_the_latest_position_per_book_across_restarts() {
        let dir = std::env::temp_dir().join(format!("reader-test-{}", std::process::id()));
        std::fs::create_dir(&dir).unwrap();
        {
            let store = Storage::open(&dir).unwrap();
            assert_eq!(store.read("missing").unwrap(), None);
            store.write("book-a", "first").unwrap();
            store.write("book-b", "second").unwrap();
            store.write("book-a", "third").unwrap();
            store.write("preferences", "Georgia").unwrap();
        }
        let store = Storage::open(&dir).unwrap();
        assert_eq!(store.read("book-b").unwrap().as_deref(), Some("second"));
        assert_eq!(store.read("book-a").unwrap().as_deref(), Some("third"));
        assert_eq!(
            store.read("preferences").unwrap().as_deref(),
            Some("Georgia")
        );
        drop(store);
        std::fs::remove_file(dir.join("reader.sqlite3")).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }
}
