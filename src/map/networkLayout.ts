import type { Viewport } from '@xyflow/react'
import { routes } from '../data/routes'
import { network, pageSize } from './network'
import { planFor } from './plans'
import { arrange } from './plans/geometry'

// Each footprint surrounds its label on the relationship sheet. Coordinates
// are sheet units, not pixels. The local drawings keep their own aspect ratio.
const bounds: Record<string, [number, number, number, number]> = {
  糖原合成: [362, 4, 646, 164],
  糖原分解: [646, 4, 846, 164],
  糖酵解: [846, 4, 1122, 724],
  乳酸发酵: [846, 724, 1070, 928],
  丙酮酸氧化: [818, 928, 1070, 1110],
  三羧酸循环: [794, 1110, 1320, 1500],
  草酰乙酸补充: [1070, 812, 1320, 1110],
  '磷酸戊糖途径 · 氧化阶段': [1122, 4, 1352, 175],
  '磷酸戊糖途径 · 非氧化阶段': [1122, 175, 1352, 339],
  糖异生: [1122, 339, 1516, 812],
  乳酸循环: [618, 552, 846, 928],

  'NADH 呼吸链': [685, 1500, 898, 1668],
  琥珀酸呼吸链: [685, 1668, 898, 1836],
  氧化磷酸化: [898, 1500, 1320, 1836],
  '甘油-3-磷酸穿梭': [300, 688, 456, 924],
  '苹果酸-天冬氨酸穿梭': [456, 688, 618, 978],

  脂质消化与吸收: [4, 4, 300, 369],
  脂肪动员: [4, 369, 300, 600],
  甘油代谢: [300, 532, 618, 688],
  脂肪酸活化与肉碱穿梭: [4, 600, 300, 924],
  '脂肪酸 β 氧化': [4, 924, 454, 1300],
  酮体生成: [454, 978, 794, 1260],
  酮体利用: [454, 1260, 685, 1572],

  氨基酸氧化酶脱氨: [2350, 657, 2556, 808],
  蛋白质消化: [2008, 531, 2180, 704],
  泛素介导的蛋白质降解: [2180, 495, 2350, 704],
  溶酶体降解: [2350, 450, 2556, 657],
  转氨基作用: [1920, 704, 2180, 852],
  氧化脱氨基: [1706, 1124, 2006, 1385],
  联合脱氨基: [1706, 984, 2030, 1124],
  尿素循环: [2030, 1130, 2556, 1600],
  谷氨酰胺运氨: [1910, 852, 2300, 984],
  '葡萄糖-丙氨酸循环': [1320, 812, 1706, 1240],
  'α-酮酸的去路': [2300, 808, 2556, 1130],

  嘌呤从头合成: [1580, 101, 1848, 205],
  'IMP 生成 AMP': [1624, 4, 1848, 101],
  'IMP 生成 GMP': [1848, 4, 2154, 74],
  嘌呤补救合成: [1516, 205, 1910, 288],
  脱氧核苷酸合成: [1670, 288, 1910, 389],
  '嘌呤分解 · AMP': [1848, 74, 2008, 194],
  '嘌呤分解 · GMP': [2008, 74, 2154, 249],
  嘧啶从头合成: [2154, 4, 2556, 248],
  胸苷酸合成: [1670, 389, 1946, 515],
  嘧啶补救合成: [1946, 450, 2180, 531],
  '嘧啶分解 · 尿嘧啶': [2154, 248, 2350, 450],
  '嘧啶分解 · 胸腺嘧啶': [2350, 248, 2556, 450],

  视觉循环: [1650, 1385, 2030, 1615],
  '维生素 D₃ 活化': [1650, 1615, 1904, 1725],
  '维生素 K 与羧化': [1650, 1725, 1904, 1836],
  叶酸活化: [1516, 515, 1790, 660],
  甲硫氨酸循环: [1516, 660, 1920, 812],
  '丙酰辅酶 A 转化': [1320, 1240, 1650, 1500],

  进食后的储能: [300, 164, 604, 346],
  空腹时的血糖维持: [474, 346, 709, 532],
  脂肪动员与酮体供能: [4, 1300, 454, 1836],
}

export const sheetLimit = 1.32
export const detailScale = 0.46
export const atlasMax = 100
export const atlasMin = 0.065
const heading = 18
function place(route: (typeof routes)[number], id: number) {
  const [left, top, right, bottom] = bounds[route.name]
  const map = arrange(planFor(route))
  const link = network.labels.find((l) => l.key === route.key)!
  const width = right - left,
    height = bottom - top
  const scale = Math.min(
    (width - 10) / (map.width - map.x1),
    (height - heading - 6) / (map.height - map.y1),
  )
  const x = (left + right - (map.x1 + map.width) * scale) / 2
  const y = (top + bottom + heading - (map.y1 + map.height) * scale) / 2
  return { route, id, map, link, left, top, right, bottom, width, height, scale, x, y }
}
export type Site = ReturnType<typeof place>
let cache: Site[] | undefined
// Build the plans only on first use. This also keeps the print exporter and
// the standalone maps independent of the interactive atlas.
export function atlas() {
  return (cache ??= routes.map(place))
}
export function siteFor(key: string) {
  return atlas().find((a) => a.route.key === key)!
}
export function toWorld(site: Site, local: Viewport): Viewport {
  const zoom = local.zoom / site.scale
  return { zoom, x: local.x - site.x * zoom, y: local.y - site.y * zoom }
}
export function nearViewport(site: Site, v: Viewport, w: number, h: number, pad = 40) {
  return (
    site.left * v.zoom + v.x < w + pad &&
    site.right * v.zoom + v.x > -pad &&
    site.top * v.zoom + v.y < h + pad &&
    site.bottom * v.zoom + v.y > -pad
  )
}
export function nearestGate(site: Site, x: number, y: number, choices?: number[]) {
  let distance = Infinity,
    index = 0
  site.map.gates.forEach(({ box }, i) => {
    if (choices && !choices.includes(i)) return
    const d = Math.hypot(site.x + box.x * site.scale - x, site.y + box.y * site.scale - y)
    if (d < distance) {
      index = i
      distance = d
    }
  })
  return { index, distance }
}
export function paperView(w: number, h: number, site?: Site, first = false) {
  const { width, height } = pageSize
  const fit = Math.max(atlasMin, Math.min((w - 8) / width, (h - 6) / height, 1))
  const glucose = first && fit < 0.35 && site?.route.name === '糖酵解'
  const portrait = glucose && h > w
  const zoom = first
    ? fit < 0.35
      ? portrait
        ? Math.max(0.7, Math.min(0.84, h / 922))
        : 0.79
      : fit
    : site
      ? Math.min(1.16, Math.max(fit, w / 300))
      : fit
  const center = (c: number, span: number, extent: number) =>
    extent * zoom <= span
      ? (span - extent * zoom) / 2
      : Math.min(0, Math.max(span - extent * zoom, span / 2 - c * zoom))
  return {
    zoom,
    x: center(glucose ? 993 : (site?.link.x ?? width / 2), w, width),
    y: center(glucose ? (portrait ? 460 : 185) : (site?.link.y ?? height / 2), h, height),
  }
}
