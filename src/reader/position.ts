export type Position = { chapter: number; page: number; total: number; cfi: string }

export function pageControls(position: Position | undefined, chapters: number) {
  if (!position) return { canGoBack: false, canGoForward: false }
  const { chapter, page, total } = position
  return {
    canGoBack: chapter > 0 || page > 1,
    canGoForward: chapter < chapters - 1 || page < total,
  }
}
