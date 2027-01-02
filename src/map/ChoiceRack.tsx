import { useLayoutEffect, useRef, useState, type PointerEvent as Pointer } from 'react'
import { ChevronLeft, ChevronRight, GripVertical, Search, Undo2, X } from 'lucide-react'
import { choiceFields, fieldIndex, searchTerm, type Piece } from '../domain/choiceBank'
import { testField } from '../domain/rebuild'
import type { ChoiceBoard } from './useChoiceBoard'

const names = { enzyme: '酶与过程', product: '物质', flow: '辅因子与变化' }
const brief = { enzyme: '酶', product: '物质', flow: '变化' }

export function ChoiceToggle({ board }: { board: ChoiceBoard }) {
  return (
    <span className="answer-method" role="group" aria-label="重建答题方式">
      <button type="button" aria-pressed={board.dragMode} onClick={() => board.switchMode(true)}>
        拖选
      </button>
      <button type="button" aria-pressed={!board.dragMode} onClick={() => board.switchMode(false)}>
        手填
      </button>
    </span>
  )
}

type Drag = {
  id: number
  x: number
  y: number
  piece: Piece
  source: HTMLElement
  root: HTMLElement
  active: boolean
  over?: HTMLElement
}
type RackProps = Pick<
  ChoiceBoard,
  | 'id'
  | 'bank'
  | 'kind'
  | 'tab'
  | 'show'
  | 'selected'
  | 'pick'
  | 'drop'
  | 'undo'
  | 'armed'
  | 'message'
  | 'cancel'
>
export function ChoiceRack({ board: b }: { board: RackProps }) {
  const [filter, query] = useState('')
  // Keep a card index so rotations can change the page size without losing our place.
  const [anchor, move] = useState(0)
  const [searching, search] = useState(false)
  const drag = useRef<Drag | null>(null)
  const skip = useRef(false)
  const ghost = useRef<HTMLDivElement>(null)
  const find = useRef<HTMLInputElement>(null)
  const field = b.tab
  const keyword = searchTerm(filter.trim())
  const pieces = b.bank[field].filter((p) => p.search.includes(keyword))
  const grid = useRef<HTMLDivElement>(null)
  const [limit, resize] = useState(6)
  // The inspector can be a side rail or a bottom sheet. Keep every card
  // reachable even when its whole surface is a touch drag handle.
  useLayoutEffect(() => {
    const node = grid.current
    const rail = node?.closest('.route-info,.inspector-body')
    const rack = node?.parentElement
    if (!node || !rail || !rack) return
    const fit = () => {
      const style = getComputedStyle(node)
      const columns = style.gridTemplateColumns.split(' ').length
      let rows = rail.clientHeight < 224 ? 1 : rail.clientHeight < 300 ? 2 : 3
      const submit = node.closest('.sugar-lab')?.querySelector('form > .primary')
      if (submit && getComputedStyle(rack).display === 'grid') {
        // Subtract the surrounding controls, not the current number of results.
        // Filtering and scrolling must not change how many cards make a page.
        const end = rail.getBoundingClientRect().top + rail.clientHeight - rail.scrollTop
        const room = end - submit.getBoundingClientRect().bottom + node.getBoundingClientRect().height
        // Allow two lines plus an abbreviation and a small bottom inset.
        const gap = parseFloat(style.rowGap) || 0
        const row = 54
        rows = Math.max(1, Math.floor((room - 6 + gap) / (row + gap)))
      }
      resize(Math.min(6, Math.max(2, columns * rows)))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(rail)
    return () => observer.disconnect()
  }, [b.kind, searching])
  const pages = Math.max(1, Math.ceil(pieces.length / limit))
  const at = Math.min(Math.floor(anchor / limit), pages - 1)
  const status = b.selected
    ? '已选 ' + (b.selected.short || b.selected.name) + '，点空位放入'
    : b.armed
      ? '第 ' + (b.armed.step + 1) + ' 步 · 请选择' + names[b.armed.field]
      : b.message || '拖到图中空位，或点卡片再点空位'
  function stop() {
    const d = drag.current
    if (!d) return
    drag.current = null
    d.over?.removeAttribute('data-over')
    d.source.removeAttribute('data-moving')
    d.root.removeAttribute('data-carry')
    if (ghost.current) ghost.current.hidden = true
    if (d.source.hasPointerCapture(d.id)) d.source.releasePointerCapture(d.id)
  }
  useLayoutEffect(() => {
    move(0)
    query('')
    search(false)
    return stop
  }, [b.id, field])
  useLayoutEffect(() => {
    function interrupt(e: PointerEvent) {
      if (drag.current && e.pointerId !== drag.current.id) {
        skip.current = true
        stop()
      }
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && (drag.current || b.selected || b.armed || searching)) {
        e.preventDefault()
        e.stopPropagation()
        skip.current = true
        stop()
        b.cancel()
        search(false)
        query('')
      }
    }
    window.addEventListener('pointerdown', interrupt, true)
    window.addEventListener('keydown', escape, true)
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('pointerdown', interrupt, true)
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('blur', stop)
    }
  })
  function begin(e: Pointer<HTMLButtonElement>, piece: Piece) {
    if (e.button !== 0 || !e.isPrimary || drag.current) return
    const source = e.currentTarget
    const root = source.closest<HTMLElement>('.network-dialog,.dedicated-map,.app')
    if (!root) return
    skip.current = false
    source.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, piece, source, root, active: false }
  }
  function hit(d: Drag, x: number, y: number) {
    const node = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-rack-slot]')
    return node && d.root.contains(node) ? node : undefined
  }
  function track(e: Pointer<HTMLButtonElement>) {
    const d = drag.current,
      preview = ghost.current
    if (!d || d.id !== e.pointerId || !preview) return
    if (!d.active) {
      if (Math.hypot(d.x - e.clientX, d.y - e.clientY) < 5) return
      d.active = true
      skip.current = true
      d.root.dataset.carry = d.piece.field
      d.source.dataset.moving = ''
      preview.textContent = [d.piece.name, d.piece.short].filter(Boolean).join(' · ')
      preview.hidden = false
    }
    const el = hit(d, e.clientX, e.clientY)
    if (d.over !== el) {
      d.over?.removeAttribute('data-over')
      d.over = el
      if (el) el.dataset.over = el.dataset.rackSlot?.split(' ').includes(d.piece.field) ? 'ok' : 'mismatch'
    }
    const x = Math.max(87, Math.min(window.innerWidth - 87, e.clientX))
    const y = e.clientY > 84 ? e.clientY - 38 : e.clientY + 46
    preview.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)'
  }
  function finish(e: Pointer<HTMLButtonElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const el = hit(d, e.clientX, e.clientY)
    stop()
    if (d.active) b.drop(d.piece, el)
  }
  const tone = b.selected ? 'held' : b.armed ? 'armed' : undefined
  return (
    <section className="piece-rack" aria-label="本通路选择题" data-category={field}>
      <div className="piece-tabs" role="group" aria-label="卡片分类">
        {choiceFields
          .filter((f) => b.bank[f].length && testField(b.kind, fieldIndex[f]))
          .map((f) => (
            <button
              type="button"
              key={f}
              title={names[f]}
              aria-label={brief[f] + ' ' + b.bank[f].length + ' 张 · ' + names[f]}
              aria-pressed={field === f}
              onClick={() => b.show(f)}
            >
              {brief[f]} <span>{b.bank[f].length}</span>
            </button>
          ))}
        <button
          type="button"
          className="find-piece"
          aria-label={searching ? '收起搜索' : '搜索卡片'}
          aria-expanded={searching}
          onClick={() => {
            if (searching) {
              search(false)
              query('')
              move(0)
            } else {
              search(true)
              requestAnimationFrame(() => find.current?.focus({ preventScroll: true }))
            }
          }}
        >
          {searching ? <X size={15} /> : <Search size={15} />}
        </button>
      </div>
      {searching && (
        <input
          ref={find}
          className="piece-search"
          name="card-filter"
          aria-label={'搜索' + names[field] + '的名称或缩写'}
          placeholder={brief[field] + ' · 名称或缩写'}
          onKeyDown={(e) => {
            // A search is never a request to check the answers.
            e.stopPropagation()
            if (e.key === 'Enter') e.preventDefault()
          }}
          enterKeyHint="search"
          maxLength={64}
          value={filter}
          onChange={(e) => {
            query(e.target.value)
            move(0)
          }}
        />
      )}
      <div className="piece-grid" ref={grid}>
        {pieces.slice(at * limit, at * limit + limit).map((p, index) => (
          <button
            key={p.field + p.value}
            type="button"
            className="piece"
            aria-pressed={b.selected === p}
            title={[p.name, p.short].filter(Boolean).join(' · ')}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => begin(e, p)}
            onPointerMove={track}
            onPointerCancel={stop}
            onPointerUp={finish}
            onLostPointerCapture={stop}
            onClick={(e) => {
              if (e.detail && skip.current) {
                skip.current = false
                return
              }
              move(at * limit + index)
              b.pick(p)
            }}
          >
            <GripVertical size={13} aria-hidden="true" />
            <span>
              <strong>{p.name}</strong>
              {p.short && <small>{p.short}</small>}
            </span>
          </button>
        ))}
        {!pieces.length && (
          <button type="button" className="no-pieces" onClick={() => query('')}>
            没有匹配的卡片 · 显示全部
          </button>
        )}
      </div>
      <div className="piece-nav">
        <button type="button" aria-label="上一页卡片" disabled={!at} onClick={() => move((at - 1) * limit)}>
          <ChevronLeft size={16} />
        </button>
        <span>
          {at + 1} / {pages}
        </span>
        <button
          type="button"
          aria-label="下一页卡片"
          disabled={at + 1 >= pages}
          onClick={() => move((at + 1) * limit)}
        >
          <ChevronRight size={16} />
        </button>
        {tone ? (
          <button className="piece-undo" type="button" aria-label="取消选择" onClick={() => b.cancel()}>
            <X size={14} />
            取消选择
          </button>
        ) : (
          <button
            className="piece-undo"
            type="button"
            aria-label="撤回"
            disabled={!b.undo}
            onClick={b.undo}
          >
            <Undo2 size={14} />
            撤回
          </button>
        )}
      </div>
      <div className="piece-note" role="status" data-tone={tone}>
        {status}
      </div>
      <div ref={ghost} hidden aria-hidden="true" className="piece-preview" />
    </section>
  )
}
