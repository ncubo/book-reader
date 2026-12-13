import { expect, it } from "vitest"
import { pageControls } from "../src/reader/position"

it("disables navigation until a book is ready", () => {
  expect(pageControls(undefined, 3)).toEqual({ canGoBack: false, canGoForward: false })
})

it.each([
  [0, 1, false, true],
  [0, 3, true, true],
  [1, 1, true, true],
  [1, 3, true, false],
] as const)("navigates across chapter boundaries at chapter %i, page %i", (chapter, page, canGoBack, canGoForward) => {
  expect(pageControls({ chapter, page, total: 3, cfi: "" }, 2)).toEqual({ canGoBack, canGoForward })
})
