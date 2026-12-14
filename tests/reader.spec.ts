import { test, expect, type Page } from "@playwright/test"

async function words(page: Page) {
  // The status can update one paint before the iframe has moved.
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  }))
  const frame = page.frames().find(frame => frame.parentFrame())!
  const box = (await (await frame.frameElement()).boundingBox())!
  const column = (await page.getByTestId("page").boundingBox())!
  return frame.evaluate(({ box, column }) => {
    const range = document.createRange()
    const visible = []
    let index = 0
    for (const p of document.querySelectorAll("p")) {
      const text = p.firstChild!
      for (const match of text.textContent!.matchAll(/\S+/g)) {
        range.setStart(text, match.index)
        range.setEnd(text, match.index + match[0].length)
        const rect = range.getBoundingClientRect()
        const x = rect.x + rect.width / 2 + box.x - column.x
        if (x > 0 && x < column.width) visible.push(index)
        index++
      }
    }
    return visible
  }, { box, column })
}

async function openSample(page: Page, engine: string, title: string) {
  const errors: Error[] = []
  page.on("pageerror", error => errors.push(error))
  await page.route("**/*", route => {
    if (new URL(route.request().url()).hostname === "localhost") return route.continue()
    return route.abort()
  })
  await page.goto("/")
  const status = page.getByText(/^Page [0-9]+ of [0-9]+$/)
  await expect(status).toBeVisible()
  await page.getByLabel("Reading engine").selectOption(engine)
  await expect(status).toBeVisible()
  await expect(page.getByTestId("page")).toHaveAttribute("aria-busy", "false")
  await expect(page.getByLabel("Reading engine")).toHaveValue(engine)
  await page.getByLabel("Book", { exact: true }).selectOption(title)
  await expect(page.getByTestId("page")).toHaveAttribute("aria-busy", "false")
  await expect(page.getByLabel("Book", { exact: true })).toHaveValue(title)
  await expect(status).toBeVisible()
  return { status, errors }
}

for (const engine of ["foliate-js", "epub.js"]) {
  for (const title of ["The Quiet Coast", "A Room for Maps"]) {
    test(engine + " / " + title, async ({ page }) => {
      const { status, errors } = await openSample(page, engine, title)
      if (title === "The Quiet Coast") {
        const image = page.frames()[1].locator("img")
        await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBe(1200)
        const art = (await image.boundingBox())!
        const column = (await page.getByTestId("page").boundingBox())!
        expect(art.x).toBeGreaterThanOrEqual(column.x)
        expect(art.x + art.width).toBeLessThanOrEqual(column.x + column.width)
        expect(art.width / art.height).toBeCloseTo(1200 / 320, 1)
      }
      const first = await words(page)
      expect(first[0]).toBe(0)
      await page.getByLabel("Next page").click()
      await expect(status).toContainText("Page 2 ")
      const second = await words(page)
      expect(second[0]).toBe(first.at(-1)! + 1)

      const before = await status.textContent()
      await page.setViewportSize({ width: 640, height: 700 })
      await expect(status).not.toHaveText(before!)
      const resized = await words(page)
      expect(resized).toContain(second[0])
      const after = await status.textContent()
      await page.keyboard.press("ArrowRight")
      await expect(status).not.toHaveText(after!)
      await expect.poll(async () => (await words(page))[0]).toBe(resized.at(-1)! + 1)
      expect(errors).toEqual([])
    })
  }

  test(engine + " / chapter navigation", async ({ page }) => {
    const { status, errors } = await openSample(page, engine, "The Quiet Coast")
    const chapters = page.getByLabel("Chapter", { exact: true })
    await chapters.selectOption("1")
    await expect(chapters).toHaveValue("1")
    await expect(page.frames()[1].locator("h1")).toHaveText("A Day in Glass")
    await expect(status).toContainText("Page 1 ")
    await page.getByLabel("Previous page").click()
    await expect(chapters).toHaveValue("0")
    await expect(page.frames()[1].locator("h1")).toHaveText("The Lightkeeper")
    await page.getByLabel("Next page").click()
    await expect(chapters).toHaveValue("1")
    await expect(status).toContainText("Page 1 ")
    expect(errors).toEqual([])
  })
}

for (const engine of ["foliate-js", "epub.js"]) {
  test(engine + " / apply reading settings without losing the passage", async ({ page }) => {
    const { status, errors } = await openSample(page, engine, "A Room for Maps")
    await page.getByLabel("Next page").click()
    await expect(status).toContainText("Page 2 ")
    const anchor = (await words(page))[0]
    await page.getByRole("button", { name: "Reading settings" }).click()
    const panel = page.getByRole("dialog")
    await panel.getByRole("button", { name: "Dark" }).click()
    await expect(page.locator("main")).toHaveCSS("background-color", "rgb(32, 36, 34)")
    await panel.getByLabel("Increase font size").click()
    await panel.getByLabel("Line spacing").selectOption("Relaxed")
    await panel.getByLabel("Typeface").selectOption("Sans serif")
    await panel.getByLabel("Margins").selectOption("Wide")
    const body = page.frames()[1].locator("body")
    await expect(body).toHaveCSS("font-size", "21px")
    await expect(body).toHaveCSS("line-height", "40.95px")
    await expect(body).toHaveCSS("color", "rgb(227, 225, 216)")
    await expect(page.frames()[1].locator("html")).toHaveCSS("background-color", "rgb(32, 36, 34)")
    await expect(body).toHaveCSS("font-family", "system-ui, sans-serif")
    await expect(page.getByTestId("page")).toHaveCSS("width", "620px")
    await expect.poll(() => words(page)).toContain(anchor)
    await panel.getByRole("button", { name: "Restore defaults" }).click()
    await expect(page.frames()[1].locator("body")).toHaveCSS("font-size", "20px")
    await page.keyboard.press("Escape")
    await expect(panel).toBeHidden()
    expect(errors).toEqual([])
  })
}

test("focus mode hides controls without changing the page and supports keyboard and mouse", async ({ page }) => {
  const { status } = await openSample(page, "foliate-js", "The Quiet Coast")
  const pageBox = await page.getByTestId("page").boundingBox()
  await page.getByRole("button", { name: "Focus mode" }).click()
  await expect(page.locator("header")).toBeHidden()
  await expect(page.locator("footer")).toBeHidden()
  expect(await page.getByTestId("page").boundingBox()).toEqual(pageBox)
  await page.keyboard.press("ArrowRight")
  await expect(status).toContainText("Page 2 ")
  await page.keyboard.press("Escape")
  await expect(page.locator("header")).toBeVisible()
  await page.keyboard.press("f")
  await expect(page.locator("footer")).toBeHidden()
  await page.mouse.click(540, 390)
  await expect(page.locator("footer")).toBeVisible()
})

test("saves simultaneous settings changes and restores the sample position", async ({ page }) => {
  const { status } = await openSample(page, "foliate-js", "The Quiet Coast")
  await page.getByRole("button", { name: "Reading settings" }).click()
  await page.getByRole("dialog").evaluate(panel => {
    panel.querySelector<HTMLButtonElement>('[aria-label="Sepia"]')!.click()
    panel.querySelector<HTMLButtonElement>('[aria-label="Increase font size"]')!.click()
  })
  await page.getByLabel("Close settings").click()
  await page.keyboard.press("ArrowRight")
  await expect(status).toContainText("Page 2 ")
  await page.reload()
  await expect(page.locator("main")).toHaveAttribute("data-theme", "Sepia")
  await expect(status).toContainText("Page 2 ")
  await expect(page.frames()[1].locator("body")).toHaveCSS("font-size", "21px")
  await page.getByRole("button", { name: "Reading settings" }).click()
  await page.getByRole("button", { name: "Restore defaults" }).click()
  await page.reload()
  await expect(page.locator("main")).toHaveAttribute("data-theme", "Light")
  await expect(status).toBeVisible()
  await expect(page.frames()[1].locator("body")).toHaveCSS("font-size", "20px")
})
