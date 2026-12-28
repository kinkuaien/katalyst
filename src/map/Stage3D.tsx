import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { molecule } from '../data/sugars'
import { useApp } from '../ui/context'

type Vector = [number, number, number]
type Particle = { p: Vector; r: number; tone: number }
const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v))
const palette = ['#50ffda', '#ffbc64', '#7caaff', '#b197ff', '#94ebff', '#fa88be']
const colors = ['#147568', '#b76519', '#254877', '#593897', '#157ba1', '#a52d64']
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
function sprite(k: number) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 84
  const c = tile.getContext('2d')!
  const g = c.createRadialGradient(29, 25, 1, 42, 42, 39)
  ;['#ffffff', palette[k], colors[k], '#06172d', palette[k]].forEach((color, i) =>
    g.addColorStop([0, 0.25, 0.68, 0.93, 1][i], color),
  )
  c.fillStyle = g
  c.beginPath()
  c.arc(42, 42, 39, 0, 2 * Math.PI)
  c.fill()
  return tile
}
// World space is shared by the moving complexes, the membrane and the camera.
// Symbols encode groups, not atomic coordinates or stoichiometric atom tracing.
function renderer(canvas: HTMLCanvasElement, input: string[], output: string[], place: string) {
  const c = canvas.getContext('2d')!
  const tiles = palette.map((_, i) => sprite(i))
  const membrane = /内膜|外膜|膜间|刷状缘/.test(place)
  const blood = /血液|淋巴/.test(place)
  const electron =
    membrane && /铁硫|还原型|qh2|nadh|半醌|cytr|双核中心|结合型FAD/.test([...input, ...output].join(' '))
  const rotor = membrane && /转动|旋转|松弛态|紧密态|gradient/.test([...input, ...output].join(' '))
  const bg: Particle[] = []
  for (let i = 0; i < (blood ? 0 : 156); i++) {
    const theta = i * 2.39996
    const radius = 1.32 + 0.22 * Math.sin(9 * theta) + 0.1 * Math.cos(3 * theta)
    const angle = 0.37 + ((i % 78) / 77) * (Math.PI - 0.74)
    const depth = 0.43 * Math.sin(theta)
    bg.push({
      p: [radius * Math.cos(angle), (0.84 + depth) * Math.sin(angle) + 0.14, depth - 0.36],
      r: 0.14 + 0.1 * (1 + Math.sin(theta * 7)) * 0.5,
      tone: i % 4 === 0 ? 3 : 2,
    })
  }
  if (membrane)
    for (let x = -12; x <= 12; x++)
      for (let z = -4; z <= 2; z++)
        for (const side of [-1, 1]) {
          if (Math.abs(x) > 5)
            bg.push({
              p: [x * 0.24, 0.45 + side * 0.25 + 0.08 * Math.cos(x), z * 0.3],
              r: 0.103,
              tone: side === 1 ? 2 : 4,
            })
        }
  const cluster = (ids: string[], to: boolean) =>
    ids.flatMap((id, j) => {
      const n = Math.min(16, molecule(id).carbon || 1)
      return Array.from({ length: n }, (_, i) => {
        const theta = (i * 2 * Math.PI) / n
        const chain = n >= 8 || id === '丁酰CoA' || id === 'aac'
        if (chain) {
          const u = (i - (n - 1) / 2) * 0.142
          const p: Vector = [
            u * 0.81 + (j - (ids.length - 1) / 2) * 1.15,
            0.105 * (i % 2 ? 1 : -1) + 0.17 * Math.sin(u * 3),
            u * 0.44,
          ]
          return { p, r: 0.102, tone: to ? 1 : 0 }
        }
        const f = n === 1 ? 0 : n === 2 ? 0.19 : n <= 6 ? 0.29 : 0.44
        const p: Vector = [
          (j - (ids.length - 1) / 2) * 1.08 + f * Math.cos(theta),
          f * Math.sin(theta),
          0.14 * Math.sin(2 * theta + j),
        ]
        return { p, r: n === 1 ? 0.27 : n > 8 ? 0.106 : 0.17, tone: id === 'co2' ? 5 : to ? 1 : 0 }
      })
    })
  const left = cluster(input, false),
    right = cluster(output, true)
  return (t: number, yaw: number, pitch: number, zoom: number) => {
    const w = canvas.width,
      h = canvas.height
    const phase = smooth((t - 0.12) / 0.72),
      move = smooth((t - 0.43) / 0.14)
    const angle = yaw + 0.24 * Math.sin(2 * Math.PI * t),
      a = Math.cos(angle),
      b = Math.sin(angle),
      d = Math.cos(pitch),
      e = Math.sin(pitch)
    const scale = Math.min(w / 4.8, h / 2.97) * zoom
    const project = ([x, y, z]: Vector) => {
      const z1 = z * a - x * b,
        depth = z1 * d + y * e,
        k = (scale * 5.7) / (5.7 - depth)
      return { x: w * 0.5 + (x * a + z * b) * k, y: h * 0.49 + (y * d - z1 * e) * k, k, depth }
    }
    c.clearRect(0, 0, w, h)
    for (let i = 1; i < 96; i++) {
      const u = i * 7.13 + t * 2 * Math.PI,
        point = project([
          4 * Math.sin(i * 12.3) + 0.16 * Math.sin(u),
          2 * Math.sin(i * 9.4) + 0.14 * Math.cos(u),
          1.7 * Math.cos(i * 27),
        ])
      c.globalAlpha = 0.2 + 0.15 * Math.sin(u)
      c.fillStyle = '#81cffa'
      c.beginPath()
      c.arc(point.x, point.y, point.k * 0.012, 0, 7)
      c.fill()
    }
    const light = project([0, 0, 0]),
      r = scale * (0.74 + Math.sin(phase * Math.PI) * 0.6)
    const glow = c.createRadialGradient(light.x, light.y, 0, light.x, light.y, r)
    glow.addColorStop(0, '#88faff')
    glow.addColorStop(1, '#23baf000')
    c.globalAlpha = 0.12 + 0.52 * Math.sin(phase * Math.PI) ** 12
    c.fillStyle = glow
    c.fillRect(0, 0, w, h)
    const particles = bg.map(({ p, r, tone }) => ({
      ...project([p[0] * (1 - 0.095 * Math.sin(phase * Math.PI)), p[1], p[2]]),
      r,
      tone,
      alpha: 0.62,
    }))
    if (blood)
      for (let i = 0; i < 112; i++) {
        const theta = i * 2.4
        const x = 7 * ((i / 112 + t) % 1) - 3.5
        particles.push({
          ...project([x, 1.32 * Math.sin(theta), 1.32 * Math.cos(theta)]),
          r: 0.13 + 0.06 * Math.sin(i),
          tone: 5,
          alpha: 0.48,
        })
      }
    if (rotor)
      for (let i = 0; i < 12; i++) {
        const theta = (i * Math.PI) / 6 + t * Math.PI * 2
        particles.push({
          ...project([Math.cos(theta) * 0.72, 0.36, 0.72 * Math.sin(theta)]),
          r: 0.17,
          tone: i % 3 === 0 ? 1 : 3,
          alpha: 0.94,
        })
      }
    if (electron)
      for (let i = 0; i < 26; i++) {
        const progress = clamp(phase - i * 0.013)
        particles.push({
          ...project([(progress - 0.5) * 2.55, -0.46 + 0.29 * Math.sin(progress * Math.PI * 3), 0.56]),
          r: 0.083 * (1 - i / 26),
          tone: 1,
          alpha: 0.88,
        })
      }
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
      const l = left[i],
        q = right[i]
      const f = (j: number) => (l?.p[j] ?? 0) * (1 - move) + (q?.p[j] ?? 0) * move
      const spin = phase * Math.PI * 2,
        x = f(0),
        z = f(2)
      const p = project([
        (phase - 0.5) * (blood ? 3.4 : 1.87) + x * Math.cos(spin) + z * Math.sin(spin),
        f(1) + (blood ? 0 : -0.52 + 0.53 * Math.sin(phase * Math.PI)),
        z * Math.cos(spin) - x * Math.sin(spin) + 0.19,
      ])
      particles.push({
        ...p,
        r: (l?.r ?? 0) * (1 - move) + (q?.r ?? 0) * move,
        tone: (move < 0.5 ? l : q)?.tone ?? 4,
        alpha: 0.45 + 0.55 * smooth(t * 13) * smooth((1 - t) * 13),
      })
    }
    for (const p of particles.sort((x, y) => x.depth - y.depth)) {
      const size = p.r * p.k
      if (size <= 0) continue
      c.globalAlpha = p.alpha
      c.drawImage(tiles[p.tone], p.x - size, p.y - size, size * 2, size * 2)
    }
    c.globalAlpha = 1
  }
}
export function Stage3D({
  inputs,
  outputs,
  place,
  children,
}: {
  inputs: string[]
  outputs: string[]
  place: string
  children: ReactNode
}) {
  const { m } = useApp()
  const canvas = useRef<HTMLCanvasElement>(null)
  const camera = useRef({ yaw: 0, pitch: 0.19, zoom: 1 })
  const drag = useRef<{ x: number; y: number } | undefined>(undefined)
  const [flat, toggle] = useState(false)
  const [paused, pause] = useState(
    () => m.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [time, seek] = useState(paused ? 0.21 : 0.07)
  const clock = useRef(time)
  const draw = useRef<() => void>(() => {})
  const input = inputs.join(' '),
    output = outputs.join(' ')
  useEffect(() => {
    const el = canvas.current
    if (!el || flat) return
    if (!el.getContext('2d')) {
      toggle(true)
      return
    }
    const render = renderer(el, input.split(' '), output.split(' '), place)
    draw.current = () => {
      const { yaw, pitch, zoom } = camera.current
      render(clock.current, yaw, pitch, zoom)
    }
    const resize = () => {
      const ratio = Math.min(devicePixelRatio, 2)
      el.width = Math.max(1, Math.round(el.clientWidth * ratio))
      el.height = Math.max(1, Math.round(el.clientHeight * ratio))
      draw.current()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()
    return () => ro.disconnect()
  }, [flat, input, output, place])
  useEffect(() => {
    if (paused || flat) return
    let handle = 0,
      last = performance.now(),
      label = 0
    const tick = (now: number) => {
      if (now - last >= 30) {
        clock.current = (clock.current + Math.min(now - last, 80) / 6200) % 1
        last = now
        draw.current()
        if (now - label > 96) {
          label = now
          seek(clock.current)
        }
      }
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [paused, flat])
  function jump(v: number) {
    clock.current = v
    seek(v)
    draw.current()
  }
  const text = (ids: string[]) => ids.map((x) => molecule(x).short).join(' + ')
  return (
    <div className="stage">
      {flat ? (
        children
      ) : (
        <>
          <div className="volume">
            <canvas
              ref={canvas}
              aria-label={text(inputs) + ' 到 ' + text(outputs) + '，拖动旋转视角'}
              onPointerDown={(ev) => {
                ev.currentTarget.setPointerCapture(ev.pointerId)
                drag.current = { x: ev.clientX, y: ev.clientY }
              }}
              onLostPointerCapture={() => {
                drag.current = undefined
              }}
              onPointerMove={(ev) => {
                const start = drag.current
                if (!start) return
                camera.current.yaw += (ev.clientX - start.x) * 0.012
                camera.current.pitch = clamp(
                  camera.current.pitch + (ev.clientY - start.y) * 0.01,
                  -1.15,
                  1.15,
                )
                drag.current = { x: ev.clientX, y: ev.clientY }
                draw.current()
              }}
            />
            <span>
              {time < 0.38 ? '靠近' : time < 0.6 ? '交接' : '离开'} ·{' '}
              {time < 0.5 ? text(inputs) : text(outputs)}
            </span>
            <small>
              {/血液|淋巴/.test(place) ? '循环运输' : /内膜|外膜/.test(place) ? '膜环境' : '三维示意'} ·
              拖动旋转
            </small>
          </div>
          <div className="stage-bar">
            <button aria-label={paused ? '播放动画' : '暂停动画'} onClick={() => pause(!paused)}>
              {paused ? <Play size={17} /> : <Pause size={17} />}
            </button>
            <input
              aria-label="动画进度"
              type="range"
              min={0}
              max={1000}
              value={Math.round(time * 1000)}
              onChange={(ev) => {
                pause(true)
                jump(+ev.target.value / 1000)
              }}
            />
            <button
              aria-label="缩小场景"
              onClick={() => {
                camera.current.zoom = clamp(camera.current.zoom - 0.15, 0.55, 2)
                draw.current()
              }}
            >
              −
            </button>
            <button
              aria-label="放大场景"
              onClick={() => {
                camera.current.zoom = clamp(camera.current.zoom + 0.15, 0.55, 2)
                draw.current()
              }}
            >
              ＋
            </button>
            <button
              aria-label="重置视角"
              onClick={() => {
                camera.current = { yaw: 0, pitch: 0.19, zoom: 1 }
                jump(0.07)
              }}
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </>
      )}
      <button className="dimension" onClick={() => toggle(!flat)}>
        {flat ? '三维动画' : '二维对照'}
      </button>
    </div>
  )
}
