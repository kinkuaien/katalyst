import { openDB } from 'idb'
import { defaults } from './domain/session'
import { backup, migrate } from './domain/backup'
import { program } from './domain/catalog'
import type { Memory } from './domain/types'

type Task = 'load' | 'save' | 'export' | 'appearance' | 'mapFullscreen'
declare global {
  interface Window {
    KatalystAndroid?: {
      exportJSON(raw: string): void
      nightMode?(): boolean
      setNightMode?(night: boolean): void
      setMapFullscreen?(full: boolean): void
    }
    webkit?: {
      messageHandlers?: {
        katalyst?: {
          postMessage: (v: { task: Task; payload: string; expected?: number }) => Promise<string>
        }
      }
    }
  }
}
const bridge = window.webkit?.messageHandlers?.katalyst
const android = window.KatalystAndroid
export const native = !!bridge || !!android
export const origin = native
  ? android
    ? 'Android 本地应用'
    : /iPhone/.test(navigator.userAgent)
      ? 'iPhone 本地应用'
      : 'iPad 本地应用'
  : window.location.protocol === 'file:'
    ? '本地单文件'
    : location.origin
const database = () =>
  openDB('katalyst', 1, {
    upgrade(db) {
      db.createObjectStore('study')
    },
  })
let previous: number | undefined
let writing = Promise.resolve()
export async function load() {
  let raw
  if (bridge) raw = JSON.parse((await bridge.postMessage({ task: 'load', payload: '' })) || 'null')
  else {
    const db = await database()
    try {
      raw = await db.get('study', 'state')
    } finally {
      db.close()
    }
  }
  previous = raw?.updated
  return raw ? migrate(raw) : defaults()
}
export function persist(value: Memory) {
  const job = writing.then(async () => {
    if (bridge) {
      await bridge.postMessage({ task: 'save', payload: JSON.stringify(value), expected: previous ?? 0 })
    } else {
      const db = await database()
      try {
        const tx = db.transaction('study', 'readwrite')
        const current = await tx.store.get('state')
        if (current?.updated !== previous) {
          await tx.done
          throw new Error('另一窗口已有新进度。请先导出本页，再重新打开。')
        }
        await tx.store.put(value, 'state')
        await tx.done
      } finally {
        db.close()
      }
    }
    previous = value.updated
  })
  writing = job.catch(() => {})
  return job
}
export async function exportBackup(m: Memory) {
  const raw = backup(m)
  if (android) return android.exportJSON(raw)
  if (bridge) {
    await bridge.postMessage({ task: 'export', payload: raw })
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  link.download = program + '.json'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
export type Ready = 'installed' | 'network' | 'local' | 'checking' | 'update' | 'native' | 'failed'
export async function offline(update: (r: Ready) => void) {
  if (native) return update('native')
  if (location.protocol === 'file:') return update('local')
  if (!window.isSecureContext || !('serviceWorker' in navigator) || import.meta.env.DEV)
    return update('network')
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    let timeout = window.setTimeout(() => update('failed'), 15000)
    function poll() {
      const worker = reg.active
      if (!worker) return
      const ch = new MessageChannel()
      ch.port1.onmessage = ({ data }) => {
        clearTimeout(timeout)
        update(data.ready ? (data.version === program ? 'installed' : 'update') : 'failed')
        ch.port1.close()
      }
      worker.postMessage('check', [ch.port2])
    }
    await navigator.serviceWorker.ready
    poll()
    navigator.serviceWorker.addEventListener('controllerchange', poll)
    window.addEventListener('pageshow', poll)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) poll()
    })
  } catch {
    update('failed')
  }
}
