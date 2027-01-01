import { useLayoutEffect, useRef } from 'react'
import type { ReactNode, ButtonHTMLAttributes } from 'react'
import { Moon, Sun, X, ChevronLeft, ChevronRight, ArrowUpRight, ExternalLink } from 'lucide-react'
import { useApp } from './context'
import { adjacent, reference } from '../domain/catalog'
import type { Reaction } from '../domain/types'
import { native } from '../storage'

export function Icon({
  label,
  children,
  className = '',
  ...props
}: { label: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={'icon ' + className} aria-label={label} title={label} type="button" {...props}>
      {children}
    </button>
  )
}
export function ThemeKey() {
  const { night, toggleTheme } = useApp()
  return (
    <Icon className="theme-key" label={night ? '切换到日间模式' : '切换到夜间模式'} onClick={toggleTheme}>
      {night ? <Sun /> : <Moon />}
    </Icon>
  )
}
export function Logo() {
  return (
    <svg aria-hidden="true" width="36" height="36" viewBox="0 0 40 40" fill="none">
      <g stroke="currentColor" strokeWidth="4.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 7v26M9 22 29 7M16 17l14 16" />
      </g>
      <g fill="var(--logo-fill, var(--nav))" stroke="currentColor" strokeWidth="3.1">
        <circle cx="8" cy="7" r="4" />
        <circle cx="29" cy="7" r="4" />
        <circle cx="30" cy="33" r="4" />
      </g>
      <circle cx="8" cy="22" r="4.4" fill="currentColor" />
    </svg>
  )
}
export function Glyph({ id }: { id: string }) {
  return (
    <svg
      className="glyph"
      viewBox="0 0 36 36"
      width="32"
      height="32"
      fill="none"
      strokeWidth="1.8"
      stroke="currentColor"
      aria-hidden="true"
    >
      {id === 'glycolysis' ? (
        <>
          <path d="M9 6v9l9 6 9-6V6M18 21v9" />
          {[
            [9, 6],
            [9, 15],
            [27, 6],
            [27, 15],
            [18, 21],
            [18, 30],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.7" fill="var(--glyph)" />
          ))}
        </>
      ) : id === 'bridge' ? (
        <>
          <path d="M5 23h8l10-10h8M19 17l9 9" />
          <circle cx="6" cy="23" r="3" />
          <circle cx="29" cy="13" r="3" />
          <circle cx="28" cy="26" r="3" />
        </>
      ) : (
        <>
          <circle cx="18" cy="18" r="12" />
          {[0, 90, 180, 270].map((x) => (
            <circle
              key={x}
              transform={'rotate(' + x + ' 18 18)'}
              cx="18"
              cy="6"
              r="3.2"
              fill="var(--glyph)"
            />
          ))}
        </>
      )}
    </svg>
  )
}
export function ModalBox({
  title,
  children,
  actions,
  scrollable,
  close,
  extra = '',
}: {
  title: string
  children: ReactNode
  actions?: ReactNode
  scrollable?: boolean
  close?: () => void
  extra?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { show } = useApp()
  const cancel = close ?? (() => show(null))
  // Restore a saved full-screen atlas before the home screen is painted.
  useLayoutEffect(() => {
    const el = ref.current!
    const prev = document.activeElement
    el.showModal()
    // Enter a full-screen sheet at its heading, not on an unrelated action.
    el.querySelector<HTMLElement>('.modal-head h2[tabindex]')?.focus({ preventScroll: true })
    return () => {
      el.close()
      if (prev instanceof HTMLElement && prev.isConnected) prev.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      className={'dialog ' + extra}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        cancel()
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const b = ref.current!.getBoundingClientRect()
          if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
            cancel()
        }
      }}
    >
      <div className="modal-head">
        <h2 tabIndex={extra === 'network-dialog' ? -1 : undefined}>{title}</h2>
        {actions}
        <Icon label="关闭对话框" onClick={cancel}>
          <X />
        </Icon>
      </div>
      <div className="modal-body" tabIndex={scrollable ? 0 : undefined}>
        {children}
      </div>
    </dialog>
  )
}
export function StepNav() {
  const { step, path, select } = useApp()
  if (path.steps.length === 1) return null
  return (
    <div className="row step-nav">
      <Icon label="上一步" onClick={() => select(adjacent(path, step.code, -1), false)}>
        <ChevronLeft />
      </Icon>
      <Icon label="下一步" onClick={() => select(adjacent(path, step.code, 1), false)}>
        <ChevronRight />
      </Icon>
    </div>
  )
}
export function Source({ r }: { r: Reaction }) {
  return (
    <details className="source">
      <summary>
        <span>课程出处</span>
        <b>{reference(r)}</b>
        <ChevronRight size={15} />
      </summary>
      <div>
        <p>{r.lecture === 11 ? '《糖酵解、糖异生与磷酸戊糖途径》' : '《三羧酸循环》'} · PDF 页序</p>
        {r.book && <p>朱圣庚等《生物化学》第 4 版{r.book}</p>}
        {r.references.map((a) => (
          <div key={a.rhea} className="links">
            {native ? (
              <span>
                UniProt {a.accession} · Rhea {a.rhea}
              </span>
            ) : (
              <>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={'https://www.uniprot.org/uniprotkb/' + a.accession + '/entry'}
                >
                  {a.protein} <ExternalLink size={12} />
                </a>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={'https://www.rhea-db.org/rhea/' + a.rhea}
                >
                  Rhea {a.rhea} <ArrowUpRight size={13} />
                </a>
              </>
            )}
          </div>
        ))}
        <p>采用课堂简式，省略部分 H⁺。数据库左右顺序与生理方向可能不同。练习题均为自编题。</p>
      </div>
    </details>
  )
}
export function Tag({ children, tone = '' }: { children: ReactNode; tone?: string }) {
  return <span className={'tag ' + tone}>{children}</span>
}
