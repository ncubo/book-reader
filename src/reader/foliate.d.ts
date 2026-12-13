declare module "foliate-js/view.js" {
  export class View extends HTMLElement {
    book: { destroy(): void }
    renderer: HTMLElement & {
      page: number
      pages: number
      setStyles(css: string): void
    }
    open(file: File): Promise<void>
    goTo(target: string | number): Promise<void>
    next(): Promise<void>
    prev(): Promise<void>
    close(): void
  }
}
