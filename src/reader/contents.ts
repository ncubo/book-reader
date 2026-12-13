export interface TocItem {
  href?: string | null
  label?: string
  subitems?: TocItem[] | null
}

interface Section {
  id: string
  linear?: string
  size: number
}

export interface Chapter {
  title: string
  section: number
  target: number | string
  depth: number
}

export interface BookInfo {
  title: string
  chapters: Chapter[]
  first: number
  last: number
}

// A spine entry can contain several chapters, or none at all (e.g. a cover).
export function getContents(sections: Section[], toc?: TocItem[]): Chapter[] {
  const indices = new Map(sections.map(({ id }, index) => [id, index]))
  const grouped = new Map<number, Chapter[]>()

  function visit(items: TocItem[], depth: number) {
    for (const { href, label, subitems } of items) {
      if (href) {
        const section = indices.get(href.split("#")[0])
        if (section !== undefined) {
          const entries = grouped.get(section) ?? []
          entries.push({ section, title: label?.trim() || `Section ${section + 1}`, target: href, depth })
          grouped.set(section, entries)
        }
      }
      if (subitems) visit(subitems, depth + 1)
    }
  }
  visit(toc ?? [], 0)

  return sections.flatMap(({ linear }, section) =>
    grouped.get(section) ?? (linear === "no" ? [] : [
      { section, title: `Section ${section + 1}`, target: section, depth: 0 },
    ]))
}

export function currentChapter(items: Chapter[], section: number, href?: string) {
  const exact = items.findIndex(item => item.section === section && item.target === href)
  return exact >= 0 ? exact : items.findIndex(item => item.section === section)
}
