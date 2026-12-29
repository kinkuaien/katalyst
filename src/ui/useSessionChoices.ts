import { useLayoutEffect, useMemo, useState } from 'react'
import { enzyme, mets, stepFor } from '../domain/catalog'
import { putPiece, sessionBank, type ChoiceField, type Piece } from '../domain/choiceBank'
import { examActive, undo } from '../domain/session'
import type { Draft, Session } from '../domain/types'
import { useApp } from './context'

// The independent recall sessions keep their opt-in word bank and scoring.
// Only the current question is eligible. A drop must never move the user to
// a different question or modify a completed card.
export function useSessionChoices(
  s: Session,
  names: string[],
  changed: (patch: Draft) => void,
  clearError: () => void,
) {
  const { path, revise } = useApp()
  const key = s.current
  const card = s.cards[key]
  const canUse = names.length > 0 && !examActive(s) && !card.success
  const [opened, setOpen] = useState(false)
  const [selected, choose] = useState<Piece>()
  const [message, tell] = useState<string>()
  const [tab, setTab] = useState<ChoiceField>(names.includes('enzyme') ? 'enzyme' : 'product')
  const all = useMemo(
    () =>
      sessionBank(
        path.steps.map(enzyme),
        path.steps.flatMap((t) => [...t.inputs, ...t.outputs].map((id) => mets[id])),
      ),
    [path],
  )
  const bank = {
    ...all,
    enzyme: names.includes('enzyme') ? all.enzyme : [],
    product: names.includes('products') || names.includes('entry') ? all.product : [],
  }
  function cancel(note?: string) {
    choose(undefined)
    tell(note)
  }
  function show(field: ChoiceField) {
    setTab(field)
    cancel()
  }
  function toggle() {
    if (!canUse) return
    cancel()
    setOpen(!opened)
    if (!opened) {
      revise((d) => {
        d.session!.cards[key].usedBank = true
      })
      requestAnimationFrame(() => {
        const panel = document.querySelector('.exercise-panel .inspector-body')
        const first = panel?.querySelector('[data-answer]')
        const rack = panel?.querySelector('.session-choices .piece-rack')
        if (!panel || !rack || !panel.closest('.small')) {
          first?.scrollIntoView({ block: 'start' })
          return
        }
        // Start with a complete row. On very short screens keep the page
        // buttons above the cards and leave the fields available by scrolling.
        const top = [first?.closest('.field'), panel.querySelector('.answer-tools'), rack].find(
          (el) =>
            el &&
            rack.getBoundingClientRect().bottom - el.getBoundingClientRect().top <= panel.clientHeight - 9,
        )
        ;(top ?? rack).scrollIntoView({ block: 'start' })
      })
    }
  }
  function drop(piece: Piece, el?: HTMLElement) {
    const field = el?.dataset.sessionSlot
    if (!opened || !canUse || !field || !names.includes(field) || el.dataset.rackSlot !== piece.field)
      return cancel('请拖到本步对应的空位或名称输入框。')
    const index = el.dataset.productIndex
    const answer =
      field === 'products'
        ? putPiece(
            ['', card.draft.products ?? ''],
            piece,
            stepFor(key).outputs.length,
            index === undefined ? undefined : [Number(index)],
          )?.[1]
        : piece.value
    if (!answer) return cancel('请先清空此处，再放入卡片。')
    changed({ [field]: answer })
    if (field === 'enzyme' && bank.product.length) setTab('product')
    else if (field !== 'enzyme' && bank.enzyme.length && !card.draft.enzyme) setTab('enzyme')
    cancel('已放入 ' + (piece.short || piece.name))
  }
  const active = opened && canUse
  // The diagram and the inspector are siblings. Capture an explicitly
  // selected tile before the diagram interprets a click as navigation.
  useLayoutEffect(() => {
    if (!active || !selected) return
    const take = (e: MouseEvent) => {
      const el =
        e.target instanceof Element ? e.target.closest<HTMLElement>('[data-session-slot]') : undefined
      if (!el) return
      e.preventDefault()
      e.stopPropagation()
      drop(selected, el)
    }
    document.addEventListener('click', take, true)
    return () => document.removeEventListener('click', take, true)
  })
  function undoChoice() {
    clearError()
    cancel()
    revise((d) => undo(d.session!.cards[key]))
  }
  return {
    active,
    toggle,
    canUse,
    cancel,
    undoChoice,
    selected,
    rack: {
      id: s.id + '/' + key,
      bank,
      kind: undefined,
      tab,
      show,
      selected,
      message,
      armed: undefined,
      pick: (p: Piece) => choose(selected === p ? undefined : p),
      undo: card.history.length ? undoChoice : undefined,
      cancel,
      drop,
    },
  }
}
