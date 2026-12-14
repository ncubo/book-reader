declare module "foliate-js/view.js" {
  export interface Book {
    metadata: { title?: string | Record<string, string> }
    resources: {
      manifest: { href: string; mediaType: string }[]
      spine: { idref: string | null }[]
    }
    sections: { id: string; size: number; linear?: string }[]
    toc?: import("./contents").TocItem[]
    rendition: { layout?: string }
    transformTarget: EventTarget
    loadText(path: string): Promise<string | null>
    destroy(): void
  }

  export function makeBook(file: File): Promise<Book>
  export class View extends HTMLElement {
    lastLocation: {
      section: { current: number }
      tocItem?: import("./contents").TocItem
      cfi: string
    }
    renderer: HTMLElement & {
      page: number
      pages: number
      setStyles(css: string): void
    }
    open(book: Book): Promise<void>
    goTo(target: string | number): Promise<{ index: number } | undefined>
    next(): Promise<void>
    prev(): Promise<void>
    close(): void
  }
}
