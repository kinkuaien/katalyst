import { enzyme, mets, paths, reaction } from '../domain/catalog'
import { clean } from '../domain/grading'

const terms: Record<string, [string, string, number, ...string[]]> = {
  glycerol: ['甘油', 'Glycerol', 3],
  glycerolP: ['甘油-3-磷酸', 'Gro3P', 3, '3-磷酸甘油', '甘油磷酸'],
  lac: ['乳酸', 'Lac', 3, 'lactate'],
  bc: ['碳酸氢根', 'HCO₃⁻', 1],
  pgl: ['6-磷酸葡萄糖酸内酯', '6PGL', 6],
  pg: ['6-磷酸葡萄糖酸', '6PG', 6],
  ru: ['核酮糖-5-磷酸', 'Ru5P', 5, '5-磷酸核酮糖'],
  rib: ['核糖-5-磷酸', 'R5P', 5, '5-磷酸核糖'],
  xu: ['木酮糖-5-磷酸', 'Xu5P', 5, 'X5P', '5-磷酸木酮糖'],
  sed: ['景天庚酮糖-7-磷酸', 'S7P', 7, '七碳糖磷酸'],
  ery: ['赤藓糖-4-磷酸', 'E4P', 4],
  g1: ['葡萄糖-1-磷酸', 'G1P', 6, '1-磷酸葡萄糖'],
  udp: ['UDP-葡萄糖', 'UDPG', 6, 'UDPGlc'],
  primer: ['糖原引物', 'Primer', 6],
  chain: ['延长糖链', 'Chain', 6, '直链糖原'],
  branch: ['分支糖原', 'Branch', 6, '糖原'],
  stub: ['单残基分支', 'Stub', 6],
  limit: ['极限糊精', 'Limit', 6],
}
export const molecule = (id: string) =>
  mets[id] ?? {
    zh: terms[id][0],
    short: terms[id][1],
    carbon: terms[id][2],
    aliases: terms[id].slice(3),
    en: '',
  }
function step(
  from: string,
  to: string,
  cat: string,
  flow: string,
  note: string,
  rev = false,
  place = '胞质',
  runs = 1,
) {
  return {
    inputs: from.split(' '),
    outputs: to.split(' '),
    cat: cat.split('/'),
    flow,
    note,
    rev,
    place,
    runs,
  }
}
export type SugarStep = ReturnType<typeof step>
export type Sugar = { steps: SugarStep[]; net: string }
const gly = paths.glycolysis.steps.map((s) => {
  const r = reaction(s),
    e = enzyme(s)
  const aux = (pairs: typeof r.products, skip: string[]) =>
    pairs
      .filter(([k]) => !skip.includes(k))
      .map(([k]) => mets[k].short)
      .join(' + ')
  const flow = [aux(r.reactants, s.inputs), aux(r.products, s.outputs)]
  return step(
    s.inputs.join(' '),
    s.outputs.join(' '),
    [e.zh, e.short, e.en, ...e.aliases].join('/'),
    flow.some(Boolean) ? (!flow[0] ? '生成 ' + flow[1] : flow.join(' → ')) : '无净辅因子变化',
    r.significance,
    r.reversible,
    r.compartment,
    s.runs,
  )
})
const ldh = step(
  'pyr',
  'lac',
  '乳酸脱氢酶/LDH',
  'NADH + H⁺ → NAD⁺',
  '丙酮酸接受还原当量，再生的 NAD⁺ 供糖酵解继续使用。',
  true,
  '胞质',
  2,
)
const pc = step(
  'pyr bc',
  'oaa',
  '丙酮酸羧化酶/PC',
  'ATP → ADP + Pi',
  '生物素携带羧基，乙酰辅酶 A 激活此酶。',
  false,
  '线粒体基质',
)
const reverse = (i: number, flow: string, note: string, runs = 2) => {
  const g = gly[i - 1]
  return step(g.outputs.join(' '), g.inputs.join(' '), g.cat.join('/'), flow, note, true, '胞质', runs)
}
const neo = [
  { ...pc, runs: 2 },
  step(
    'oaa',
    'pep co2',
    '磷酸烯醇式丙酮酸羧激酶/PEPCK',
    'GTP → GDP',
    '先羧化再脱羧以绕过丙酮酸激酶。胞质路线可先经苹果酸转运还原当量。',
    false,
    '胞质或线粒体',
    2,
  ),
  reverse(9, '消耗 H₂O', '烯醇化酶逆向加水。'),
  reverse(8, '磷酸基换位', '磷酸基从 C2 移向 C3。'),
  reverse(7, 'ATP → ADP', '逆向利用 ATP 活化羧基。'),
  reverse(6, 'NADH + H⁺ → NAD⁺ + Pi', '将酰基磷酸还原为醛。'),
  reverse(5, '无净辅因子变化', '只把两份 GAP 中的一份转成 DHAP。', 1),
  reverse(4, '无净辅因子变化', '保留的一份 GAP 和 DHAP 缩合成六碳糖。', 1),
  step(
    'f16bp',
    'f6p',
    '果糖-1,6-二磷酸酶/FBPase-1/FBP1/果糖二磷酸酶',
    'H₂O → Pi',
    '水解 C1 磷酸基，绕过 PFK-1。AMP 和果糖-2,6-二磷酸抑制此酶。',
  ),
  reverse(2, '无净辅因子变化', '酮糖变回醛糖。', 1),
  step(
    'g6p',
    'glc',
    '葡萄糖-6-磷酸酶/G6Pase/G6PC',
    'H₂O → Pi',
    '末步绕过己糖激酶。骨骼肌缺乏此供血糖途径。',
    false,
    '肝或肾 · 内质网',
  ),
]
const pgm = '磷酸葡萄糖变位酶/PGM/葡萄糖磷酸变位酶'
const tkt = '转酮酶/TKT/转酮醇酶'
const debranch = '脱支酶/AGL'
const inMuscle = [...gly, ldh].map((s) => ({ ...s, place: '肌肉 · 胞质' }))
const blood = (id: string, place: string) =>
  step(
    id,
    id,
    '血液运输/血液/转运',
    '无直接 ATP 收支',
    '跨器官运输不改变碳骨架，此步填运输方式。',
    true,
    place,
  )
export const sugars: Record<string, Sugar> = {
  乳酸发酵: { steps: [...gly, ldh], net: '每份葡萄糖生成 2 乳酸，净得 2 ATP，胞质 NADH 净变化为 0。' },
  草酰乙酸补充: { steps: [pc], net: '一份丙酮酸固定一份碳酸氢根，消耗 1 ATP，净补入一份草酰乙酸。' },
  '磷酸戊糖途径 · 氧化阶段': {
    steps: [
      step(
        'g6p',
        'pgl',
        '葡萄糖-6-磷酸脱氢酶/G6PD/G6PDH',
        'NADP⁺ → NADPH + H⁺',
        '第一个 NADPH 在这里产生。NADPH 反馈抑制该限速酶。',
      ),
      step('pgl', 'pg', '6-磷酸葡萄糖酸内酯酶/PGLS/内酯酶/6PGL', '消耗 H₂O', '水解内酯环，六个碳都留下。'),
      step(
        'pg',
        'ru co2',
        '6-磷酸葡萄糖酸脱氢酶/6PGD/PGD/6PGDH',
        'NADP⁺ → NADPH + H⁺',
        '氧化脱羧，原葡萄糖 C1 以二氧化碳释放。',
      ),
    ],
    net: '1 G6P → 1 Ru5P + 1 CO₂，产生 2 NADPH，不直接产生 ATP。',
  },
  '磷酸戊糖途径 · 非氧化阶段': {
    steps: [
      step(
        'ru',
        'rib',
        '核糖-5-磷酸异构酶/RPI/RPIA/磷酸戊糖异构酶',
        '不消耗 ATP',
        '三份 Ru5P 中一份由酮糖变醛糖。',
        true,
      ),
      step(
        'ru',
        'xu',
        '核酮糖-5-磷酸差向异构酶/RPE/磷酸戊糖差向异构酶',
        '不消耗 ATP',
        '另两份在 C3 差向异构化，第二份 Xu5P 留到最后。',
        true,
        '胞质',
        2,
      ),
      step('xu rib', 'gap sed', tkt, '需 TPP', '第一次转移二碳，5 + 5 = 3 + 7。', true),
      step(
        'sed gap',
        'f6p ery',
        '转醛酶/TAL/TALDO1/转醛醇酶',
        '不消耗 ATP',
        '转移三碳，7 + 3 = 6 + 4。第一份 F6P 离开。',
        true,
      ),
      step('xu ery', 'f6p gap', tkt, '需 TPP', '用掉保留的 Xu5P，5 + 4 = 6 + 3。', true),
    ],
    net: '3 Ru5P ⇌ 2 F6P + 1 GAP，共 15 个碳。可逆重排不直接生成 NADPH。',
  },
  糖原合成: {
    steps: [
      { ...gly[0], cat: [...gly[0].cat, '葡萄糖激酶', 'GCK'] },
      step('g6p', 'g1', pgm, '经葡萄糖-1,6-二磷酸', '把磷酸基从 C6 移向 C1。', true),
      step(
        'g1',
        'udp',
        'UDP-葡萄糖焦磷酸化酶/UGP2/UDPG焦磷酸化酶',
        'UTP → PPi',
        '焦磷酸继续水解推动合成，酶促反应本身可逆。',
        true,
      ),
      step(
        'udp',
        'primer',
        '糖原蛋白/Glycogenin/GYG1',
        '释放 UDP',
        '仅新起链时需要。糖原蛋白自糖基化，重复形成短引物。',
      ),
      step(
        'udp',
        'chain',
        '糖原合酶/糖原合成酶/GS/GYS',
        '释放 UDP',
        '已有引物或糖原的非还原端接受葡糖基，形成 α-1,4 键。胰岛素促进合成。',
      ),
      step(
        'chain',
        'branch',
        '分支酶/GBE1/糖原分支酶',
        '链段转移',
        '把末端链段转移到 C6 羟基，形成 α-1,6 键，增加非还原端。',
      ),
    ],
    net: '从游离葡萄糖延长已有糖链，每接入一个残基消耗 1 ATP 和 1 UTP。图中只追踪糖基，起链与分支按需发生。',
  },
  糖原分解: {
    steps: [
      step(
        'branch',
        'g1',
        '糖原磷酸化酶/GP/PYG',
        '消耗 Pi',
        '从非还原端磷解 α-1,4 键，距分支点四个残基时停止，余下极限糊精。',
        true,
      ),
      step(
        'limit',
        'stub',
        debranch + '/转移酶',
        '转移三个残基',
        '脱支酶先移走三个残基，只留一个以 α-1,6 键连接的残基。',
      ),
      step(
        'stub',
        'glc',
        debranch + '/α-1,6-葡萄糖苷酶',
        '消耗 H₂O',
        '脱支酶水解支点，直接释放游离葡萄糖。',
      ),
      step('g1', 'g6p', pgm, '磷酸基换位', '回到磷解主产物。肌肉在这里接入糖酵解。', true),
      neo[10],
    ],
    net: '肝脏路线。多数残基经 G1P 转为 G6P，支点少量直接生成葡萄糖。小球仅代表所追踪的六碳单位。',
  },
  糖异生: { steps: neo, net: '2 丙酮酸 → 1 葡萄糖，消耗 4 ATP、2 GTP、2 NADH。三处不可逆点由四种酶绕行。' },
  甘油代谢: {
    steps: [
      step(
        'glycerol',
        'glycerolP',
        '甘油激酶/GK',
        'ATP → ADP',
        '肝内甘油激酶把甘油活化为甘油-3-磷酸。',
        false,
        '肝 · 胞质',
      ),
      step(
        'glycerolP',
        'dhap',
        '甘油-3-磷酸脱氢酶/GPD1/磷酸甘油脱氢酶',
        'NAD⁺ → NADH + H⁺',
        '胞质酶用 NAD⁺ 接收电子，所得 DHAP 可接入糖异生或糖酵解。',
        true,
        '肝 · 胞质',
      ),
    ],
    net: '每份甘油转为 DHAP 消耗一份 ATP，生成一份 NADH。',
  },
  乳酸循环: {
    steps: [
      ...inMuscle,
      { ...blood('lac', '肌肉 → 肝'), runs: 2 },
      step(
        'lac',
        'pyr',
        '乳酸脱氢酶/LDH',
        'NAD⁺ → NADH + H⁺',
        '为肝糖异生提供还原当量。',
        true,
        '肝 · 胞质',
        2,
      ),
      ...neo.map((s) => ({ ...s, place: '肝 · ' + s.place.replace('肝或肾 · ', '') })),
      blood('glc', '肝 → 肌肉'),
    ],
    net: '每循环一份葡萄糖，肌肉得到 2 ATP，肝消耗 6 个高能磷酸键当量，全身净消耗 4 个。',
  },
}
export function matches(s: SugarStep, answers: string[]) {
  const products = answers[1]?.split(/[+＋、;]/).map(clean) ?? []
  const ok = s.outputs.every((id) => {
    const t = molecule(id)
    const i = products.findIndex(
      (v) => v && [t.zh, t.short, t.en, ...t.aliases].some((a) => clean(a) === v),
    )
    if (i < 0) return false
    products.splice(i, 1)
    return true
  })
  return [
    s.cat.some((a) => clean(a) === clean(answers[0] ?? '')),
    ok && !products.length,
    answers[2] === (s.rev ? '⇌' : '→'),
    answers[3] === String(s.runs),
  ]
}

export const totals: Record<string, [string, number][]> = {
  乳酸发酵: [
    ['每份葡萄糖生成乳酸', 2],
    ['净生成 ATP', 2],
    ['净生成 NADH', 0],
  ],
  草酰乙酸补充: [
    ['每份丙酮酸消耗 ATP', 1],
    ['固定无机碳', 1],
  ],
  '磷酸戊糖途径 · 氧化阶段': [
    ['每份 G6P 生成 NADPH', 2],
    ['释放 CO₂', 1],
    ['生成 ATP', 0],
  ],
  '磷酸戊糖途径 · 非氧化阶段': [
    ['三份 Ru5P 生成 F6P', 2],
    ['生成 GAP', 1],
    ['生成 NADPH', 0],
  ],
  糖原合成: [
    ['从一份游离葡萄糖延长已有糖链消耗 ATP', 1],
    ['消耗 UTP', 1],
  ],
  糖原分解: [
    ['每次磷解释放 G1P', 1],
    ['每个分支点水解释放游离葡萄糖', 1],
    ['上述两步直接消耗 ATP', 0],
  ],
  糖异生: [
    ['两份丙酮酸生成一份葡萄糖消耗 ATP', 4],
    ['消耗 GTP', 2],
    ['消耗 NADH', 2],
  ],
  乳酸循环: [
    ['每份葡萄糖在肌肉净生成 ATP', 2],
    ['肝消耗高能磷酸键当量', 6],
    ['全身净消耗高能磷酸键当量', 4],
  ],
  甘油代谢: [
    ['一份甘油转为 DHAP 消耗 ATP', 1],
    ['生成 NADH', 1],
  ],
}
