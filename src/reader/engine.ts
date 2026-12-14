import type { Contents, Location } from "epubjs"
import { getContents, type BookInfo } from "./contents"
import { BookError, checkBook, checkFile, prepareChapter } from "./localBook"
import { pageStyles, type Preferences } from "./preferences"
import type { Position } from "./position"
import css from "./page.css?raw"
import localCss from "./local.css?raw"

export type Engine = "foliate-js" | "epub.js"
export interface Reader {
  info: BookInfo
  applyPreferences(value: Preferences): void
  turn(direction: -1 | 1): Promise<void>
  goTo(target: number | string): Promise<void>
  destroy(): void
}

interface Options {
  container: HTMLElement
  file: File
  saved: string | null
  relocate: (position: Position, moved: boolean) => void
  onKey: (event: KeyboardEvent) => void
  signal: AbortSignal
  preferences: Preferences
  onPageClick: (event: MouseEvent) => void
}

export async function openFoliate(
  { container, file, saved, relocate, onKey, signal, preferences, onPageClick }: Options,
  local: boolean,
): Promise<Reader> {
  await checkFile(file)
  const { View, makeBook } = await import("foliate-js/view.js")
  const book = await makeBook(file)
  const view = new View()
  const destroy = () => {
    view.close()
    book.destroy()
    view.remove()
  }
  try {
    await checkBook(book)
    signal.throwIfAborted()
    container.append(view)
    if (local) book.transformTarget.addEventListener("data", prepareChapter)
    view.addEventListener("external-link", event => event.preventDefault())
    await view.open(book)
    const { renderer } = view
    renderer.setAttribute("max-column-count", "1")
    renderer.setAttribute("margin", "0px")
    renderer.setAttribute("gap", "8%")
    renderer.setAttribute("max-inline-size", "860px")
    let applied: Preferences | undefined
    function applyPreferences(value: Preferences) {
      if (value === applied) return
      applied = value
      // Foliate reflows around the visible range on style and width changes.
      renderer.setStyles(pageStyles(value) + (local ? localCss : css))
    }
    applyPreferences(preferences)
    view.addEventListener("load", event => {
      const { doc } = (event as CustomEvent<{ doc: Document }>).detail
      doc.addEventListener("keydown", onKey)
      doc.addEventListener("click", onPageClick)
    })
    // The view has updated lastLocation by the time this renderer listener runs.
    // An "anchor" relocation is pagination settling around the same text.
    renderer.addEventListener("relocate", event => {
      const { reason } = (event as CustomEvent<{ reason: string }>).detail
      const { section, cfi, tocItem } = view.lastLocation
      // Foliate reserves a blank column at each end for chapter transitions.
      const columns = renderer.pages - 2
      // A section with no visible content still needs a page for navigation and resume.
      const { page, total } = columns === 0
        ? { page: 1, total: 1 }
        : { page: renderer.page, total: columns }
      if (page >= 1 && page <= total) {
        relocate({
          chapter: section.current, page, total, cfi, href: tocItem?.href ?? undefined,
        }, reason !== "anchor")
      }
    })
    const title = book.metadata.title
    const info = {
      title: (typeof title === "string" ? title : Object.values(title ?? {})[0])?.trim()
        || file.name.replace(/\.epub$/i, ""),
      chapters: getContents(book.sections, book.toc),
      first: book.sections.findIndex(s => s.linear !== "no"),
      last: book.sections.map(s => s.linear !== "no").lastIndexOf(true),
    }
    async function jump(target: number | string) {
      const result = await view.goTo(target)
      if (!result || result.index < 0) throw new BookError("This section could not be loaded.")
    }
    if (saved?.startsWith("epubcfi(")) {
      // A stale bookmark must never prevent the book from opening.
      await jump(saved).catch(() => jump(info.first))
    } else {
      await jump(info.first)
    }
    // Foliate ignores input while a turn is in progress, even after relocation.
    let pending = Promise.resolve()
    function navigate(action: () => Promise<void>) {
      const next = pending.then(() => view.isConnected ? action() : undefined)
      pending = next.catch(() => {})
      return next
    }
    return {
      info,
      applyPreferences,
      turn: dir => navigate(() => dir === 1 ? view.next() : view.prev()),
      goTo: to => navigate(() => jump(to)),
      destroy,
    }
  } catch (error) {
    destroy()
    throw error
  }
}

// The second engine is retained only for the original comparison fixtures.
export async function openEpubJS(
  { container, file, saved, relocate, onKey, preferences, onPageClick }: Options,
  sample: { title: string; chapters: string[] },
): Promise<Reader> {
  const { default: epub } = await import("epubjs")
  const book = epub(await file.arrayBuffer())
  try {
    await book.ready
    const rendition = book.renderTo(container, {
      width: "100%", height: "100%", spread: "none", flow: "paginated",
      allowScriptedContent: false,
    })
    const style = (contents: Contents) => contents.addStylesheetCss(pageStyles(preferences) + css, "reader")
    rendition.hooks.content.register(style)
    rendition.on("click", onPageClick)
    rendition.on("keydown", onKey)
    const display = rendition.display.bind(rendition) as Reader["goTo"]
    let navigating = false
    rendition.on("relocated", ({ start }: Location) => {
      relocate({ chapter: start.index, ...start.displayed, cfi: start.cfi }, navigating)
      navigating = false
    })
    if (saved?.startsWith("epubcfi(")) {
      await rendition.display(saved).catch(() => rendition.display(0))
    } else {
      await rendition.display(0)
    }
    return {
      info: {
        title: sample.title, first: 0, last: sample.chapters.length - 1,
        chapters: sample.chapters.map((title, section) => ({ title, section, target: section, depth: 0 })),
      },
      applyPreferences(value) {
        if (value === preferences) return
        preferences = value
        const anchor = rendition.location?.start.cfi
        // epub.js exposes an array here despite its singular type declaration.
        const items = rendition.getContents()
        if (Array.isArray(items)) items.forEach(style)
        if (anchor) void rendition.display(anchor)
      },
      turn(dir) {
        navigating = true
        return dir === 1 ? rendition.next() : rendition.prev()
      },
      goTo(target) {
        navigating = true
        return display(target)
      },
      destroy: () => book.destroy(),
    }
  } catch (error) {
    book.destroy()
    throw error
  }
}
