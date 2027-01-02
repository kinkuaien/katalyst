import { createContext, useContext } from 'react'
import type { Memory, Pathway, Step, Session, Layer } from '../domain/types'
import type { Ready } from '../storage'
export type Modal =
  | 'network'
  | 'mapkey'
  | 'overview'
  | 'journey'
  | 'start'
  | 'exit'
  | 'settings'
  | 'language'
  | 'handin'
  | 'resume'
  | 'summary'
  | 'shortcuts'
  | 'mobileNav'
  | 'challenge'
  | 'history'
  | 'pauseReview'
  | null
export type Revise = (fn: (draft: Memory) => void) => void
export interface Context {
  m: Memory
  study: (key: string, mode?: import('../domain/types').StudyMode, step?: number, drill?: 'pair') => void
  path: Pathway
  step: Step
  session?: Session
  revise: Revise
  modal: Modal
  show: (modal: Modal) => void
  night: boolean
  toggleTheme: () => void
  small: boolean
  rail: boolean
  toggleRail: () => void
  panel: boolean
  setPanel: (open: boolean) => void
  select: (key: string, open?: boolean) => void
  go: (path: string, code?: string) => void
  active: (name: Layer) => boolean
  offline: Ready
  saving: string
  playing: boolean
  play: (on: boolean) => void
  review: () => void
  launch: (s: Session) => void
  notify: (v: string) => void
  restore: (newData: Memory) => Promise<void>
}
export const AppContext = createContext<Context | null>(null)
export function useApp() {
  const a = useContext(AppContext)
  if (!a) throw Error('缺少应用上下文')
  return a
}
export const modes = {
  full: '只留起终点',
  gap: '局部缺口',
  single: '单项遮挡',
  drill: '专项练习',
  review: '换问法复测',
}
export const modeName = (s: Pick<Session, 'mode'>, p: Pathway) =>
  s.mode === 'full' && p.id === 'bridge'
    ? '重建连接反应'
    : s.mode === 'full' && p.anchor
      ? '从锚点闭环'
      : modes[s.mode]
export const offlineNames: Record<Ready, string> = {
  native: '本机离线可用',
  installed: '可离线启动',
  network: '需联网启动',
  checking: '检查离线资源',
  local: '本地单文件',
  update: '有可用更新',
  failed: '未缓存完整',
}
export const pad = (n: number) => String(n).padStart(2, '0')
