import type { Contents, Location } from "epubjs"
import type { Position } from "./position"
import css from "./page.css?raw"

export type Engine = "foliate-js" | "epub.js"
export interface Reader {
  turn(direction: -1 | 1): Promise<void>
  goTo(target: number | string): Promise<void>
  destroy(): void
}

interface Options {
  container: HTMLElement
  file: File
  target: number | string
  relocate: (position: Position) => void
  onKey: (event: KeyboardEvent) => void
}

export async function openFoliate({ container, file, target, relocate, onKey }: Options): Promise<Reader> {
  const { View } = await import("foliate-js/view.js")
  const view = new View()
  container.append(view)
  const destroy = () => {
    view.close()
    view.book?.destroy()
    view.remove()
  }
  try {
    await view.open(file)
    const { renderer } = view
    renderer.setAttribute("max-column-count", "1")
    renderer.setAttribute("margin", "0px")
    renderer.setAttribute("gap", "8%")
    renderer.setStyles(css)
    view.addEventListener("load", event => {
      const { doc } = (event as CustomEvent<{ doc: Document }>).detail
      doc.addEventListener("keydown", onKey)
    })
    view.addEventListener("relocate", event => {
      const { section, cfi } = (event as CustomEvent<{ section: { current: number }; cfi: string }>).detail
      // Foliate reserves a blank column at each end for chapter transitions.
      const total = renderer.pages - 2
      if (renderer.page >= 1 && renderer.page <= total) {
        relocate({ chapter: section.current, page: renderer.page, total, cfi })
      }
    })
    await view.goTo(target)
    // Foliate ignores input while a turn is in progress, even after relocation.
    let pending = Promise.resolve()
    function navigate(action: () => Promise<void>) {
      pending = pending.then(() => view.isConnected ? action() : undefined)
      return pending
    }
    return {
      turn: dir => navigate(() => dir === 1 ? view.next() : view.prev()),
      goTo: to => navigate(() => view.goTo(to)),
      destroy,
    }
  } catch (error) {
    destroy()
    throw error
  }
}

export async function openEpubJS({ container, file, target, relocate, onKey }: Options): Promise<Reader> {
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
    // epub.js declares separate overloads for chapter indices and CFIs.
    const goTo = rendition.display.bind(rendition) as Reader["goTo"]
    await goTo(target)
    return {
      turn: dir => dir === 1 ? rendition.next() : rendition.prev(),
      goTo,
      destroy: () => book.destroy(),
    }
  } catch (error) {
    book.destroy()
    throw error
  }
}
