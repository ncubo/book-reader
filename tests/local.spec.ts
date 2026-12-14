import { readFile } from "node:fs/promises"
import JSZip from "jszip"
import { expect, test, type Page } from "@playwright/test"

const sample = "tests/fixtures/the-quiet-coast.epub"

async function choose(page: Page, path: string | Buffer) {
  const dialog = page.waitForEvent("filechooser")
  await page.getByRole("button", { name: "Open EPUB" }).click()
  await (await dialog).setFiles(typeof path === "string" ? path : {
    name: "My book.epub", mimeType: "application/epub+zip", buffer: path,
  })
  await expect(page.getByTestId("page")).toHaveAttribute("aria-busy", "false")
}

async function customBook(change: (zip: JSZip) => Promise<void>) {
  const zip = await JSZip.loadAsync(await readFile(sample))
  await change(zip)
  return zip.generateAsync({ type: "nodebuffer" })
}

test.beforeEach(async ({ page }) => {
  await page.goto("/")
  await expect(page.getByText(/^Page 1 of/)).toBeVisible()
  await page.context().setOffline(true)
})

test("loads the EPUB cover stylesheet under the desktop content security policy", async ({ page }) => {
  const config = JSON.parse(await readFile("src-tauri/tauri.conf.json", "utf8"))
  await page.evaluate((policy: string) => {
    const meta = document.createElement("meta")
    meta.httpEquiv = "Content-Security-Policy"
    meta.content = policy
    document.head.append(meta)
  }, config.app.security.csp)

  const book = await customBook(async zip => {
    const opf = await zip.file("book.opf")!.async("text")
    zip.file("book.opf", opf.replace("</manifest>",
      '<item id="style" href="cover.css" media-type="text/css"/></manifest>'))
    zip.file("cover.css", `
      .cover { font-size: 0; page-break-before: always; page-break-after: always; }
      .hidden { display: none; }
    `)
    zip.file("c1.xhtml", `<html xmlns="http://www.w3.org/1999/xhtml">
      <head><title>Cover</title><link rel="stylesheet" href="cover.css"/></head>
      <body><h1 class="hidden" title="Cover"></h1>
        <div class="cover">
          <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 600 900">
            <title>Cover art</title><rect width="600" height="900" fill="green"/>
          </svg>
        </div>
      </body></html>`)
  })
  await choose(page, book)
  await expect(page.frames()[1].locator("h1")).toHaveCSS("display", "none")
  const cover = () => page.frames()[1].locator("svg")
  for (const [width, height] of [[1080, 840], [540, 510]]) {
    await page.setViewportSize({ width, height })
    // The old layout also reads "Page 1 of 1". Let both resize observers repaginate.
    await page.evaluate(() => new Promise<void>(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    }))
    await expect(page.getByText("Page 1 of 1", { exact: true })).toBeVisible()
    await expect(cover()).toBeInViewport({ ratio: 0.99 })
  }
  await page.keyboard.press("ArrowRight")
  await expect(page.getByLabel("Chapter", { exact: true })).toHaveValue("1")
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByText("Page 1 of 1", { exact: true })).toBeVisible()
  await expect(cover()).toBeInViewport({ ratio: 0.99 })
})

test("opens an illustrated EPUB offline and crosses chapter boundaries", async ({ page }) => {
  await choose(page, sample)
  await expect(page.getByLabel("Reading engine")).toHaveCount(0)
  const chapters = page.getByLabel("Chapter", { exact: true })
  const frame = () => page.frames()[1]
  await expect.poll(() => frame().locator("img").evaluate(el => (el as HTMLImageElement).naturalWidth)).toBe(1200)
  await chapters.selectOption({ label: "A Day in Glass" })
  await expect(chapters).toHaveValue("1")
  await expect(frame().locator("h1")).toHaveText("A Day in Glass")
  await page.keyboard.press("ArrowLeft")
  await expect(chapters).toHaveValue("0")
  await page.keyboard.press("ArrowRight")
  await expect(chapters).toHaveValue("1")
  await expect(frame().locator("h1")).toHaveText("A Day in Glass")
  await expect(page.getByRole("alert")).toHaveCount(0)
})

test("keeps the open book and position on error, then accepts a different file", async ({ page }) => {
  await choose(page, sample)
  await page.keyboard.press("ArrowRight")
  await expect(page.getByText(/^Page 2 of/)).toBeVisible()
  for (const bad of [Buffer.from("broken"), Buffer.from("PK\x03\x04broken")]) {
    await choose(page, bad)
    await expect(page.getByRole("alert")).toContainText("damaged")
    await expect(page.getByText(/^Page 2 of/)).toBeVisible()
    await page.getByLabel("Dismiss error").click()
  }
  await choose(page, "tests/fixtures/a-room-for-maps.epub")
  await expect(page.getByLabel("Book", { exact: true })).toHaveAttribute("title", "A Room for Maps")
  await expect(page.frames()[1].locator("h1")).toHaveText("The Paper City")
})

test("rejects a missing spine reference without replacing the current passage", async ({ page }) => {
  const book = await customBook(async zip => {
    const opf = await zip.file("book.opf")!.async("text")
    zip.file("book.opf", opf.replace('<itemref idref="c2"/>', '<itemref idref="missing"/><itemref idref="c2"/>'))
  })
  await page.keyboard.press("ArrowRight")
  await expect(page.getByText(/^Page 2 of/)).toBeVisible()
  await choose(page, book)
  await expect(page.getByRole("alert")).toContainText("missing")
  await expect(page.getByLabel("Reading engine")).toBeVisible()
  await expect(page.getByText(/^Page 2 of/)).toBeVisible()
})

test("keeps empty sections navigable in both directions and after reopening", async ({ page }) => {
  const book = await customBook(async zip => {
    const blank = '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Blank</title></head><body></body></html>'
    zip.file("c1.xhtml", blank)
    zip.file("c2.xhtml", blank)
  })
  const chapter = page.getByLabel("Chapter", { exact: true })
  const next = page.getByLabel("Next page")
  const previous = page.getByLabel("Previous page")
  await choose(page, book)
  await expect(page.getByText("Page 1 of 1", { exact: true })).toBeVisible()
  await expect(previous).toBeDisabled()
  await next.click()
  await expect(chapter).toHaveValue("1")
  await choose(page, book)
  await expect(chapter).toHaveValue("1")
  await previous.click()
  await expect(chapter).toHaveValue("0")
  await next.click()
  await expect(chapter).toHaveValue("1")
  await next.click()
  await expect(chapter).toHaveValue("2")
  await expect(page.frames()[1].locator("h1")).toHaveText("Low Water")
})

test("holding an arrow does not queue turns after key release", async ({ page }) => {
  await choose(page, sample)
  await page.keyboard.down("ArrowRight")
  await expect(page.getByText(/^Page 2 of/)).toBeVisible()
  await page.keyboard.down("ArrowRight")
  await page.keyboard.down("ArrowRight")
  await page.keyboard.up("ArrowRight")
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByLabel("Previous page")).toBeDisabled()
  await expect(page.getByText(/^Page 1 of/)).toBeVisible()
})

test("reads nested entries and fragment targets in a single section", async ({ page }) => {
  const book = await customBook(async zip => {
    const nav = await zip.file("nav.xhtml")!.async("text")
    zip.file("nav.xhtml", nav.replace("The Lightkeeper</a>", 'Opening</a><ol><li><a href="c1.xhtml#p14">The Letter</a></li></ol>'))
  })
  await choose(page, book)
  const chapters = page.getByLabel("Chapter", { exact: true })
  await expect(chapters.locator("option")).toHaveCount(4)
  await chapters.selectOption("1")
  await expect(chapters).toHaveValue("1")
  await expect(page.getByText(/^Page 1 of/)).toHaveCount(0)
})

test("uses section numbers without a TOC and blocks active content", async ({ page }) => {
  const book = await customBook(async zip => {
    zip.remove("nav.xhtml")
    const content = await zip.file("c1.xhtml")!.async("text")
    zip.file("c1.xhtml", content.replace("<body>", '<body><script>document.title="Changed"</script>'))
  })
  await choose(page, book)
  await expect(page.getByLabel("Chapter", { exact: true })).toHaveAttribute("title", "Section 1")
  await expect(page.frames()[1].locator("script")).toHaveCount(0)
  await expect(page.frames()[1].locator("h1")).toHaveText("The Lightkeeper")
})

test("explains unsupported fixed layouts", async ({ page }) => {
  const book = await customBook(async zip => {
    const opf = await zip.file("book.opf")!.async("text")
    zip.file("book.opf", opf.replace("</metadata>", '<meta property="rendition:layout">pre-paginated</meta></metadata>'))
  })
  await choose(page, book)
  await expect(page.getByRole("alert")).toContainText("Fixed-layout")
})

test("long book and chapter names keep the page and controls inside a narrow window", async ({ page }) => {
  const book = await customBook(async zip => {
    const nav = await zip.file("nav.xhtml")!.async("text")
    const opf = await zip.file("book.opf")!.async("text")
    const longTitle = "A very long title that should only affect the menu, even when another chapter is selected"
    zip.file("nav.xhtml", nav.replace("Low Water", longTitle))
    zip.file("book.opf", opf.replace("The Quiet Coast", longTitle))
  })
  await choose(page, book)
  await page.getByLabel("Next page").click()
  await expect(page.getByText(/^Page 2 of/)).toBeVisible()

  for (const [width, height] of [[584, 925], [540, 478], [1080, 840]]) {
    await page.setViewportSize({ width, height })
    const dimensions = await page.evaluate(() => {
      const root = document.documentElement
      return { width: root.scrollWidth, height: root.scrollHeight }
    })
    expect(dimensions).toEqual({ width, height })
    for (const name of ["Previous page", "Next page", "Open EPUB"]) {
      await expect(page.getByRole("button", { name })).toBeInViewport({ ratio: 1 })
    }
    await expect(page.getByRole("progressbar")).toBeInViewport({ ratio: 1 })
    const column = (await page.getByTestId("page").boundingBox())!
    expect(column.x + column.width / 2).toBeCloseTo(width / 2, 0)
  }
})

test("large print and sepia fit in a small window and carry across books", async ({ page }) => {
  await choose(page, sample)
  await page.setViewportSize({ width: 540, height: 478 })
  await page.getByRole("button", { name: "Reading settings" }).click()
  const panel = page.getByRole("dialog")
  await panel.getByRole("button", { name: "Sepia" }).click()
  await panel.getByLabel("Margins").selectOption("Wide")
  const increase = panel.getByLabel("Increase font size")
  await increase.click({ clickCount: 12 })
  await expect(increase).toBeDisabled()
  await panel.getByLabel("Close settings").click()
  await expect(page.frames()[1].locator("body")).toHaveCSS("font-size", "32px")
  await expect(page.frames()[1].locator("p").first()).toHaveCSS("color", "rgb(70, 50, 34)")
  const image = page.frames()[1].locator("img")
  // At maximum size the heading may occupy the entire first page.
  if ((await image.boundingBox())!.x > 540) await page.keyboard.press("ArrowRight")
  await expect(image).toBeInViewport({ ratio: 0.99 })
  await choose(page, "tests/fixtures/a-room-for-maps.epub")
  await expect(page.frames()[1].locator("body")).toHaveCSS("font-size", "32px")
  await expect(page.locator("main")).toHaveAttribute("data-theme", "Sepia")
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(540)
  await page.keyboard.press("ArrowRight")
  await expect(page.getByText(/^Page 2 of/)).toBeVisible()
})

test("restores two books in reverse order after a restart with a different window size", async ({ page }) => {
  const maps = "tests/fixtures/a-room-for-maps.epub"
  const chapters = page.getByLabel("Chapter", { exact: true })
  await choose(page, sample)
  await page.getByRole("button", { name: "Reading settings" }).click()
  const panel = page.getByRole("dialog")
  await panel.getByRole("button", { name: "Dark" }).click()
  await panel.getByLabel("Increase font size").click()
  await panel.getByLabel("Line spacing").selectOption("Relaxed")
  await panel.getByLabel("Margins").selectOption("Wide")
  await panel.getByLabel("Typeface").selectOption("Sans serif")
  await panel.getByLabel("Close settings").click()
  await chapters.selectOption("2")
  await expect(chapters).toHaveValue("2")
  await choose(page, maps)
  await page.keyboard.press("ArrowRight")
  await expect(page.getByText(/^Page 2 of/)).toBeVisible()
  const passage = () => page.evaluate(() => {
    const view = document.querySelector("foliate-view") as HTMLElement & { lastLocation: { range: Range } }
    return view.lastLocation.range.toString().trim()
  })
  const firstLine = (await passage()).slice(0, 24)
  expect(firstLine.length).toBeGreaterThan(0)

  await page.context().setOffline(false)
  await page.setViewportSize({ width: 640, height: 700 })
  await page.reload()
  await expect(page.locator("main")).toHaveAttribute("data-theme", "Dark")
  await expect(page.getByText(/^Page 1 of/)).toBeVisible()
  await page.context().setOffline(true)
  // A buffer is presented by the test picker under a different name.
  await choose(page, await readFile(maps))
  await expect.poll(passage).toContain(firstLine)
  await expect(page.frames()[1].locator("body")).toHaveCSS("font-size", "21px")
  await expect(page.frames()[1].locator("body")).toHaveCSS("font-family", "system-ui, sans-serif")
  await expect(page.frames()[1].locator("p").first()).toHaveCSS("line-height", "40.95px")
  expect((await page.getByTestId("page").boundingBox())!.width).toBeCloseTo(640 * 0.73, 0)
  await choose(page, await readFile(sample))
  await expect(chapters).toHaveValue("2")
  await expect(page.frames()[1].locator("h1")).toHaveText("Low Water")
  await expect(page.getByRole("alert")).toHaveCount(0)
})
