import coast from "../../tests/fixtures/the-quiet-coast.epub?url"
import maps from "../../tests/fixtures/a-room-for-maps.epub?url"

export const samples = [
  { title: "The Quiet Coast", url: coast, chapters: ["The Lightkeeper", "A Day in Glass", "Low Water"] },
  { title: "A Room for Maps", url: maps, chapters: ["The Paper City"] },
]

export type Sample = typeof samples[number]

export async function loadSample(sample: Sample, signal: AbortSignal) {
  const response = await fetch(sample.url, { signal })
  if (!response.ok) throw new Error("Missing EPUB fixture")
  return new File([await response.blob()], sample.title + ".epub", { type: "application/epub+zip" })
}
