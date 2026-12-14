import { sha256 } from "@noble/hashes/sha2.js"
import { bytesToHex } from "@noble/hashes/utils.js"
import { invoke, isTauri } from "@tauri-apps/api/core"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { defaults, parsePreferences } from "./preferences"

export async function bookKey(file: File, signal: AbortSignal) {
  // Hash in chunks so large illustrated books don't need a second full copy in memory.
  const hash = sha256.create()
  const chunk = 1024 * 1024
  for (let offset = 0; offset < file.size; offset += chunk) {
    signal.throwIfAborted()
    hash.update(new Uint8Array(await file.slice(offset, offset + chunk).arrayBuffer()))
  }
  return "book:" + bytesToHex(hash.digest())
}

let pending = Promise.resolve()

export async function readState(key: string) {
  await pending
  if (isTauri()) return invoke<string | null>("read_state", { key })
  return localStorage.getItem("reader:" + key)
}

export function writeState(key: string, value: string) {
  // Serialize writes so a fast sequence of page turns cannot save out of order.
  const result = pending.then(() => {
    if (isTauri()) return invoke<void>("write_state", { key, value })
    localStorage.setItem("reader:" + key, value)
  })
  pending = result.catch(() => {})
  return result
}

export async function initializeStorage() {
  try {
    if (isTauri()) {
      await getCurrentWindow().onCloseRequested(async () => {
        await pending
      })
    }
    const preferences = parsePreferences(await readState("preferences"))
    return { preferences, available: true }
  } catch {
    return { preferences: defaults, available: false }
  }
}
