import type { Contents, Location } from "epubjs"
import { getContents, type BookInfo, type TocItem } from "./contents"
import { BookError, checkBook, checkFile, prepareChapter } from "./localBook"
import type { Position } from "./position"
import css from "./page.css?raw"
import localCss from "./local.css?raw"

export type Engine = "foliate-js" | "epub.js"
export interface Reader {
  info: BookInfo
  turn(direction: -1 | 1): Promise<void>
  goTo(target: number | string): Promise<void>
  destroy(): void
}

interface Options {
  container: HTMLElement
  file: File
  relocate: (position: Position) => void
  onKey: (event: KeyboardEvent) => void
  signal: AbortSignal
}

interface Relocation {
  section: { current: number }
  tocItem?: TocItem
  cfi: string
}

export async function openFoliate(
  { container, file, relocate, onKey, signal }: Options,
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
    renderer.setStyles(local ? localCss : css)
    view.addEventListener("load", event => {
      const { doc } = (event as CustomEvent<{ doc: Document }>).detail
      doc.addEventListener("keydown", onKey)
    })
    view.addEventListener("relocate", event => {
      const { section, cfi, tocItem } = (event as CustomEvent<Relocation>).detail
      // Foliate reserves a blank column at each end for chapter transitions.
      const total = renderer.pages - 2
      if (renderer.page >= 1 && renderer.page <= total) {
        relocate({ chapter: section.current, page: renderer.page, total, cfi, href: tocItem?.href ?? undefined })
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
    await jump(info.first)
    // Foliate ignores input while a turn is in progress, even after relocation.
    let pending = Promise.resolve()
    function navigate(action: () => Promise<void>) {
      const next = pending.then(() => view.isConnected ? action() : undefined)
      pending = next.catch(() => {})
      return next
    }
    return {
      info,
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
  { container, file, relocate, onKey }: Options,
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
    rendition.hooks.content.register((contents: Contents) => contents.addStylesheetCss(css, "reader"))
    rendition.on("keydown", onKey)
    rendition.on("relocated", ({ start }: Location) => {
      relocate({ chapter: start.index, ...start.displayed, cfi: start.cfi })
    })
    await rendition.display(0)
    return {
      info: {
        title: sample.title, first: 0, last: sample.chapters.length - 1,
        chapters: sample.chapters.map((title, section) => ({ title, section, target: section, depth: 0 })),
      },
      turn: dir => dir === 1 ? rendition.next() : rendition.prev(),
      goTo: rendition.display.bind(rendition) as Reader["goTo"],
      destroy: () => book.destroy(),
    }
  } catch (error) {
    book.destroy()
    throw error
  }
}
