import { useEffect, useRef, useState } from 'react'
import {
  Expand,
  Shrink,
  PanelRightClose,
  PanelRightOpen,
  PanelBottomClose,
  PanelBottomOpen,
} from 'lucide-react'
import { useApp } from '../ui/context'

// The topmost temporary surface handles Escape or the Android back gesture.
// Leave keyboard input, IME composition and modal dialogs to their own handlers.
export function useMapDismiss(enabled: boolean, dismiss: () => void, belowLayers = false) {
  const { modal } = useApp()
  useEffect(() => {
    if (!enabled || modal) return
    const back = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key !== 'Escape' || e.isComposing || e.repeat) return
        if (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))
          return
      }
      if (e.defaultPrevented || document.querySelector('[data-full-map]')) return
      if (belowLayers && document.querySelector('.layer-toggle[aria-expanded="true"]')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      dismiss()
    }
    window.addEventListener('keydown', back, true)
    window.addEventListener('katalyst-back', back, true)
    return () => {
      window.removeEventListener('keydown', back, true)
      window.removeEventListener('katalyst-back', back, true)
    }
  }, [enabled, modal, dismiss, belowLayers])
}

// On portrait screens the same inspector sits below the map.
export function DetailsToggle({ id, hidden, toggle }: { id: string; hidden: boolean; toggle: () => void }) {
  const label = hidden ? '展开反应详情' : '收起反应详情'
  const Side = hidden ? PanelRightOpen : PanelRightClose
  const Bottom = hidden ? PanelBottomOpen : PanelBottomClose
  return (
    <button
      className="details-toggle"
      title={label}
      aria-label={label}
      aria-controls={id}
      aria-expanded={!hidden}
      onClick={toggle}
    >
      <Side size={17} className="side-icon" />
      <Bottom size={17} className="bottom-icon" />
    </button>
  )
}

// This is a temporary layout preference. Keep the diagram, its camera,
// the lesson and any partially filled practice in the same component tree.
export function MapFocus() {
  const [on, set] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const label = on ? '退出专注' : '专注读图'
  useMapDismiss(
    on,
    () => {
      set(false)
      button.current?.focus({ preventScroll: true })
    },
    true,
  )
  return (
    <button
      className="map-focus"
      ref={button}
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={() => set(!on)}
    >
      {on ? <Shrink size={17} /> : <Expand size={17} />}
      <span>{on ? '退出专注' : '专注'}</span>
    </button>
  )
}
