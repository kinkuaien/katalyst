import { useLayoutEffect, useMemo, useState } from 'react'
import { checkProducts, productParts, sugars } from '../data/sugars'
import {
  choiceBank,
  draftFor,
  fieldIndex,
  putPiece,
  type ChoiceField,
  type Piece,
} from '../domain/choiceBank'
import { chooseQuestion, recordRound, testField, withAnswer, wasChecked } from '../domain/rebuild'
import type { MapDrill, SugarRound } from '../domain/types'
import { useApp } from '../ui/context'
import type { RouteLayout } from './plans/geometry'

type Spot = { step: number; field: ChoiceField; pool?: number }
type Selection = {
  id: string
  tab: ChoiceField
  armed?: Spot
  selected?: Piece
  message?: string
  undo?: {
    field: number
    before: string
    after: string
    assisted: boolean
    placedProducts?: boolean
    checkedFields?: number[]
    checked: boolean
  }
}
const pref = 'katalyst.rebuild.input'
function readMode() {
  try {
    return localStorage.getItem(pref) !== 'type'
  } catch {
    return true
  }
}
export function readSpot(el: HTMLElement, field: ChoiceField): Spot | undefined {
  const { rackSlot, rackStep, rackPool } = el.dataset
  if (!rackSlot?.split(' ').includes(field) || !rackStep) return
  return { field, step: Number(rackStep), pool: rackPool === undefined ? undefined : Number(rackPool) }
}
export function useChoiceBoard(
  name: string,
  map: RouteLayout,
  round: SugarRound,
  kind: MapDrill | undefined,
  origin: number,
  practice: boolean,
  hold: (step: number) => void,
) {
  const { revise } = useApp()
  const steps = sugars[name].steps
  const current = round.order[round.index]
  const [dragMode, mode] = useState(readMode)
  const enabled = practice && dragMode && current !== undefined
  const bank = useMemo(() => choiceBank(steps), [steps])
  const [interaction, set] = useState<Selection>()
  const identity = (step: number) => [name, kind, kind && origin, step].join('/')
  const id = identity(current)
  const state = interaction?.id === id ? interaction : undefined
  const first: ChoiceField = kind === 'products' ? 'product' : 'enzyme'
  const tab = state?.tab ?? first
  const selected = state?.selected
  useLayoutEffect(() => {
    if (!enabled || (interaction && interaction.id !== id)) set(undefined)
  }, [enabled, interaction, id])
  function switchMode(drag: boolean) {
    mode(drag)
    try {
      localStorage.setItem(pref, drag ? 'drag' : 'type')
    } catch {
      /* Temporary mode is fine offline. */
    }
    set(undefined)
  }
  function show(field: ChoiceField, message?: string) {
    set({ id, tab: field, message, undo: message ? undefined : state?.undo })
  }
  function cancel(message?: string) {
    set({ id, tab, undo: state?.undo, message })
  }
  function indices(step: number, pool: number) {
    return map.gates[step].outputs.flatMap((p, i) => (p === pool ? [i] : []))
  }
  function place(piece: Piece, spot: Spot) {
    const { step, field, pool } = spot
    if (
      !enabled ||
      field !== piece.field ||
      !testField(kind, fieldIndex[field]) ||
      round.order.indexOf(step) < round.index
    )
      return
    const next = chooseQuestion(round, step)
    const count = steps[step].outputs.length
    const slots = pool !== undefined ? indices(step, pool) : undefined
    let base = next.answers
    // The typed list may be in reverse order. Once checked, the diagram
    // shows each match on its own branch. Replace the branch the user sees.
    if (slots && count > 1 && !next.placedProducts && wasChecked(next, 1)) {
      const checked = checkProducts(steps[step], base[1])
      base = [...base]
      base[1] = checked.slots.map((p) => p.value).join(' + ')
    }
    const answers = putPiece(base, piece, count, slots)
    if (!answers) return cancel('请先清空此处，再放入卡片。')
    const k = fieldIndex[field]
    const before = next.answers[k]
    // Switching targets and writing the card are a single operation. Do not
    // lose another step's draft, move the viewport, or grade on pointerup.
    if (step !== current) hold(step)
    const updated = { ...withAnswer(next, k, answers, kind), assisted: true }
    if (field === 'product') {
      if (pool !== undefined && count > 1) updated.placedProducts = true
      else delete updated.placedProducts
    }
    revise((d) => recordRound(d, name, updated, kind, origin))
    const parts = productParts(answers[1])
    const missing = Array.from({ length: count }, (_, j) => parts[j]).some((v) => !v)
    const nextTab =
      kind === 'enzyme' || kind === 'products'
        ? first
        : !answers[0]
          ? 'enzyme'
          : missing
            ? 'product'
            : testField(kind, 4) && !answers[4]
              ? 'flow'
              : field
    set({
      id: identity(step),
      tab: nextTab,
      message: '已放入第 ' + (step + 1) + ' 步 · ' + (piece.short || piece.name),
      undo: {
        field: k,
        before,
        after: answers[k],
        assisted: next.assisted,
        placedProducts: next.placedProducts,
        checked: next.checked,
        checkedFields: next.checkedFields,
      },
    })
  }
  const last = state?.undo
  const undo =
    last && !round.checked && round.answers[last.field] === last.after
      ? () => {
          const answers = [...round.answers]
          answers[last.field] = last.before
          const restored = {
            ...round,
            answers,
            checked: last.checked,
            checkedFields: last.checkedFields,
            assisted: last.assisted || round.hint > 0,
          }
          if (last.field === 1) {
            if (last.placedProducts) restored.placedProducts = true
            else delete restored.placedProducts
          }
          revise((d) => recordRound(d, name, restored, kind, origin))
          set({
            id,
            tab: last.field === 0 ? 'enzyme' : last.field === 1 ? 'product' : 'flow',
            message: '已撤回上一次放置',
          })
        }
      : undefined
  function drop(piece: Piece, el?: HTMLElement) {
    const target = el && readSpot(el, piece.field)
    if (!target) return cancel('请放到相应的图中空位或答题栏。')
    place(piece, target)
  }
  function pick(piece: Piece) {
    if (state?.armed?.field === piece.field) place(piece, state.armed)
    else if (selected === piece) cancel()
    else set({ id, tab: piece.field, selected: piece, undo: last })
  }
  function tap(el: HTMLElement, field: ChoiceField) {
    if (!enabled) return false
    if (selected) {
      drop(selected, el)
      return true
    }
    const armed = readSpot(el, field)
    if (armed) {
      if (
        state?.armed?.step === armed.step &&
        state.armed.field === field &&
        state.armed.pool === armed.pool
      )
        cancel()
      else
        set({
          id: identity(armed.step),
          tab: field,
          armed,
          undo: armed.step === current ? last : undefined,
        })
    }
    return false
  }
  function preview(step: number, field: ChoiceField, pool?: number) {
    if (!enabled) return ''
    const draft = draftFor(round, step)
    if (!draft?.assisted) return ''
    const value = draft.answers[fieldIndex[field]]
    if (!value) return ''
    if (pool === undefined) {
      const label = bank[field].find((p) => p.value === value)
      return label?.short || value
    }
    const parts = productParts(value)
    const slots = indices(step, pool)
    const choices = slots.map((i) => parts[i]).filter(Boolean)
    if (!choices.length) return ''
    return (slots.length > 1 ? choices.length + '/' + slots.length + ' · ' : '') + choices.join(' + ')
  }
  return {
    enabled,
    dragMode,
    switchMode,
    bank,
    kind,
    id,
    current,
    selected,
    tab,
    show,
    cancel,
    pick,
    drop,
    tap,
    preview,
    undo,
    armed: state?.armed,
    message: state?.message,
  }
}
export type ChoiceBoard = ReturnType<typeof useChoiceBoard>
