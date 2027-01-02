import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Maximize2, Minimize2 } from 'lucide-react'
import { useApp } from '../ui/context'
import { native } from '../storage'

function systemBars(full: boolean) {
  const apple = window.webkit?.messageHandlers?.katalyst
  if (apple) void apple.postMessage({ task: 'mapFullscreen', payload: full ? 'on' : 'off' }).catch(() => {})
  else window.KatalystAndroid?.setMapFullscreen?.(full)
}

// Keep React Flow mounted. The canvas itself can enter the top layer even
// inside the atlas dialog. Embedded readers may only support filling the app.
export function MapFullscreen({ target }: { target: RefObject<HTMLDivElement | null> }) {
  const { modal, session } = useApp()
  const [surface, setSurface] = useState<HTMLDivElement | null>(null)
  const enter = useRef<HTMLButtonElement>(null)
  const exit = useRef<HTMLButtonElement>(null)
  const close = () => setSurface(null)
  useLayoutEffect(() => {
    if (!surface) return
    const ancestors: HTMLElement[] = []
    for (let p = surface.parentElement; p; p = p.parentElement) {
      p.setAttribute('data-map-frame', '')
      ancestors.push(p)
      if (p.matches('dialog,.app')) break
    }
    surface.setAttribute('data-full-map', '')
    systemBars(true)
    const dialog = surface.closest('dialog')
    const back = (e: Event) => {
      if (e instanceof KeyboardEvent && (e.key !== 'Escape' || e.isComposing || e.repeat)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      close()
    }
    const changed = () => {
      if (document.fullscreenElement !== surface) close()
    }
    document.addEventListener('fullscreenchange', changed)
    window.addEventListener('keydown', back, true)
    window.addEventListener('katalyst-back', back, true)
    dialog?.addEventListener('cancel', back, true)
    exit.current?.focus({ preventScroll: true })
    const opener = enter.current
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      window.removeEventListener('keydown', back, true)
      window.removeEventListener('katalyst-back', back, true)
      dialog?.removeEventListener('cancel', back, true)
      surface.removeAttribute('data-full-map')
      systemBars(false)
      for (const p of ancestors) p.removeAttribute('data-map-frame')
      if (document.fullscreenElement === surface) void document.exitFullscreen().catch(() => {})
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [surface])
  // A navigation or a timed hand-in can open another surface independently.
  useLayoutEffect(() => {
    close()
  }, [modal, session?.handed])
  async function expand() {
    const node = target.current
    if (!node) return
    setSurface(node)
    if (!native && document.fullscreenEnabled && !document.fullscreenElement && node.requestFullscreen) {
      try {
        await node.requestFullscreen({ navigationUI: 'hide' })
        if (!node.hasAttribute('data-full-map') && document.fullscreenElement === node)
          await document.exitFullscreen()
      } catch {
        // The window-filling layout is already active.
      }
    }
  }
  return (
    <>
      <button
        type="button"
        ref={enter}
        className="map-fullscreen"
        aria-label="全屏看图"
        title="全屏看图"
        onClick={expand}
      >
        <Maximize2 size={16} aria-hidden="true" />
        <span>全屏</span>
      </button>
      {surface &&
        createPortal(
          <button
            type="button"
            ref={exit}
            className="leave-full-map"
            aria-label="退出全屏"
            title="退出全屏 (Esc)"
            onClick={close}
          >
            <Minimize2 size={19} aria-hidden="true" />
          </button>,
          surface,
        )}
    </>
  )
}
