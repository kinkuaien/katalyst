import { connections } from '../marks'

// These are reading links, not extra reactions. In particular, identical
// enzyme-bound intermediates in two complexes do not indicate transport.
const preferred: Record<string, string[]> = {
  glc: ['糖酵解', '糖原合成'],
  g6p: ['磷酸戊糖途径 · 氧化阶段', '糖原合成', '糖酵解'],
  f6p: ['磷酸戊糖途径 · 非氧化阶段', '糖酵解'],
  gap: ['糖酵解', '磷酸戊糖途径 · 非氧化阶段'],
  dhap: ['甘油代谢', '甘油-3-磷酸穿梭', '糖酵解'],
  pyr: ['丙酮酸氧化', '糖酵解', '草酰乙酸补充'],
  lac: ['乳酸循环', '乳酸发酵'],
  accoa: ['三羧酸循环', '丙酮酸氧化', '酮体生成'],
  oaa: ['草酰乙酸补充', '糖异生', '三羧酸循环'],
  akg: ['转氨基作用', '三羧酸循环'],
  succoa: ['三羧酸循环', '丙酰辅酶 A 转化'],
  suc: ['琥珀酸呼吸链', '三羧酸循环'],
  fum: ['三羧酸循环', '尿素循环'],
  mal: ['苹果酸-天冬氨酸穿梭', '三羧酸循环'],
  ru: ['磷酸戊糖途径 · 非氧化阶段', '磷酸戊糖途径 · 氧化阶段'],
  rib: ['嘌呤从头合成', '磷酸戊糖途径 · 非氧化阶段'],
  g1: ['糖原合成', '糖原分解'],
  qh2: ['氧化磷酸化', 'NADH 呼吸链'],
  glycerolP: ['甘油-3-磷酸穿梭', '甘油代谢'],
  asp: ['尿素循环', '苹果酸-天冬氨酸穿梭'],
  tag: ['脂肪动员', '脂质消化与吸收'],
  glycerol: ['甘油代谢', '脂肪动员'],
  acyl: ['脂肪酸 β 氧化', '脂肪酸活化与肉碱穿梭'],
  aac: ['酮体生成', '脂肪酸 β 氧化'],
  acac: ['酮体利用', '酮体生成'],
  bhb: ['酮体利用', '酮体生成'],
  氨基酸: ['氨基酸氧化酶脱氨', '蛋白质消化'],
  氨: ['尿素循环', '谷氨酰胺运氨'],
  丙氨酸: ['葡萄糖-丙氨酸循环', '转氨基作用'],
  谷氨酸: ['氧化脱氨基', '转氨基作用'],
  谷氨酰胺: ['谷氨酰胺运氨', '嘌呤从头合成'],
  磷酸核糖焦磷酸: ['嘧啶从头合成', '嘌呤从头合成', '嘌呤补救合成'],
  肌苷酸: ['嘌呤从头合成', 'IMP 生成 AMP', 'IMP 生成 GMP'],
  腺苷酸: ['嘌呤分解 · AMP', 'IMP 生成 AMP'],
  鸟苷酸: ['嘌呤分解 · GMP', 'IMP 生成 GMP'],
  次黄嘌呤: ['嘌呤补救合成', '嘌呤分解 · AMP'],
  鸟嘌呤: ['嘌呤补救合成', '嘌呤分解 · GMP'],
  腺苷: ['嘌呤分解 · AMP', '甲硫氨酸循环'],
  四氢叶酸: ['叶酸活化', '甲硫氨酸循环'],
  亚甲基四氢叶酸: ['胸苷酸合成', '叶酸活化'],
  胸苷酸: ['胸苷酸合成', '嘧啶补救合成'],
  甲基四氢叶酸: ['甲硫氨酸循环', '叶酸活化'],
}
const short: Record<string, string> = {
  '磷酸戊糖途径 · 氧化阶段': '磷酸戊糖 · 氧化',
  '磷酸戊糖途径 · 非氧化阶段': '戊糖 · 非氧化',
  '苹果酸-天冬氨酸穿梭': '苹果酸穿梭',
  脂肪酸活化与肉碱穿梭: '肉碱穿梭',
  '葡萄糖-丙氨酸循环': '丙氨酸循环',
  '甘油-3-磷酸穿梭': '甘油-3-P 穿梭',
}
// Break at the reaction or phase name, leaving space for the link arrow.
export function compactOutlet(label: string) {
  const text = label.includes(' · ')
    ? label.replace(' · ', '\n')
    : label.replace(
        / ?(循环|运氨|从头合成|补救合成|合成|磷酸化|穿梭|呼吸链|补充|脱氨基|脱氨|β 氧化|AMP)$/,
        '\n$1',
      )
  const [top, bottom] = text.split('\n')
  const columns = bottom ? Math.max(top.length, bottom.length + 1) : Math.ceil((top.length + 1) / 2)
  return { text, width: Math.max(58, columns * 13 + 6) }
}

export function outletFor(id: string, home: string, used: Set<string>) {
  const names = preferred[id]
  if (!names) return
  const links = connections(id, '')
  for (const name of names) {
    if (name === home || used.has(name)) continue
    const link = links.find((c) => c.route.name === name)
    if (link) return { id, name, key: link.route.key, step: link.step, label: short[name] ?? name }
  }
}
