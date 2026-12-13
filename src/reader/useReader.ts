import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { openEpubJS, openFoliate, type Engine, type Reader } from "./engine"
import { BookError } from "./localBook"
import { loadSample, samples, type Sample } from "./samples"
import { defaults } from "./preferences"
import type { Position } from "./position"

type Source = { sample: Sample; engine: Engine } | { file: File }
type Session = { source: Source; reader: Reader; container: HTMLElement }

function dispose(session: Session | undefined) {
  session?.reader.destroy()
  session?.container.remove()
}

export function useReader() {
  const host = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const active = useRef<Session | undefined>(undefined)
  const pending = useRef<AbortController | undefined>(undefined)
  const [session, setSession] = useState<Session>()
  const [position, setPosition] = useState<Position>()
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [preferences, setPreferences] = useState(defaults)
  const [focused, setFocused] = useState(false)

  useLayoutEffect(() => {
    session?.reader.applyPreferences(preferences)
  }, [session, preferences])

  function onPageClick(event: MouseEvent) {
    document.querySelector<HTMLElement>("#appearance:popover-open")?.hidePopover()
    if (!(event.target as Element)?.closest?.("a") && event.view?.getSelection()?.isCollapsed !== false) {
      setFocused(false)
    }
  }

  function navigate(action: (reader: Reader) => Promise<void>) {
    const session = active.current
    if (!session) return
    action(session.reader).catch(() => {
      if (session === active.current) setError("Could not display this section. Try another chapter.")
    })
  }

  function onKey(event: KeyboardEvent) {
    if (event.altKey || event.shiftKey) return
    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() === "o") {
        event.preventDefault()
        picker.current?.click()
      }
      return
    }
    if (event.key === "Escape") {
      setFocused(false)
      return
    }
    if ((event.target as Element)?.closest?.("select, input, [role=dialog]")) return
    if (event.key.toLowerCase() === "f" && !event.repeat) {
      event.preventDefault()
      document.querySelector<HTMLElement>("#appearance:popover-open")?.hidePopover()
      setFocused(current => !current)
      return
    }
    if (event.key === "Tab") setFocused(false)
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    navigate(reader => reader.turn(event.key === "ArrowRight" ? 1 : -1))
  }

  async function open(source: Source) {
    setFocused(false)
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    const { signal } = controller
    setLoading(true)
    setError("")

    // Lay out the replacement at the real page size before retiring the current book.
    const container = document.createElement("div")
    container.style.visibility = "hidden"
    host.current!.append(container)
    const timeout = window.setTimeout(() => {
      controller.abort()
      setLoading(false)
      setError("Opening this EPUB took too long. Try another file.")
    }, 20000)
    signal.addEventListener("abort", () => {
      clearTimeout(timeout)
      container.remove()
    }, { once: true })

    let initial: Position | undefined
    function relocate(next: Position) {
      if (active.current?.container === container) setPosition(next)
      else initial = next
    }
    try {
      const file = "file" in source ? source.file : await loadSample(source.sample, signal)
      const options = { container, file, onKey, onPageClick, relocate, signal, preferences }
      const reader = "sample" in source && source.engine === "epub.js"
        ? await openEpubJS(options, source.sample)
        : await openFoliate(options, "file" in source)
      if (signal.aborted) {
        reader.destroy()
        return
      }
      dispose(active.current)
      container.style.visibility = ""
      active.current = { source, reader, container }
      setSession(active.current)
      setPosition(initial)
    } catch (reason) {
      container.remove()
      if (!signal.aborted) {
        setError(reason instanceof BookError ? reason.message : "Could not open this EPUB. It may be damaged or unsupported.")
      }
    } finally {
      clearTimeout(timeout)
      if (pending.current === controller) {
        pending.current = undefined
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    window.addEventListener("keydown", onKey)
    void open({ sample: samples[0], engine: "foliate-js" })
    return () => {
      window.removeEventListener("keydown", onKey)
      pending.current?.abort()
      dispose(active.current)
    }
  }, [])

  return {
    host, picker, session, position, error, loading, open, navigate, dismiss: () => setError(""),
    preferences, setPreferences, focused, setFocused,
  }
}
