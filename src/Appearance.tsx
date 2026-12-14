import { useRef, type Dispatch, type SetStateAction } from "react"
import { Check, Minus, Plus, RotateCcw, X } from "lucide-react"
import { defaults, lineSpacing, margins, themes, typefaces, type Preferences } from "./reader/preferences"
import styles from "./Appearance.module.css"

interface Props {
  value: Preferences
  onChange: Dispatch<SetStateAction<Preferences>>
}

function keys<T extends object>(record: T) {
  return Object.keys(record) as (keyof T & string)[]
}

export function Appearance({ value, onChange }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const update = (patch: Partial<Preferences>) => onChange(current => ({ ...current, ...patch }))
  return <>
    <button className={styles.trigger} aria-label="Reading settings" title="Reading settings"
      popoverTarget="appearance">Aa</button>
    <div id="appearance" ref={panel} className={styles.panel} popover="auto"
      role="dialog" aria-label="Reading settings">
      <div className={styles.heading}>
        <strong>Reading settings</strong>
        <button aria-label="Close settings" onClick={() => panel.current?.hidePopover()}><X size={18} /></button>
      </div>
      <div className={styles.themes} role="group" aria-label="Theme">
        {keys(themes).map(theme =>
          <button key={theme} aria-pressed={value.theme === theme} aria-label={theme}
            style={{ background: themes[theme].paper, color: themes[theme].ink }}
            onClick={() => update({ theme })}>
            <span>Aa</span>{theme}
            {value.theme === theme && <Check size={14} />}
          </button>
        )}
      </div>
      <label className={styles.row}>Typeface
        <select value={value.font} onChange={event => update({ font: event.target.value as Preferences["font"] })}>
          {keys(typefaces).map(font => <option key={font}>{font}</option>)}
        </select>
      </label>
      <div className={styles.row}>Font size
        <div className={styles.stepper}>
          <button aria-label="Decrease font size" disabled={value.size <= 14}
            onClick={() => update({ size: value.size - 1 })}><Minus size={16} /></button>
          <output>{value.size} px</output>
          <button aria-label="Increase font size" disabled={value.size >= 32}
            onClick={() => update({ size: value.size + 1 })}><Plus size={16} /></button>
        </div>
      </div>
      <label className={styles.row}>Line spacing
        <select value={value.spacing} onChange={event => update({ spacing: event.target.value as Preferences["spacing"] })}>
          {keys(lineSpacing).map(spacing => <option key={spacing}>{spacing}</option>)}
        </select>
      </label>
      <label className={styles.row}>Margins
        <select value={value.margins} onChange={event => update({ margins: event.target.value as Preferences["margins"] })}>
          {keys(margins).map(margin => <option key={margin}>{margin}</option>)}
        </select>
      </label>
      <button className={styles.reset} onClick={() => onChange(defaults)}>
        <RotateCcw size={14} /> Restore defaults
      </button>
    </div>
  </>
}
