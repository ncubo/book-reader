import type { CSSProperties } from "react"
import { createRoot } from "react-dom/client"
import { ChevronDown, ChevronLeft, ChevronRight, FolderOpen, Layers, List, Scan, X } from "lucide-react"
import { Appearance } from "./Appearance"
import { themes, margins } from "./reader/preferences"
import { currentChapter } from "./reader/contents"
import type { Engine } from "./reader/engine"
import { pageControls } from "./reader/position"
import { samples } from "./reader/samples"
import { initializeStorage } from "./reader/storage"
import { useReader } from "./reader/useReader"
import bookIcon from "./book.svg"
import styles from "./Reader.module.css"

// Resolve the saved layout before mounting the first paginated book.
const initial = await initializeStorage()

function App() {
  const {
    host, picker, session, position, error, loading, open, navigate, dismiss,
    preferences, setPreferences, focused, setFocused,
  } = useReader(initial)
  const sample = session && "sample" in session.source ? session.source : undefined
  const info = session?.reader.info
  const chapters = info?.chapters ?? []
  const chapter = currentChapter(chapters, position?.chapter ?? 0, position?.href)
  const { canGoBack, canGoForward } = pageControls(position, (info?.last ?? 0) + 1, info?.first)
  const engine = sample?.engine ?? "foliate-js"

  const { paper, ink, accent, detail } = themes[preferences.theme]
  const palette = {
    "--paper": paper, "--ink": ink, "--accent": accent, "--detail": detail,
    "--measure": margins[preferences.margins],
  } as CSSProperties

  return <main className={styles.reader} style={palette} data-theme={preferences.theme} data-focus={focused}>
    <header className={styles.bar}>
      <label className={styles.book}>
        <img src={bookIcon} alt="" width="34" />
        <select aria-label="Book" title={info?.title} value={sample?.sample.title ?? ""} onChange={e => {
          const selection = samples.find(item => item.title === e.target.value)
          if (selection && selection !== sample?.sample) void open({ sample: selection, engine })
          e.target.blur()
        }}>
          {!sample && <option value="">{info?.title ?? "Book Reader"}</option>}
          <optgroup label="Sample books">
            {samples.map(item => <option key={item.title}>{item.title}</option>)}
          </optgroup>
        </select>
        <ChevronDown size={16} />
      </label>
      {sample && <label className={styles.engine}>
        <Layers size={16} />
        <select aria-label="Reading engine" value={engine} onChange={e => {
          if (e.target.value !== engine) void open({ sample: sample.sample, engine: e.target.value as Engine })
          e.target.blur()
        }}>
          <option>foliate-js</option>
          <option>epub.js</option>
        </select>
        <ChevronDown size={14} />
      </label>}
      <Appearance value={preferences} onChange={setPreferences} />
      <button className={styles.focus} aria-label="Focus mode" aria-keyshortcuts="F"
        title="Focus mode (F) · Click the page or press Esc to return" onClick={() => setFocused(true)}>
        <Scan size={19} />
      </button>
      <input ref={picker} type="file" accept=".epub,application/epub+zip" hidden onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ""
        if (file) void open({ file })
      }} />
      <button className={styles.open} onClick={() => picker.current?.click()}>
        <FolderOpen size={16} /> Open EPUB
      </button>
    </header>

    {focused && <button className={styles.reveal} aria-label="Show controls"
      onClick={() => setFocused(false)}>Show controls · Esc</button>}
    <section className={styles.spread} aria-label="Reading area">
      <button aria-label="Previous page" disabled={!canGoBack} onClick={() => navigate(reader => reader.turn(-1))}>
        <ChevronLeft />
      </button>
      <div data-testid="page" aria-busy={loading} ref={host} className={styles.host} />
      <button aria-label="Next page" disabled={!canGoForward} onClick={() => navigate(reader => reader.turn(1))}>
        <ChevronRight />
      </button>
      {loading && <div className={styles.notice} role="status">Opening book…</div>}
      {error && <div className={styles.notice} role="alert">
        {error}
        <button onClick={dismiss} aria-label="Dismiss error"><X size={18} /></button>
      </div>}
    </section>

    <footer className={styles.bar}>
      <label>
        <List size={18} />
        <select aria-label="Chapter" title={chapters[chapter]?.title} value={chapter} onChange={e => {
          const target = chapters[Number(e.target.value)].target
          navigate(reader => reader.goTo(target))
          e.target.blur()
        }}>
          {chapter < 0 && <option value={-1} disabled>Contents</option>}
          {chapters.map((item, i) => <option key={i} value={i}>
            {"\u2003".repeat(item.depth)}{item.title}
          </option>)}
        </select>
        <ChevronDown size={14} />
      </label>
      {position && <div className={styles.progress}>
        <progress aria-label="Section progress" value={position.page} max={position.total} />
        <span aria-live="polite">Page {position.page} of {position.total}</span>
      </div>}
    </footer>
  </main>
}

createRoot(document.getElementById("root")!).render(<App />)
