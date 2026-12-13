import { expect, it } from "vitest"
import { currentChapter, getContents } from "../src/reader/contents"

const sections = [
  { id: "cover.xhtml", size: 132 },
  { id: "body.xhtml", size: 4242 },
  { id: "notes.xhtml", size: 87, linear: "no" },
]

it("keeps missing sections and nested targets in reading order", () => {
  const chapters = getContents(sections, [
    { label: "One", href: "body.xhtml", subitems: [
      { label: "Two", href: "body.xhtml#two" },
    ] },
    { label: "Missing", href: "unknown.xhtml" },
  ])
  expect(chapters.map(item => item.title)).toEqual(["Section 1", "One", "Two"])
  expect(currentChapter(chapters, 1, "body.xhtml#two")).toBe(2)
  expect(currentChapter(chapters, 1)).toBe(1)
})

it("includes non-linear sections only when explicitly linked", () => {
  expect(getContents(sections)).toHaveLength(2)
  const chapters = getContents(sections, [{ label: "Notes", href: "notes.xhtml" }])
  expect(chapters.at(-1)?.title).toBe("Notes")
})
