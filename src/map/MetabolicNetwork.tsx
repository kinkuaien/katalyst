import { observeCanvas } from './observeCanvas'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { ReactFlow, ViewportPortal, type ReactFlowInstance } from '@xyflow/react'
import { Maximize, Minus, Plus, LocateFixed, ArrowUpRight } from 'lucide-react'
import { routes } from '../data/routes'
import { useApp } from '../ui/context'
import { Icon, ModalBox } from '../ui/Common'
import { NetworkPage } from './NetworkPage'
import { network, pageSize } from './network'

const chapters = [...new Set(routes.map((r) => r.chapter))]
const { width, height } = pageSize
const minimum = 0.07,
  maximum = 3
export function MetabolicNetwork() {
  const { m, path, study } = useApp()
  const [selected, choose] = useState(m.study?.key ?? routes.find((r) => r.full === path.id)!.key)
  const [flow, attach] = useState<ReactFlowInstance>()
  const [zoom, scale] = useState(1)
  const box = useRef<HTMLDivElement>(null)
  const initial = useRef(selected)
  const view = useRef<string | undefined | null>(null)
  const show = useCallback(
    (key?: string, first = false) => {
      const area = box.current
      if (!area || !flow) return
      const w = area.clientWidth,
        h = area.clientHeight
      const target = key && network.labels.find((l) => l.key === key)
      const fit = Math.max(minimum, Math.min((w - 8) / width, (h - 6) / height, maximum))
      // Below this scale the names on a landscape page would be < 7px.
      // Start at the current pathway, while keeping the whole page one tap away.
      // The glucose rail and its energy labels sit to the right of its link.
      const glucose = first && fit < 0.35 && target && target.text === '糖酵解'
      const portrait = glucose && h > w
      const z = first
        ? fit < 0.35
          ? portrait
            ? Math.max(0.7, Math.min(0.84, h / 922))
            : 0.79
          : fit
        : target
          ? Math.min(maximum, Math.max(fit, Math.min(1.45, w / 300, h / 154)))
          : fit
      const center = (v: number, span: number, extent: number) => {
        if (extent * z <= span) return (span - extent * z) / 2
        return Math.min(0, Math.max(span - extent * z, span / 2 - v * z))
      }
      void flow.setViewport({
        x: center(glucose ? 993 : target ? target.x : width / 2, w, width),
        y: center(glucose ? (portrait ? 460 : 185) : target ? target.y : height / 2, h, height),
        zoom: z,
      })
      scale(z)
      view.current = first ? null : key
      if (key) choose(key)
    },
    [flow],
  )
  useLayoutEffect(() => {
    if (!flow || !box.current) return
    return observeCanvas(box.current, () => {
      if (view.current === null) show(initial.current, true)
      else show(view.current)
    })
  }, [flow, show])
  return (
    <ModalBox title="代谢关系总图" extra="network-dialog">
      <div className="network-tools">
        <select aria-label="在总图定位通路" value={selected} onChange={(e) => show(e.target.value)}>
          {chapters.map((ch) => (
            <optgroup key={ch} label={ch}>
              {routes
                .filter((r) => r.chapter === ch)
                .map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <Icon label="定位所选通路" onClick={() => show(selected)}>
          <LocateFixed />
        </Icon>
        <button className="network-go" onClick={() => study(selected)}>
          打开通路
          <ArrowUpRight size={17} />
        </button>
        <span>点金色下划线进入通路，拖动平移，双指或滚轮缩放</span>
        <div className="network-camera">
          <Icon label="缩小总图" onClick={() => void flow?.zoomOut()}>
            <Minus />
          </Icon>
          <output>{Math.round(zoom * 100)}%</output>
          <Icon label="放大总图" onClick={() => void flow?.zoomIn()}>
            <Plus />
          </Icon>
          <button className="network-fit" aria-label="全图 · 总图适配屏幕" onClick={() => show()}>
            <Maximize size={16} />
            全图
          </button>
        </div>
      </div>
      <div className="network-map" ref={box} role="region" aria-label="可缩放的代谢关系图">
        <ReactFlow
          nodes={[]}
          edges={[]}
          minZoom={minimum}
          maxZoom={maximum}
          onInit={attach}
          panOnDrag
          zoomOnPinch
          zoomOnDoubleClick={false}
          onMove={(_, v) => scale(v.zoom)}
          nodesFocusable={false}
          edgesFocusable={false}
          nodesDraggable={false}
          elementsSelectable={false}
          selectionKeyCode={null}
          deleteKeyCode={null}
        >
          <ViewportPortal>
            <NetworkPage selected={selected} open={study} locate={show} />
          </ViewportPortal>
        </ReactFlow>
      </div>
    </ModalBox>
  )
}
