import { expect, it } from "vitest"
import { bookKey } from "../src/reader/storage"
import { defaults, parsePreferences } from "../src/reader/preferences"

it("restores validated typography and theme preferences", () => {
  const settings = { theme: "Dark", font: "Palatino", size: 26, spacing: "Compact", margins: "Wide" }
  expect(parsePreferences(JSON.stringify(settings))).toEqual(settings)
})

it("falls back to defaults for missing, damaged or unsupported preferences", () => {
  for (const value of [null, "broken", "{}", JSON.stringify({ ...defaults, size: 0 }),
    JSON.stringify({ ...defaults, theme: "constructor" })]) {
    expect(parsePreferences(value)).toEqual(defaults)
  }
})

it("identifies renamed copies by content and distinguishes books with the same name", async () => {
  const signal = new AbortController().signal
  const key = await bookKey(new File(["one"], "a.epub"), signal)
  expect(await bookKey(new File(["one"], "b.epub"), signal)).toBe(key)
  expect(await bookKey(new File(["two"], "a.epub"), signal)).not.toBe(key)
})
