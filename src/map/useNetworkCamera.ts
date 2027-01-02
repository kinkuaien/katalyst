import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactFlowInstance, Viewport } from '@xyflow/react'
import type { NetworkPosition, View } from '../domain/types'
import { focusNetwork } from '../domain/rebuild'
import { useApp } from '../ui/context'
import {
  atlas,
  atlasMin,
  atlasMax,
  detailScale,
  nearestGate,
  nearViewport,
  paperView,
  sheetLimit,
  toWorld,
  type Site,
} from './networkLayout'
import { pageSize } from './network'
import { keepPaperRoute } from './networkReading'
import { observeCanvas } from './observeCanvas'
import { framing } from './useRouteCamera'
import type { Box } from './plans/geometry'

export type Frame = 'paper' | 'label' | 'trace' | 'route' | 'step' | 'hold'
const clamp = (a: number, b: number, n: number) => Math.max(a, Math.min(b, n))
function restrict(v: Viewport, w: number, h: number) {
  const zoom = clamp(atlasMin, atlasMax, v.zoom)
  const limit = (p: number, span: number, edge: number) => clamp(span / 2 - edge * zoom, span / 2, p)
  return { zoom, x: limit(v.x, w, pageSize.width), y: limit(v.y, h, pageSize.height) }
}
function routeView(site: Site, w: number, h: number) {
  const zoom = Math.min((w - 8) / site.width, (h - 8) / site.height)
  return {
    zoom,
    x: w / 2 - ((site.left + site.right) / 2) * zoom,
    y: h / 2 - ((site.top + site.bottom) / 2) * zoom,
  }
}
function readableStep(site: Site, w: number, h: number, current: number, resized?: Viewport) {
  // When rotating, start at the saved scale and centre. Move only as far
  // as needed to keep the current reaction clear of the inspector.
  const local = resized
    ? {
        zoom: resized.zoom * site.scale,
        x: resized.x + site.x * resized.zoom,
        y: resized.y + site.y * resized.zoom,
      }
    : framing(site.map, w, h, current)
  // A wide junction can place the gate near one edge. Fit its own labels
  // before trying to include adjacent steps. Leave very distant branches
  // pannable instead of shrinking every touch target to a few pixels.
  const g = site.map.gates[current]
  const required: Box[] = [g.box]
  const label = site.map.labels[current]
  if (label) required.push(label)
  const all = [...required, ...[...g.inputs, ...g.outputs].map((n) => site.map.pools[n].box)]
  function extent(boxes: Box[], coord: 'x' | 'y', dim: 'w' | 'h') {
    const min = Math.min(...boxes.map((b) => b[coord] - b[dim] / 2))
    const max = Math.max(...boxes.map((b) => b[coord] + b[dim] / 2))
    return { min, max, span: max - min }
  }
  const horizontal = extent(all, 'x', 'w'),
    vertical = extent(all, 'y', 'h')
  const zoom = Math.min(
    local.zoom,
    Math.max(0.5, Math.min((w - 16) / horizontal.span, (h - 16) / vertical.span)),
  )
  const place = (p: number, span: number, whole: typeof horizontal, core: typeof horizontal) => {
    const visible = whole.span * zoom <= span - 15 ? whole : core
    const ideal = span / 2 - ((span / 2 - p) * zoom) / local.zoom
    return clamp(8 - visible.min * zoom, span - 8 - visible.max * zoom, ideal)
  }
  return toWorld(site, {
    zoom,
    x: place(local.x, w, horizontal, extent(required, 'x', 'w')),
    y: place(local.y, h, vertical, extent(required, 'y', 'h')),
  })
}
function closestSite(x: number, y: number) {
  let best: { site: Site; index: number; distance: number } | undefined
  for (const site of atlas()) {
    const nearest = nearestGate(site, x, y)
    const outside = Math.hypot(
      Math.max(0, site.left - x, x - site.right),
      Math.max(0, site.top - y, y - site.bottom),
    )
    const distance = nearest.distance + (outside > 0 ? 250 : 0) + outside * 2
    if (!best || distance < best.distance) best = { site, index: nearest.index, distance }
  }
  return best!
}

// Camera coordinates are independent of both the free canvas and the
// individual map. Commit a single view after a gesture, never on each frame.
export function useNetworkCamera(pos: NetworkPosition, site: Site, current: number, highlight: boolean) {
  const { revise, m: memory } = useApp()
  const box = useRef<HTMLDivElement>(null)
  const [flow, attach] = useState<ReactFlowInstance>()
  const [size, resize] = useState({ w: 0, h: 0 })
  const intent = useRef<Frame | undefined>(undefined)
  const prior = useRef<{ cursor: string; view: View } | undefined>(undefined)
  useLayoutEffect(() => {
    const el = box.current
    if (!el || !flow) return
    return observeCanvas(el, () => resize({ w: el.clientWidth, h: el.clientHeight }))
  }, [flow])
  const cursor = pos.key + '#' + current
  const touching = useRef(false)
  const pivot = useRef<{ x: number; y: number; link?: string } | undefined>(undefined)
  function track(event: MouseEvent | TouchEvent | null, v: Viewport) {
    const el = box.current
    if (!el || !event) return
    touching.current = 'touches' in event
    const r = el.getBoundingClientRect()
    const touches = 'touches' in event ? event.touches : null
    const first = 'clientX' in event ? event : touches?.[0]
    if (!first || (touches && touches.length < 2)) return
    const second = touches?.[1] ?? first
    if (pos.detail) return
    const clientX = (first.clientX + second.clientX) / 2
    const clientY = (first.clientY + second.clientY) / 2
    const x = (clientX - r.left - v.x) / v.zoom
    const y = (clientY - r.top - v.y) / v.zoom
    // A highlighted branch on the poster can run through the footprint of
    // another detail drawing. Honour the visible ink under the pointer (or
    // pinch midpoint), even if the poster unmounts during a wheel gesture.
    const target = touches ? document.elementFromPoint(clientX, clientY) : event.target
    const hit = target instanceof Element ? target.closest<SVGElement>('.network-link, [data-lit]') : null
    const link =
      hit?.dataset.routeKey ??
      (highlight && hit ? pos.key : undefined) ??
      (v.zoom > sheetLimit ? pivot.current?.link : undefined) ??
      atlas().find(
        (a) =>
          Math.abs(a.link.x - x) <= Math.min(12 * a.link.text.length, 70) && Math.abs(a.link.y - y) < 17,
      )?.route.key
    pivot.current = { x, y, link }
  }
  const full = useRef(false)
  function save(v: Viewport, w: number, h: number) {
    const view = { ...v, w, h }
    prior.current = { cursor, view }
    revise((d) => {
      if (d.network?.open) d.network.view = view
    })
  }
  useLayoutEffect(() => {
    const el = box.current
    if (!flow || !el) return
    const w = el.clientWidth,
      h = el.clientHeight
    if (!w || !h) return
    const prev = prior.current
    const filling = el.hasAttribute('data-full-map')
    const keepScale = filling || full.current
    full.current = filling
    const target = intent.current ?? (prev && cursor !== prev.cursor ? 'step' : undefined)
    intent.current = undefined
    const saved = prev?.view ?? pos.view
    if (!target && prev && saved?.w === w && saved.h === h) return
    let next: Viewport
    if (target === 'paper') next = paperView(w, h)
    else if (target === 'label') next = paperView(w, h, site)
    else if (target === 'route') next = routeView(site, w, h)
    else if (target === 'step' || (!saved && pos.detail)) next = readableStep(site, w, h, current)
    else if (!saved) next = paperView(w, h, site, true)
    else if (
      !pos.detail &&
      saved.zoom <= paperView(saved.w, saved.h).zoom + 0.001 &&
      (saved.w !== w || saved.h !== h)
    )
      next = paperView(w, h)
    else next = { zoom: saved.zoom, x: saved.x + (w - saved.w) / 2, y: saved.y + (h - saved.h) / 2 }
    if (!target && !keepScale && pos.detail && saved && (saved.w !== w || saved.h !== h)) {
      const gate = site.map.gates[current].box
      const x = (site.x + gate.x * site.scale) * next.zoom + next.x,
        y = (site.y + gate.y * site.scale) * next.zoom + next.y
      if (next.zoom * site.scale >= detailScale) next = readableStep(site, w, h, current, next)
      else if (Math.min(x, w - x, y, h - y) < 12) next = readableStep(site, w, h, current)
    }
    const view = restrict(next, w, h)
    void flow.setViewport(view)
    save(view, w, h)
  }, [flow, size, pos, cursor, current, site])

  // Resize the inspector only once the pointer gesture has finished. Keeping
  // the two thresholds apart avoids oscillation near the change of scale.
  function settle(raw: Viewport) {
    const el = box.current
    if (!el || !flow) return
    const w = el.clientWidth,
      h = el.clientHeight
    touching.current = false
    const v = restrict(raw, w, h)
    const previous = prior.current?.view
    const zoomingOut = previous && previous.zoom > v.zoom + 0.0001
    const detail =
      v.zoom > sheetLimit ||
      (!!pos.detail && (!zoomingOut || v.zoom >= Math.min(0.92, routeView(site, w, h).zoom * 0.9)))
    const zoomingIn = previous && previous.zoom < v.zoom - 0.0001
    const anchor = zoomingIn && !pos.detail ? pivot.current : undefined
    pivot.current = undefined
    const focus = closestSite(anchor?.x ?? (w / 2 - v.x) / v.zoom, anchor?.y ?? (h / 2 - v.y) / v.zoom)
    const gate = site.map.gates[current].box
    const onScreen = (p: number, span: number) => p >= 0 && p <= span
    const visible =
      onScreen((site.x + gate.x * site.scale) * v.zoom + v.x, w) &&
      onScreen((site.y + gate.y * site.scale) * v.zoom + v.y, h)
    let key = pos.key,
      index = current
    // While tracing a long route, panning past its current step should not
    // select a neighbour. Explicitly zooming a heading is handled below.
    const keepRoute = highlight && pos.detail
    if (
      detail &&
      pos.mode === 'explore' &&
      !keepRoute &&
      (!pos.detail || !visible || !nearViewport(site, v, w, h, 0))
    ) {
      key = focus.site.route.key
      index = focus.index
    }
    // A heading stands for its whole route. Across the semantic boundary
    // follow that route even if a neighbouring drawing is closer to centre.
    if (
      detail &&
      !pos.detail &&
      (anchor?.link || (highlight && !anchor && zoomingIn)) &&
      pos.mode === 'explore'
    ) {
      key = anchor?.link ?? pos.key
      index = key === pos.key ? current : (memory.mapViews?.[key]?.step ?? 0)
      intent.current = 'step'
    } else if (detail && !pos.detail && pos.mode === 'practice') {
      intent.current = 'step'
    } else if (!keepRoute && detail && zoomingIn && focus.distance * v.zoom > Math.hypot(w, h) * 0.55) {
      // Deep zoom into the whitespace between two long branches.
      intent.current = 'step'
    }
    if (raw.x !== v.x || raw.y !== v.y || raw.zoom !== v.zoom) void flow.setViewport(v)
    const view = { ...v, w, h }
    prior.current = { cursor: key + '#' + index, view }
    revise((d) => {
      const n = d.network
      if (!n?.open) return
      n.view = view
      n.detail = detail
      if (n.mode === 'explore') focusNetwork(d, key, index)
      else if (detail && !pos.detail && anchor?.link && anchor.link !== n.key)
        focusNetwork(d, anchor.link, memory.mapViews?.[anchor.link]?.step ?? 0)
    })
  }
  function zoomBy(factor: number) {
    if (!flow || !box.current) return
    const v = flow.getViewport()
    const w = box.current.clientWidth / 2,
      h = box.current.clientHeight / 2
    const zoom = clamp(atlasMin, atlasMax, v.zoom * factor)
    const centered = { x: w + ((v.x - w) * zoom) / v.zoom, y: h + ((v.y - h) * zoom) / v.zoom, zoom }
    // Toolbar zoom has no cursor anchor. Keep the route visible when it
    // fits. Wheel and pinch gestures still follow the pointer or fingers.
    let target = centered
    if (highlight && factor > 1) {
      if (!pos.detail && zoom <= sheetLimit) target = keepPaperRoute(centered, site.route.key, w * 2, h * 2)
      else if (pos.detail && nearViewport(site, v, w * 2, h * 2)) {
        // A route can have a large empty centre between branches. Anchor
        // to a real gate, using the nearest one after an intentional pan.
        const gate = site.map.gates[current].box
        const x = site.x + gate.x * site.scale,
          y = site.y + gate.y * site.scale
        const visible = Math.abs(v.x + x * v.zoom - w) < w && Math.abs(v.y + y * v.zoom - h) < h
        const anchor = visible
          ? gate
          : site.map.gates[nearestGate(site, (w - v.x) / v.zoom, (h - v.y) / v.zoom).index].box
        target = {
          zoom,
          x: w - (site.x + anchor.x * site.scale) * zoom,
          y: h - (site.y + anchor.y * site.scale) * zoom,
        }
      }
    }
    const next = restrict(target, w * 2, h * 2)
    void flow.setViewport(next)
    settle(next)
  }
  function reveal(a: Site, b: Box) {
    if (!flow || !box.current) return
    const v = flow.getViewport()
    const w = box.current.clientWidth,
      h = box.current.clientHeight
    const x = v.x + (a.x + b.x * a.scale) * v.zoom,
      y = v.y + (a.y + b.y * a.scale) * v.zoom
    if (
      Math.min(x, w - x) < (b.w * a.scale * v.zoom) / 2 + 5 ||
      Math.min(y, h - y) < (b.h * a.scale * v.zoom) / 2 + 5
    ) {
      const next = { zoom: v.zoom, x: v.x + w / 2 - x, y: v.y + h / 2 - y }
      void flow.setViewport(next)
      save(next, w, h)
    }
  }
  return { box, attach, size, intent, touching, track, settle, reveal, zoomBy }
}
