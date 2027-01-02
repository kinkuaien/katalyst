import { readingScale } from './FlowStops'
import { observeCanvas } from './observeCanvas'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { ReactFlowInstance, Viewport } from '@xyflow/react'
import type { View } from '../domain/types'
import { useApp } from '../ui/context'
import type { RouteLayout, Box } from './plans/geometry'

export const minZoom = 0.0125
export const maxZoom = 3

// The viewport and its saved coordinates belong to the fixed map. Free
// canvas edits have a completely separate camera and coordinate space.
function surroundings(map: RouteLayout, step: number) {
  const gate = map.gates[step]
  const boxes = [gate.box, ...[...gate.inputs, ...gate.outputs].map((i) => map.pools[i].box)]
  // Both physical portions are the same question. A correction or direct
  // step jump must leave both the original and its duplicate in reach.
  for (const repeat of map.repeats) {
    if (repeat.step !== step) continue
    boxes.push(repeat.box)
    for (const p of map.pools) {
      if (p.copyOf !== undefined && gate.outputs.includes(p.copyOf)) boxes.push(p.box)
    }
  }
  const label = map.labels[step]
  if (label) boxes.push(label)
  const note = map.notes[step]
  if (note) boxes.push(note.box)
  return boxes
}

export function framing(map: RouteLayout, w: number, h: number, step?: number, scale?: number) {
  const fit = Math.min(w / (map.width - map.x1), h / (map.height - map.y1), 1.25)
  if (step === undefined) {
    const zoom = Math.max(minZoom, fit)
    return { zoom, x: (w - (map.width + map.x1) * zoom) / 2, y: (h - (map.height + map.y1) * zoom) / 2 }
  }
  // Keep both ends of the reaction visible, even when they flank a
  // horizontal gate on a phone. Add nearby reactions only at readable scale.
  const measure = (boxes: ReturnType<typeof surroundings>) => {
    const x1 = Math.min(...boxes.map((b) => b.x - b.w / 2)),
      x2 = Math.max(...boxes.map((b) => b.x + b.w / 2))
    const y1 = Math.min(...boxes.map((b) => b.y - b.h / 2)),
      y2 = Math.max(...boxes.map((b) => b.y + b.h / 2))
    const z = Math.min((w - 18) / (x2 - x1), (h - 16) / (y2 - y1))
    return { x: (x1 + x2) / 2, y: (y1 + y2) / 2, z }
  }
  const boxes = surroundings(map, step),
    gate = map.gates[step].box
  let center = measure(boxes)
  const floor = map.repeats.some((r) => r.step === step) ? readingScale : 0.54
  let zoom = scale ?? Math.max(floor, Math.min(w < 440 ? 0.9 : 1, center.z))
  if (!scale) {
    for (let i = step + 1; i < Math.min(map.gates.length, step + 4); i++) {
      boxes.push(...surroundings(map, i))
      const area = measure(boxes)
      if (
        area.z < Math.min(0.78, zoom) ||
        Math.abs(area.y - gate.y) * zoom > h * 0.4 ||
        Math.abs(area.x - gate.x) * zoom > w * 0.4
      )
        break
      center = area
      zoom = Math.min(zoom, area.z)
    }
  }
  const axis = (point: number, active: number, start: number, end: number, span: number) => {
    const min = span - end * zoom,
      max = -start * zoom
    const preference = span / 2 - point * zoom
    const bounded = Math.min(span * 0.8 - active * zoom, Math.max(span * 0.2 - active * zoom, preference))
    return min >= max ? (min + max) / 2 : Math.max(min, Math.min(max, bounded))
  }
  return {
    zoom,
    x: axis(center.x, gate.x, map.x1, map.width, w),
    y: axis(center.y, gate.y, map.y1, map.height, h),
  }
}

function readingView(map: RouteLayout, w: number, h: number, index: number, fit: Viewport) {
  if (fit.zoom >= (map.traceCarbon ? readingScale : 0.58)) return fit
  // On a short screen show the shared starting pool and its parallel
  // products together. Vertical space may run out before the next exchange.
  const widthScale = w / (map.width - map.x1)
  if (
    widthScale >= readingScale &&
    widthScale < 1 &&
    map.repeats.some(({ step }) =>
      map.gates[step].inputs.some((input) => map.gates[index].inputs.includes(input)),
    )
  )
    return framing(map, w, h, index, widthScale)
  return framing(map, w, h, index)
}

export function useRouteCamera(key: string, map: RouteLayout, index: number, practice: boolean) {
  const { m, revise } = useApp()
  const box = useRef<HTMLDivElement>(null)
  const [flow, setFlow] = useState<ReactFlowInstance>()
  const [zoom, setZoom] = useState(1)
  const [size, setSize] = useState({ width: 0, height: 0 })
  // An old pixel offset on a redrawn route can point at empty space. Reopen
  // at the same step once, then preserve subsequent pan/zoom exactly.
  const stored = m.mapViews?.[key]
  const drawing = map.drawing
  const saved = stored?.drawing === drawing ? stored : undefined
  // An explicit jump from a different pathway may target a step far
  // outside the last view. Ordinary reopening still restores that view.
  const last = useRef<View | undefined>(
    !practice && saved?.step !== undefined && saved.step !== index ? undefined : saved,
  )
  // A search keyboard can leave almost no space for the diagram at mount.
  // Until the first gesture, compose again for the actual reading surface.
  const automatic = useRef(!last.current || last.current.h < 140)
  const focus = useRef({ index, practice })
  const save = useCallback(
    (v: Viewport, manual = true) => {
      const el = box.current
      if (!el?.clientWidth || !el.clientHeight) return
      if (manual) automatic.current = false
      const view = {
        x: v.x,
        y: v.y,
        zoom: v.zoom,
        w: el.clientWidth,
        h: el.clientHeight,
        step: focus.current.index,
        ...(drawing ? { drawing } : {}),
      }
      last.current = view
      revise((d) => {
        const views = (d.mapViews ??= {})
        views[key] = view
      })
    },
    [key, revise, drawing],
  )

  const apply = useCallback(
    (v: Viewport, persist: boolean) => {
      if (!flow) return
      setZoom(v.zoom)
      void flow.setViewport(v)
      if (persist) save(v, false)
    },
    [flow, save],
  )
  useLayoutEffect(() => {
    const el = box.current
    if (!el || !flow) return
    const resize = () => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (!w || !h) return
      setSize({ width: w, height: h })
      const prev = last.current
      const fit = framing(map, w, h)
      const wasFit = prev && framing(map, prev.w, prev.h)
      // A full drawing may grow with the reading surface. During a drill
      // keep the correction and the active blank at the same scale instead.
      const fitted =
        !focus.current.practice &&
        wasFit &&
        prev &&
        Math.abs(prev.zoom - wasFit.zoom) < 0.001 &&
        Math.abs(prev.x - wasFit.x) < 1 &&
        Math.abs(prev.y - wasFit.y) < 1
      const initial = !prev || (automatic.current && !focus.current.practice)
      const view = initial
        ? readingView(map, w, h, focus.current.index, fit)
        : fitted
          ? fit
          : { x: prev.x + (w - prev.w) / 2, y: prev.y + (h - prev.h) / 2, zoom: prev.zoom }
      if (prev?.w !== w || prev?.h !== h || !prev) {
        last.current = { ...view, w, h }
        apply(view, !prev || (initial && prev.h < 140 && h >= 140))
      } else apply(prev, false)
    }
    return observeCanvas(el, resize)
  }, [flow, map, apply])

  const frame = useCallback(
    (i?: number, force = true) => {
      const el = box.current
      if (!el || !flow) return
      const w = el.clientWidth,
        h = el.clientHeight
      if (!w || !h) return
      if (force || focus.current.practice) automatic.current = false
      const v = flow.getViewport()
      if (i === undefined) {
        apply(framing(map, w, h), true)
        return
      }
      const fits = surroundings(map, i).every(
        (b) =>
          (b.x - b.w / 2) * v.zoom + v.x >= 4 &&
          (b.x + b.w / 2) * v.zoom + v.x <= w - 4 &&
          (b.y - b.h / 2) * v.zoom + v.y >= 4 &&
          (b.y + b.h / 2) * v.zoom + v.y <= h - 4,
      )
      if (!force && v.zoom >= (map.traceCarbon ? readingScale : 0.54) && fits) {
        save(v, false)
        return
      }
      apply(framing(map, w, h, i, !force && v.zoom > 1.2 ? v.zoom : undefined), true)
    },
    [map, flow, apply, save],
  )

  useLayoutEffect(() => {
    const prev = focus.current
    focus.current = { index, practice }
    // Turning a mask on or off must never refit the underlying drawing.
    if (prev.index !== index) {
      if (prev.practice === practice) frame(index, false)
      else if (flow) save(flow.getViewport())
    }
  }, [index, practice, frame, flow, save])
  // A click on a visible blank is already a precise location. Only the
  // keyboard, step menu, overview or answer advance should follow the gate.
  function hold(i: number) {
    if (!flow) return
    focus.current = { index: i, practice }
    save(flow.getViewport(), practice)
  }
  function reveal(b: Box) {
    const area = box.current
    if (!flow || !area) return
    const v = flow.getViewport()
    const w = area.clientWidth,
      h = area.clientHeight
    const x = v.x + b.x * v.zoom,
      y = v.y + b.y * v.zoom
    if (Math.min(x, w - x) < (b.w * v.zoom) / 2 + 6 || Math.min(y, h - y) < (b.h * v.zoom) / 2 + 6)
      apply({ zoom: v.zoom, x: w / 2 - b.x * v.zoom, y: h / 2 - b.y * v.zoom }, false)
  }
  return { box, size, zoom, flow, setFlow, setZoom, save, frame, hold, reveal }
}
