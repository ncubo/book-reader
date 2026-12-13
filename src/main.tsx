import { useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { ChevronDown, ChevronLeft, ChevronRight, Layers, List } from "lucide-react"
import { openEpubJS, openFoliate, type Engine, type Reader } from "./reader/engine"
import { pageControls, type Position } from "./reader/position"
import { samples } from "./reader/samples"
import bookIcon from "./book.svg"
import styles from "./Reader.module.css"

function App() {
  const host = useRef<HTMLDivElement>(null)
  const reader = useRef<Reader | null>(null)
  const [book, setBook] = useState(samples[0])
  const [engine, setEngine] = useState<Engine>("foliate-js")
  const [position, setPosition] = useState<Position>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const container = document.createElement("div")
    host.current!.append(container)
    const controller = new AbortController()
    const { signal } = controller
    setPosition(undefined)
    setError(false)

    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          (event.target as Element)?.tagName === "SELECT") return
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
      event.preventDefault()
      void reader.current?.turn(event.key === "ArrowRight" ? 1 : -1)
    }
    window.addEventListener("keydown", onKey, { signal })

    async function load() {
      const response = await fetch(book.url, { signal })
      if (!response.ok) throw new Error("Missing EPUB fixture")
      const file = new File([await response.blob()], book.title + ".epub", { type: "application/epub+zip" })
      const open = engine === "foliate-js" ? openFoliate : openEpubJS
      const session = await open({
        container, file, onKey, target: 0,
        relocate: next => { if (!signal.aborted) setPosition(next) },
      })
      if (signal.aborted) session.destroy()
      else reader.current = session
    }
    load().catch(reason => {
      if (!signal.aborted) {
        console.error(reason)
        setError(true)
      }
    })
    return () => {
      controller.abort()
      reader.current?.destroy()
      reader.current = null
      container.remove()
    }
  }, [book, engine, attempt])

  const chapter = position?.chapter ?? 0
  const { canGoBack, canGoForward } = pageControls(position, book.chapters.length)

  return <main className={styles.reader}>
    <header className={styles.bar}>
      <label className={styles.book}>
        <img src={bookIcon} alt="" width="34" />
        <select aria-label="Sample book" value={book.title} onChange={e => {
          setBook(samples[e.target.selectedIndex])
          e.target.blur()
        }}>
          {samples.map(sample => <option key={sample.title}>{sample.title}</option>)}
        </select>
        <ChevronDown size={16} />
      </label>
      <label className={styles.engine}>
        <Layers size={16} />
        <select aria-label="Reading engine" value={engine} onChange={e => {
          setEngine(e.target.value as Engine)
          e.target.blur()
        }}>
          <option>foliate-js</option>
          <option>epub.js</option>
        </select>
        <ChevronDown size={14} />
      </label>
    </header>

    <section className={styles.spread} aria-label="Reading area">
      <button aria-label="Previous page" disabled={!canGoBack} onClick={() => reader.current?.turn(-1)}>
        <ChevronLeft />
      </button>
      <div data-testid="page" ref={host} className={styles.host} />
      {error && <div role="alert">Could not load this book. <button onClick={() => setAttempt(attempt + 1)}>Retry</button></div>}
      <button aria-label="Next page" disabled={!canGoForward} onClick={() => reader.current?.turn(1)}>
        <ChevronRight />
      </button>
    </section>

    <footer className={styles.bar}>
      <label>
        <List size={18} />
        <select aria-label="Chapter" value={chapter} onChange={e => {
          void reader.current?.goTo(Number(e.target.value))
          e.target.blur()
        }}>
          {book.chapters.map((title, i) => <option key={title} value={i}>{title}</option>)}
        </select>
        <ChevronDown size={14} />
      </label>
      {position && <div className={styles.progress}>
        <progress aria-label="Chapter progress" value={position.page} max={position.total} />
        <span aria-live="polite">Page {position.page} of {position.total}</span>
      </div>}
    </footer>
  </main>
}

createRoot(document.getElementById("root")!).render(<App />)
