export type Position = { chapter: number; page: number; total: number; cfi: string; href?: string }

export function pageControls(position: Position | undefined, chapters: number, first = 0) {
  if (!position) return { canGoBack: false, canGoForward: false }
  const { chapter, page, total } = position
  return {
    canGoBack: chapter > first || page > 1,
    canGoForward: chapter < chapters - 1 || page < total,
  }
}
