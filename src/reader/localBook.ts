import DOMPurify from "dompurify"
import type { Book } from "foliate-js/view.js"

export class BookError extends Error {}

export async function checkFile(file: File) {
  if (!file.name.toLowerCase().endsWith(".epub")) {
    throw new BookError("Choose a file with the .epub extension.")
  }
  const signature = await file.slice(0, 4).text()
  if (signature !== "PK\x03\x04") {
    throw new BookError("This file is empty, damaged, or not an EPUB.")
  }
}

export async function checkBook(book: Book) {
  if (book.rendition.layout === "pre-paginated") {
    throw new BookError("Fixed-layout EPUBs are not supported yet. Choose a reflowable EPUB.")
  }
  // Foliate skips unresolved items in sections but uses the original spine for links and CFIs.
  const { spine } = book.resources
  if (spine.length !== book.sections.length || spine.some(item => !item.idref)) {
    throw new BookError("This EPUB refers to a missing section in its reading order.")
  }
  const types = new Map(book.resources.manifest.map(item => [item.href, item.mediaType]))
  if (book.sections.some(s => !["application/xhtml+xml", "text/html"].includes(types.get(s.id) ?? ""))) {
    throw new BookError("This EPUB contains sections that are not reflowable text.")
  }
  const encryption = await book.loadText("META-INF/encryption.xml")
  if (encryption) {
    const xml = new DOMParser().parseFromString(encryption, "application/xml")
    const methods = xml.getElementsByTagNameNS("*", "EncryptionMethod")
    const fontMethods = ["http://www.idpf.org/2008/embedding", "http://ns.adobe.com/pdf/enc#RC"]
    if (Array.from(methods).some(m => !fontMethods.includes(m.getAttribute("Algorithm") ?? ""))) {
      throw new BookError("Encrypted content is not supported. Choose a DRM-free EPUB.")
    }
  }
  if (!book.sections.some(s => s.linear !== "no") ||
      book.sections.some(s => s.linear !== "no" && !s.size)) {
    throw new BookError("This EPUB has empty or missing reading sections.")
  }
}

// Foliate has already replaced packaged resources with blob URLs at this point.
// Restrict the embedded document before it is attached to the reader window.
export function prepareChapter(event: Event) {
  const { detail } = event as CustomEvent<{ type: string; data: string | Promise<string> }>
  if (detail.type !== "application/xhtml+xml" && detail.type !== "text/html") return
  // Foliate awaits the replacement, including failures during sanitization.
  detail.data = Promise.resolve(detail.data).then(cleanDocument)
  detail.type = "text/html"
}

function cleanDocument(source: string) {
  const root = DOMPurify.sanitize(source, {
    WHOLE_DOCUMENT: true,
    RETURN_DOM: true,
    ADD_TAGS: ["link"],
    FORBID_TAGS: ["form", "input", "button", "textarea", "select"],
    FORBID_ATTR: ["srcset", "ping", "target"],
    ALLOWED_URI_REGEXP: /^(?:blob:|[^:/?#]*(?:[/?#]|$))/i,
  })
  for (const link of root.querySelectorAll("link")) {
    if (link.rel !== "stylesheet" || !link.href.startsWith("blob:")) link.remove()
  }
  const policy = document.createElement("meta")
  policy.httpEquiv = "Content-Security-Policy"
  policy.content = "default-src 'none'; style-src blob: 'unsafe-inline'; img-src blob: data:; font-src blob: data:; base-uri 'none'; form-action 'none'"
  root.querySelector("head")!.prepend(policy)
  return "<!doctype html>" + root.outerHTML
}
