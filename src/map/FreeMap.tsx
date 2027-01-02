import { minimumCanvasZoom } from '../domain/types'
import { observeCanvas } from './observeCanvas'
import { prefix, baseName } from '../data/detail'
import { advanced } from '../data/advanced'
import {
  Position,
  ReactFlow,
  Controls,
  MiniMap,
  MarkerType,
  useNodesState,
  type ReactFlowInstance,
  type Node,
  type Edge,
} from '@xyflow/react'
import { MapFullscreen } from './MapFullscreen'
import { useMemo, useState, useEffect, useRef } from 'react'
import { routes } from '../data/routes'
import { planFor } from './plans'
import { canvasLayout } from './plans/canvas'
import { controlPoint, screenInk as ink, changeType, poolMark } from './marks'
import { molecule, sugars } from '../data/sugars'
import { useApp } from '../ui/context'
// Older summaries have their own, shorter step lists and position arrays.
function legacyGraph(name: string) {
  const steps = sugars[name].steps
  const edges: Edge[] = []
  const nodes: Node[] = steps.map((s, i) => {
    const row = Math.floor(i / 3),
      col = row % 2 ? 2 - (i % 3) : i % 3
    const label = (ids: string[]) => ids.map((id) => molecule(id).short).join(' + ')
    const predecessors = new Set<number>()
    for (const id of s.inputs) {
      for (let k = i - 1; k >= 0; k--)
        if (steps[k].outputs.includes(id)) {
          predecessors.add(k)
          break
        }
    }
    if (name === '脂肪动员' || name === '脂质消化与吸收' || name === '脂肪酸活化与肉碱穿梭') {
      predecessors.clear()
      if (i) predecessors.add(i - 1)
    }
    if (name === '糖原合成' && i === 4) predecessors.add(3)
    if (name === '糖原分解' && i === 1) predecessors.add(0)
    if (name === '乳酸循环' && i === 0) predecessors.add(steps.length - 1)
    if (name === '苹果酸-天冬氨酸穿梭' && i === 0) predecessors.add(steps.length - 1)
    if (name.startsWith(prefix)) {
      if (i && !predecessors.size) predecessors.add(i - 1)
      if (baseName(name) === '尿素循环' && s.inputs.includes('鸟氨酸')) predecessors.add(steps.length - 1)
      if (
        i === 0 &&
        ['三羧酸循环', '甲硫氨酸循环', '葡萄糖-丙氨酸循环', '乳酸循环', '视觉循环'].includes(baseName(name))
      )
        predecessors.add(steps.length - 1)
    }
    if (advanced[name] && i > 0 && !predecessors.size) predecessors.add(i - 1)
    if (advanced[name]?.kind === 'cycle' && i === 0 && name !== '尿素循环')
      predecessors.add(steps.length - 1)
    if (name === '尿素循环' && i === 1) predecessors.add(5)
    if (name === '空腹时的血糖维持' && i === 4) predecessors.add(5)
    for (const k of predecessors) {
      edges.push({
        id: k + '-' + i,
        source: String(k),
        target: String(i),
        type: 'smoothstep',
        markerEnd: { type: MarkerType.ArrowClosed, color: ink.base },
        style: { stroke: ink.base, strokeWidth: 2 },
      })
    }
    return {
      id: String(i),
      sourcePosition: i % 3 === 2 ? Position.Bottom : row % 2 ? Position.Left : Position.Right,
      targetPosition: i % 3 === 0 ? Position.Top : row % 2 ? Position.Right : Position.Left,
      position: { x: col * 295, y: row * 228 },
      className:
        'route-node' +
        (baseName(name) === '尿素循环'
          ? s.place.includes('基质')
            ? ' matrix-step'
            : s.place.includes('内膜')
              ? ' exchange-step'
              : ' cyto-step'
          : ''),
      data: {
        label: (
          <>
            <small>
              {i + 1} · {s.place} · ×{s.runs}
            </small>
            <strong>
              {label(s.inputs)} {s.rev ? '⇌' : '→'} {label(s.outputs)}
            </strong>
            <span>{s.cat[0]}</span>
            <small>{s.flow}</small>
          </>
        ),
      },
    }
  })
  return { nodes, edges }
}
function graph(name: string) {
  const route = routes.find((r) => r.key === name)
  if (!route) return legacyGraph(name)
  const plan = planFor(route)
  const { arcs, positions } = canvasLayout(plan)
  function side(i: number, j: number | undefined, defaultSide: Position) {
    if (j === undefined) return defaultSide
    const dx = positions[j].x - positions[i].x,
      dy = positions[j].y - positions[i].y
    return Math.abs(dx) > Math.abs(dy)
      ? dx > 0
        ? Position.Right
        : Position.Left
      : dy > 0
        ? Position.Bottom
        : Position.Top
  }
  const group = (ids: string[]) =>
    ids.map((id, k) => (
      <span key={k}>
        {k ? ' + ' : ''}
        <b className={poolMark(id)}>{molecule(id).short}</b>
      </span>
    ))
  const nodes: Node[] = plan.steps.map((s, i) => {
    const mark = controlPoint(s)
    const matrix = /线粒体|基质/.test(s.place) && !s.place.includes('外膜胞质侧')
    return {
      id: String(i),
      position: positions[i],
      sourcePosition: side(i, arcs.find((a) => a.from === i)?.to, Position.Bottom),
      targetPosition: side(i, arcs.find((a) => a.to === i)?.from, Position.Top),
      className:
        'route-node' + (matrix ? ' matrix-step' : '') + (mark === undefined ? '' : ' control-step'),
      data: {
        label: (
          <>
            <small>
              {i + 1} · {s.place} · ×{s.runs}
            </small>
            <strong>
              {group(s.inputs)} <i>{s.rev ? '⇌' : '→'}</i> {group(s.outputs)}
            </strong>
            <span className="free-enzyme">{s.cat[0]}</span>
            {mark && <span className="free-regulator">{mark}</span>}
            <small className={changeType(s.flow)}>{s.flow}</small>
          </>
        ),
      },
    }
  })
  const edges: Edge[] = arcs.map(({ from, to, kind }) => {
    const color =
      kind === 'signal'
        ? ink.signal
        : kind === 'context'
          ? ink.material
          : kind === 'carrier'
            ? ink.shared
            : ink.base
    return {
      id: from + '-' + to,
      source: String(from),
      target: String(to),
      type: 'smoothstep',
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: 1.9, strokeDasharray: kind === 'material' ? undefined : '6 5' },
    }
  })
  return { nodes, edges }
}

// In this version of React Flow numeric paddings are pixels. Reserve the
// lower controls and the inset on initial fit and on explicit refit.
const canvasFit = { minZoom: minimumCanvasZoom, maxZoom: 1.2, padding: { x: 17, top: 18, bottom: 94 } }
export function FreeMap({
  name,
  visit,
  focus,
  layer,
  pending,
}: {
  name: string
  visit: (i: number) => void
  focus?: number
  pending?: number[]
  layer?: string
}) {
  const { m, revise } = useApp()
  const [generation, reset] = useState(0)
  const layout = useMemo(() => graph(name), [name])
  const [nodes, setNodes, change] = useNodesState(
    layout.nodes.map((node, i) => ({
      ...node,
      position: focus !== undefined ? node.position : (m.coursePositions?.[name]?.[i] ?? node.position),
    })),
  )
  const explore = focus !== undefined
  const stored = explore ? undefined : m.courseViews?.[name]
  const [api, attach] = useState<ReactFlowInstance<Node, Edge>>()
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = wrap.current
    if (!api || !el) return
    if (focus === undefined) {
      let width = el.clientWidth,
        height = el.clientHeight,
        full = false
      return observeCanvas(el, () => {
        const active = el.hasAttribute('data-full-map')
        const w = el.clientWidth,
          h = el.clientHeight
        if ((active || full) && (width !== w || height !== h)) {
          const { x, y, zoom } = api.getViewport()
          void api.setViewport({ x: x + (w - width) / 2, y: y + (h - height) / 2, zoom })
        }
        full = active
        width = w
        height = h
      })
    }
    const center = () => {
      if (!el.clientWidth || !el.clientHeight) return
      const { x, y } = layout.nodes[focus].position
      const cols = Math.min(3, layout.nodes.length)
      const width = (cols - 1) * 295 + 232,
        height = layout.nodes.at(-1)!.position.y + 145
      const zoom = Math.min(
        1.05,
        el.clientWidth >= 680 ? el.clientWidth / (width + 56) : el.clientWidth / 310,
        el.clientHeight / 220,
      )
      const clamp = (center: number, total: number, span: number) => {
        const half = span / (2 * zoom) - 26
        return total <= 2 * half ? total / 2 : Math.max(half, Math.min(center, total - half))
      }
      void api.setCenter(clamp(x + 116, width, el.clientWidth), clamp(y + 72, height, el.clientHeight), {
        zoom,
      })
    }
    return observeCanvas(el, center)
  }, [api, layout, focus])
  return (
    <>
      {!explore && (
        <div className="course-tools free-tools">
          <small>拖动反应调整位置，点按进入分子之旅。虚线表示关联或转接。</small>
          <select
            aria-label="画布定位反应"
            value=""
            onChange={(e) => {
              if (e.target.value === '') return
              const { x, y } = nodes[+e.target.value].position
              void api?.setCenter(x + 116, y + 83, {
                zoom: Math.min(1.2, (wrap.current?.clientWidth ?? 400) / 310),
              })
            }}
          >
            <option disabled value="">
              定位反应
            </option>
            {sugars[name].steps.map((s, i) => (
              <option key={i} value={i}>
                {i + 1} · {s.cat[0]}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              setNodes(layout.nodes)
              revise((d) => {
                if (d.courseViews) delete d.courseViews[name]
                if (d.coursePositions) delete d.coursePositions[name]
              })
              reset(generation + 1)
            }}
          >
            复位
          </button>
          <MapFullscreen target={wrap} />
        </div>
      )}
      <div ref={wrap} className="free-map" data-layer={layer}>
        <ReactFlow
          key={generation}
          onInit={attach}
          nodesDraggable={!explore}
          nodes={
            explore
              ? nodes.map((n, i) => ({
                  ...n,
                  ...(pending?.includes(i)
                    ? {
                        data: {
                          label: (
                            <>
                              <small>第 {i + 1} 步</small>
                              <strong>{i === focus ? '正在重建' : '待填写'}</strong>
                              <span>···</span>
                            </>
                          ),
                        },
                      }
                    : {}),
                  className: n.className + (focus === i ? ' active-step' : ''),
                }))
              : nodes
          }
          edges={layout.edges}
          onNodesChange={change}
          onNodeDragStop={(_, node) =>
            revise((d) => {
              ;(d.coursePositions ??= {})[name] = nodes.map((x) =>
                x.id === node.id ? node.position : x.position,
              )
            })
          }
          nodesConnectable={false}
          deleteKeyCode={null}
          minZoom={canvasFit.minZoom}
          maxZoom={2.5}
          defaultViewport={stored}
          fitView={!explore && !stored}
          fitViewOptions={canvasFit}
          onMoveEnd={
            explore
              ? undefined
              : (_, v) =>
                  revise((d) => {
                    ;(d.courseViews ??= {})[name] = v
                  })
          }
          onNodeClick={(_, node) => visit(Number(node.id))}
        >
          <Controls showInteractive={false} orientation="horizontal" fitViewOptions={canvasFit} />
          <MiniMap
            zoomable
            pannable
            nodeColor="var(--print-meta)"
            bgColor="var(--paper)"
            maskColor="var(--minimap-mask)"
            maskStrokeColor="var(--mint)"
            maskStrokeWidth={1.2}
            style={{ width: 92, height: 64 }}
          />
        </ReactFlow>
      </div>
    </>
  )
}
