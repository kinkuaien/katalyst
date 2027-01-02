import { expand, prefix } from './detail'
import { advanced, expanded, extraTotals, vocabulary } from './advanced'
import { enzyme, mets, paths, reaction } from '../domain/catalog'
import { clean, matchSlots } from '../domain/grading'

const terms: Record<string, [string, string, number, ...string[]]> = {
  cytr: ['还原型细胞色素 c', 'Cyt c(red)', 0, '还原型细胞色素c', 'Cyt c'],
  gradient: ['质子电化学梯度', 'Δp', 0, '质子梯度', '质子动力势'],
  // IDs are shared by saved rounds and the free canvas. Keep the former
  // Chinese forms as valid answers and prefer the wording of lectures 14/16.
  氨基甲酰天冬氨酸: ['氨甲酰天冬氨酸', 'CAsp', 5, '氨基甲酰天冬氨酸', 'N-氨甲酰天冬氨酸'],
  氨基甲酰磷酸: ['氨甲酰磷酸', 'CP', 1, '氨基甲酰磷酸', 'Carbamoyl phosphate'],
  瓜氨酸腺苷酸: ['瓜氨酰腺苷酸','Citrullyl-AMP',0,'瓜氨酸腺苷酸'],
  精氨酸代琥珀酸: ['精氨代琥珀酸','ArgSuc',10,'精氨酸代琥珀酸','精氨琥珀酸','精氨酸琥珀酸','Argininosuccinate'],
  asp: ['天冬氨酸', 'Asp', 4, 'aspartate'],
  tag: ['三酰甘油', 'TAG', 3, 'TG', '甘油三酯'],
  emul: ['乳化脂滴', '乳化脂滴', 3],
  dag: ['二酰甘油', 'DAG', 3, '甘油二酯'],
  mag: ['单酰甘油', 'MAG', 3, '甘油一酯', '2-单酰甘油'],
  cm: ['乳糜微粒', 'CM', 3],
  fa: ['棕榈酸', 'C16', 16],
  acyl: ['棕榈酰辅酶A', 'C16-CoA', 16, '脂酰辅酶A'],
  car: ['棕榈酰肉碱', 'C16-Carn', 16, '脂酰肉碱'],
  enoyl: ['反式烯酰辅酶A', 'Enoyl', 16, '反式Δ²烯酰辅酶A'],
  hydro: ['L-β-羟脂酰辅酶A', 'β-OH', 16],
  keto: ['β-酮脂酰辅酶A', 'β-keto', 16],
  c14: ['肉豆蔻酰辅酶A', 'C14-CoA', 14, '十四碳脂酰辅酶A'],
  acet2: ['乙酰辅酶A', 'Acetyl-CoA', 2, 'AcCoA', '乙酰CoA'],
  aac: ['乙酰乙酰辅酶A', 'AcAc-CoA', 4, '乙酰乙酰CoA'],
  acac: ['乙酰乙酸', 'AcAc', 4],
  hmg: ['羟甲基戊二酰辅酶A', 'HMG-CoA', 6, 'β-羟基-β-甲基戊二酰辅酶A'],
  bhb: ['D-β-羟丁酸', 'BHB', 4, 'β-羟丁酸', 'D-3-羟丁酸'],
  glycerol: ['甘油', 'Glycerol', 3],
  glycerolP: ['3-磷酸甘油', 'Gro3P', 3, '甘油-3-磷酸', '甘油磷酸', 'L-3-磷酸甘油'],
  lac: ['乳酸', 'Lac', 3, 'lactate'],
  bc: ['碳酸氢根', 'HCO₃⁻', 1, 'HCO3', '碳酸氢根离子','Bicarbonate'],
  β氨基异丁酸: ['β-氨基异丁酸', 'BAIBA', 4, 'β氨基异丁酸'],
  β丙氨酸: ['β-丙氨酸', 'β-Ala', 3, 'β丙氨酸'],
  pgl: ['6-磷酸葡萄糖酸内酯', '6PGL', 6],
  pg: ['6-磷酸葡萄糖酸', '6PG', 6],
  '3-酮-6-磷酸葡萄糖酸': ['3-酮-6-磷酸葡萄糖酸', '3-酮-6-磷酸葡萄糖酸', 6],
  ru: ['5-磷酸核酮糖', 'Ru5P', 5, '核酮糖-5-磷酸'],
  核糖: ['核糖', 'Rib', 5, 'Ribose', 'D-核糖'],
  rib: ['5-磷酸核糖', 'R5P', 5, '核糖-5-磷酸'],
  xu: ['5-磷酸木酮糖', 'Xu5P', 5, 'X5P', '木酮糖-5-磷酸'],
  sed: ['景天庚酮糖-7-磷酸', 'S7P', 7, '七碳糖磷酸', '7-磷酸景天庚酮糖'],
  ery: ['4-磷酸赤藓糖', 'E4P', 4, '赤藓糖-4-磷酸'],
  g1: ['1-磷酸葡萄糖', 'G1P', 6, '葡萄糖-1-磷酸'],
  udp: ['UDP-葡萄糖', 'UDPG', 6, 'UDPGlc'],
  primer: ['糖原引物', 'Primer', 6],
  chain: ['延长糖链', 'Chain', 6, '直链糖原'],
  branch: ['分支糖原', 'Branch', 6, '糖原'],
  stub: ['单残基分支', 'Stub', 6],
  limit: ['极限糊精', 'Limit', 6],
}
for (const lesson of Object.values(advanced))
  for (const row of lesson.rows) {
    for (const id of [...row[0].split(' '), ...row[1].split(' ')]) {
      if (!mets[id] && !terms[id]) {
        const [short, ...aliases] = vocabulary[id] ?? [id]
        terms[id] = [id, short, 0, ...aliases]
      }
    }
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
    '果糖-1,6-二磷酸酶-1/FBPase-1/FBP1/果糖二磷酸酶/果糖-1,6-二磷酸酶',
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
const tkt = '转酮醇酶/TKT/转酮酶'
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
const inner = '线粒体内膜'
const third = step(
  'qh2',
  'cytr',
  '复合体 III/复合体3/III/复合体Ⅲ/细胞色素bc1复合体',
  '每对电子向外侧转移 4 H⁺',
  'Q 循环将一份泛醇携带的两个电子分别交给两分子细胞色素 c。图中只追踪电子受体。',
  false,
  inner,
)
const fourth = step(
  'cytr',
  'water',
  '复合体 IV/复合体4/IV/细胞色素c氧化酶',
  '每对电子泵出 2 H⁺',
  '两份还原型细胞色素 c 提供两个电子，半份 O₂ 结合基质质子生成水。泵出的质子另计。',
  false,
  inner,
)
const carrier = step(
  'nadh',
  'qh2',
  '复合体 I/复合体1/I/NADH脱氢酶',
  '每对电子泵出 4 H⁺',
  '电子由 NADH 经 FMN 和铁硫中心交给泛醌。图中只追踪电子流。',
  false,
  inner,
)
const succ = step(
  'suc',
  'qh2',
  '复合体 II/复合体2/II/琥珀酸脱氢酶/SDH',
  '不泵出质子',
  '琥珀酸变为延胡索酸，电子经酶结合的 FAD 和铁硫中心交给泛醌。图中只追踪电子流。',
  false,
  inner,
)
export const membraneNames = ['NADH 呼吸链', '琥珀酸呼吸链', '氧化磷酸化']
const mdh = '苹果酸脱氢酶/MDH'
const ast = '天冬氨酸氨基转移酶/AST/GOT/谷草转氨酶'
const alanine = expanded['葡萄糖-丙氨酸循环']
alanine.steps = [
  ...inMuscle.slice(0, -1),
  ...alanine.steps,
  ...neo.map((s) => ({ ...s, place: '肝 · ' + s.place.replace('肝或肾 · ', '') })),
  blood('glc', '肝 → 肌肉'),
]
expanded['α-酮酸的去路'].steps.push(...neo.slice(1))
export const sugars: Record<string, Sugar> = {
  ...expanded,
  脂质消化与吸收: {
    steps: [
      step(
        'tag',
        'emul',
        '胆汁酸盐/胆盐/乳化',
        '分散脂滴',
        '胆盐帮助乳化，不切断酯键。只追踪甘油骨架。',
        false,
        '小肠腔',
      ),
      step(
        'emul',
        'mag',
        '胰脂肪酶/PNLIP',
        '水解两条酯键',
        '主要水解第 1、3 位，释放两份脂肪酸。',
        false,
        '小肠腔',
      ),
      step(
        'mag',
        'mag',
        '混合胶束/胶束',
        '运送至刷状缘',
        '胆盐形成混合胶束，脂质组分进入上皮细胞，胶束本身并不整体进入。',
        false,
        '刷状缘',
      ),
      step(
        'mag',
        'dag',
        '单酰甘油酰基转移酶/MGAT',
        '引入脂酰基',
        '利用活化的脂酰辅酶 A 再酯化。',
        false,
        '肠上皮',
      ),
      step(
        'dag',
        'tag',
        '二酰甘油酰基转移酶/DGAT',
        '引入脂酰基',
        '完成长链甘油三酯重合成。',
        false,
        '肠上皮',
      ),
      step(
        'tag',
        'cm',
        '微粒体甘油三酯转运蛋白/MTP',
        '装配与输出',
        '与 apoB-48 等组装成乳糜微粒，经淋巴入血。此处填写转运蛋白。',
        false,
        '肠上皮',
      ),
    ],
    net: '追踪一份甘油骨架。典型胰脂肪酶途径释放两份长链脂肪酸，再酯化需补回两个脂酰基。',
  },
  脂肪动员: {
    steps: [
      step(
        'tag',
        'dag',
        '甘油三酯脂肪酶/ATGL/脂肪甘油三酯脂肪酶',
        '释放一份脂肪酸',
        '第一条脂肪酸离开，图中追踪甘油骨架。',
        false,
        '脂肪细胞',
      ),
      step(
        'dag',
        'mag',
        '激素敏感性脂肪酶/HSL',
        '释放一份脂肪酸',
        '儿茶酚胺通过 cAMP 和 PKA 促进动员。',
        false,
        '脂肪细胞',
      ),
      step(
        'mag',
        'glycerol',
        '单酰甘油脂肪酶/MGL/MAGL',
        '释放一份脂肪酸',
        '甘油可供肝利用，脂肪酸在血中主要与白蛋白结合。',
        false,
        '脂肪细胞',
      ),
    ],
    net: '每份甘油三酯水解生成三份脂肪酸和一份甘油。图中仅追踪三个甘油碳。',
  },
  脂肪酸活化与肉碱穿梭: {
    steps: [
      step(
        'fa',
        'acyl',
        '脂酰辅酶A合成酶/ACS/脂酰CoA合成酶',
        'ATP → AMP + PPi',
        '以棕榈酸为例。焦磷酸水解推动活化，代价为两个高能磷酸键当量。',
        false,
        '线粒体外侧',
      ),
      step(
        'acyl',
        'car',
        '肉碱脂酰转移酶I/CPT1/CPTI',
        '释放 CoA',
        '丙二酰辅酶 A 抑制 CPT I，限制长链脂肪酸入线粒体。',
        false,
        '线粒体外膜',
      ),
      step(
        'car',
        'car',
        '肉碱脂酰肉碱转位酶/CACT/转位酶',
        '交换游离肉碱',
        '脂酰肉碱入基质，游离肉碱向外交换。',
        true,
        inner,
      ),
      step(
        'car',
        'acyl',
        '肉碱脂酰转移酶II/CPT2/CPTII',
        '基质 CoA 接收脂酰基',
        '再生脂酰辅酶 A，释放肉碱。只追踪脂酰基。',
        true,
        '内膜基质侧',
      ),
    ],
    net: '一次活化用一分子 ATP，相当于两个高能磷酸键。搬运的是脂酰基。',
  },
  '脂肪酸 β 氧化': {
    steps: [
      step(
        'acyl',
        'enoyl',
        '脂酰辅酶A脱氢酶/ACAD/脂酰CoA脱氢酶/酰基辅酶A脱氢酶',
        'FAD 接收电子',
        '按棕榈酰辅酶 A 的第一轮追踪。α、β 碳间形成反式双键，电子经 ETF 进入泛醌池。',
        false,
        '线粒体基质',
      ),
      step(
        'enoyl',
        'hydro',
        '烯酰辅酶A水合酶/ECH/烯酰CoA水合酶',
        '消耗 H₂O',
        '水加到双键上，β 碳得到羟基。',
        true,
        '线粒体基质',
      ),
      step(
        'hydro',
        'keto',
        'β-羟脂酰辅酶A脱氢酶/HADH/L-β-羟脂酰辅酶A脱氢酶',
        'NAD⁺ → NADH + H⁺',
        '氧化羟基得到 β 酮基。',
        true,
        '线粒体基质',
      ),
      step(
        'keto',
        'accoa c14',
        '硫解酶/β-酮硫解酶/ACAA2/酰基辅酶A乙酰基转移酶/脂酰辅酶A乙酰基转移酶',
        'CoA 参与硫解',
        '在 α、β 碳之间断裂。十四碳链继续下一轮，最后四碳裂成两份乙酰辅酶 A。',
        true,
        '线粒体基质',
      ),
    ],
    net: '逐步题按十六碳饱和链第一轮，每个反应执行一次。总账按全部七轮，得到八份乙酰辅酶 A、七份 NADH 和七份 FADH₂ 当量。',
  },
  酮体生成: {
    steps: [
      step(
        'accoa acet2',
        'aac',
        '硫解酶/ACAT1',
        '释放 CoA',
        '两份二碳乙酰基缩合成四碳。',
        true,
        '肝线粒体',
      ),
      step(
        'aac accoa',
        'hmg',
        '羟甲基戊二酰辅酶A合酶/HMGCS2/HMG-CoA合酶/HMG-CoA合成酶',
        '消耗水，释放 CoA',
        '再接一份乙酰基，线粒体 HMG-CoA 合酶是关键酶。',
        false,
        '肝线粒体',
      ),
      step(
        'hmg',
        'acac accoa',
        '羟甲基戊二酰辅酶A裂解酶/HMGCL/HMG-CoA裂解酶',
        '释放乙酰辅酶 A',
        '六碳裂成四碳和二碳。乙酰乙酸也可自发脱羧产生丙酮。',
        false,
        '肝线粒体',
      ),
      step(
        'acac',
        'bhb',
        'D-β-羟丁酸脱氢酶/BDH1/β-羟丁酸脱氢酶',
        'NADH + H⁺ → NAD⁺',
        'NADH 较高时有利于形成 β-羟丁酸。',
        true,
        '肝线粒体',
      ),
    ],
    net: '生成一份 β-羟丁酸净消耗两份乙酰辅酶 A 和一份 NADH。',
  },
  酮体利用: {
    steps: [
      step(
        'bhb',
        'acac',
        'D-β-羟丁酸脱氢酶/BDH1/β-羟丁酸脱氢酶',
        'NAD⁺ → NADH + H⁺',
        '在肝外组织将 β-羟丁酸氧化为乙酰乙酸。',
        true,
        '肝外线粒体',
      ),
      step(
        'acac',
        'aac',
        '琥珀酰辅酶A转移酶/SCOT/OXCT1',
        '琥珀酰辅酶 A 提供 CoA',
        '生成琥珀酸，主链仅追踪酮体。肝缺少 SCOT。',
        true,
        '肝外线粒体',
      ),
      step(
        'aac',
        'accoa acet2',
        '硫解酶/ACAT1',
        'CoA 参与硫解',
        '填写两份乙酰辅酶 A，用 + 分开。随后进入三羧酸循环。',
        true,
        '肝外线粒体',
      ),
    ],
    net: '每份 β-羟丁酸经 SCOT 路线生成两份乙酰辅酶 A 和一份 NADH。',
  },
  'NADH 呼吸链': {
    steps: [carrier, third, fourth],
    net: '按一对电子计，I、III、IV 分别贡献 4、4、2 个跨膜质子。图示电子传递，非完整配平方程。',
  },
  琥珀酸呼吸链: {
    steps: [succ, third, fourth],
    net: '从 II 进入，绕过 I。每对电子共转移 6 个质子，图示仅追踪电子受体。',
  },
  氧化磷酸化: {
    steps: [
      step(
        'nadh',
        'gradient',
        '呼吸链/电子传递链/ETC',
        '每对电子建立 10 H⁺ 跨膜转移',
        '以 NADH 供电子为例，氧是末端电子受体，I、III、IV 建立跨膜梯度。',
        false,
        inner,
      ),
      step(
        'gradient',
        'atp',
        'ATP合酶/复合体 V/V/ATP合成酶',
        '质子回流，ADP 与 Pi 合成 ATP',
        '质子通过 F₀ 部分驱动旋转，F₁ 催化 ATP 合成。解偶联可让质子绕过合酶。',
        false,
        inner,
      ),
    ],
    net: '以每对电子计，NADH 路线约合 2.5 ATP，琥珀酸路线约合 1.5 ATP。两步表示能量耦联，次数按过程计。',
  },
  '甘油-3-磷酸穿梭': {
    steps: [
      step(
        'dhap',
        'glycerolP',
        '胞质3-磷酸甘油脱氢酶/GPD1/胞质的3-磷酸甘油脱氢酶/胞质甘油-3-磷酸脱氢酶/3-磷酸甘油脱氢酶/甘油-3-磷酸脱氢酶',
        'NADH → NAD⁺',
        '把胞质 NADH 的还原当量交给 DHAP。',
        true,
      ),
      step(
        'glycerolP',
        'dhap',
        '线粒体3-磷酸甘油脱氢酶/GPD2/线粒体甘油-3-磷酸脱氢酶/3-磷酸甘油脱氢酶/甘油-3-磷酸脱氢酶',
        '经 FAD 将 Q 还原为 QH₂',
        '再生 DHAP，电子经泛醌进入复合体 III，绕过复合体 I。',
        false,
        '线粒体内膜外侧',
      ),
    ],
    net: '每份胞质 NADH 把一对电子送入泛醌池，经过 III、IV，共转移 6 个质子。',
  },
  '苹果酸-天冬氨酸穿梭': {
    steps: [
      step('oaa', 'mal', mdh + '/MDH1', 'NADH → NAD⁺', '草酰乙酸不能直接穿过内膜，先还原成苹果酸。', true),
      step(
        'mal',
        'mal',
        '苹果酸-α-酮戊二酸转运体/OGC/苹果酸转运体',
        '与 α-酮戊二酸反向交换',
        '苹果酸进基质，α-酮戊二酸出基质。',
        true,
        inner,
      ),
      step(
        'mal',
        'oaa',
        mdh + '/MDH2',
        'NAD⁺ → NADH',
        '在基质中重新形成 NADH，可将电子送到复合体 I。',
        true,
        '线粒体基质',
      ),
      step(
        'oaa',
        'asp',
        ast + '/GOT2',
        '谷氨酸供氨基',
        '转氨产生天冬氨酸与 α-酮戊二酸，图示四碳主链。',
        true,
        '线粒体基质',
      ),
      step(
        'asp',
        'asp',
        '天冬氨酸-谷氨酸转运体/AGC/天冬氨酸转运体',
        '与谷氨酸及质子交换',
        '天冬氨酸出基质，谷氨酸伴质子入基质。',
        false,
        inner,
      ),
      step(
        'asp',
        'oaa',
        ast + '/GOT1',
        'α-酮戊二酸接受氨基',
        '再生胞质草酰乙酸和谷氨酸，完成四碳骨架循环。',
        true,
      ),
    ],
    net: '一份胞质 NADH 对应一份基质 NADH。转移的是还原当量，主链仅追踪四碳物质。',
  },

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
        '5-磷酸核糖异构酶/RPI/RPIA/磷酸戊糖异构酶/核糖-5-磷酸异构酶',
        '不消耗 ATP',
        '三份五碳糖中，一份变为 5-磷酸核糖。它也可以用于合成核苷酸。',
        true,
      ),
      step(
        'ru',
        'xu',
        '5-磷酸核酮糖差向异构酶/RPE/磷酸戊糖差向异构酶/核酮糖-5-磷酸差向异构酶',
        '不消耗 ATP',
        '另两份在 C3 发生差向异构化。右边一份参与第 3 步，左边一份留到第 5 步。',
        true,
        '胞质',
        2,
      ),
      step('xu rib', 'gap sed', tkt, '需 TPP', '第一次转移二碳，5 + 5 = 3 + 7。', true),
      step(
        'sed gap',
        'f6p ery',
        '转醛醇酶/TAL/TALDO1/转醛酶',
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
        '肝内甘油激酶把甘油转化为 3-磷酸甘油。',
        false,
        '肝 · 胞质',
      ),
      step(
        'glycerolP',
        'dhap',
        '3-磷酸甘油脱氢酶/GPD1/甘油-3-磷酸脱氢酶/磷酸甘油脱氢酶',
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
export function productParts(value = '') {
  return value.replace(/NH[4₄][+＋]/gi, 'NH₄⁺').split(/[+＋、;]/).map((part) => part.trim())
}
export function checkProducts(s: SugarStep, value: string, placed = false) {
  const parts = productParts(value)
  const names = parts.map(clean)
  return matchSlots(
    s.outputs,
    parts,
    (id, i) => {
      const t = molecule(id)
      return !!names[i] && [t.zh, t.short, t.en, ...t.aliases].some((a) => clean(a) === names[i])
    },
    placed,
  )
}
export function matches(s: SugarStep, answers: string[], placedProducts = false) {
  return [
    s.cat.some((a) => clean(a) === clean(answers[0] ?? '')),
    checkProducts(s, answers[1], placedProducts).correct,
    answers[2] === (s.rev ? '⇌' : '→'),
    answers[3] === String(s.runs),
  ]
}

export const totals: Record<string, [string, number][]> = {
  ...extraTotals,
  脂质消化与吸收: [
    ['每份甘油三酯典型胰脂肪酶水解释放脂肪酸', 2],
    ['生成单酰甘油', 1],
  ],
  脂肪动员: [
    ['一份甘油三酯释放脂肪酸', 3],
    ['释放甘油', 1],
  ],
  脂肪酸活化与肉碱穿梭: [
    ['一次活化消耗 ATP 分子数', 1],
    ['高能磷酸键当量', 2],
  ],
  '脂肪酸 β 氧化': [
    ['棕榈酰辅酶 A 全程轮数', 7],
    ['生成乙酰辅酶 A', 8],
    ['生成 NADH', 7],
  ],
  酮体生成: [
    ['生成一份 β-羟丁酸净消耗乙酰辅酶 A', 2],
    ['消耗 NADH', 1],
  ],
  酮体利用: [
    ['每份 β-羟丁酸生成乙酰辅酶 A', 2],
    ['生成 NADH', 1],
  ],

  'NADH 呼吸链': [
    ['每对电子跨膜转移 H⁺', 10],
    ['生成水', 1],
  ],
  琥珀酸呼吸链: [
    ['每对电子跨膜转移 H⁺', 6],
    ['复合体 II 泵出 H⁺', 0],
  ],
  氧化磷酸化: [
    ['NADH 路线每对电子跨膜转移 H⁺', 10],
    ['琥珀酸路线每对电子跨膜转移 H⁺', 6],
  ],
  '甘油-3-磷酸穿梭': [
    ['每份胞质 NADH 还原泛醌的份数', 1],
    ['经 III 与 IV 跨膜转移 H⁺', 6],
  ],
  '苹果酸-天冬氨酸穿梭': [
    ['每份胞质 NADH 对应基质 NADH', 1],
    ['直接跨膜的 NADH 分子数', 0],
  ],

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

terms['丁酰CoA'] = ['丁酰辅酶A', 'C4-CoA', 4, '丁酰CoA']
terms['葡萄糖-1,6-二磷酸'] = ['葡萄糖-1,6-二磷酸', 'G1,6BP', 6]
terms['草酰琥珀酸'] = ['草酰琥珀酸', 'Oxalosuccinate', 6]
terms['柠檬酰CoA'] = ['柠檬酰辅酶A', 'Citryl-CoA', 6, '柠檬酰CoA']
expand(sugars, totals, step, gly)
export const lessonKey = (name: string) => (Object.hasOwn(sugars, prefix + name) ? prefix + name : name)
for (const [name, lesson] of Object.entries(sugars)) {
  if (!name.startsWith(prefix)) continue
  for (const x of lesson.steps)
    for (const id of [...x.inputs, ...x.outputs]) {
      if (!mets[id] && !terms[id]) terms[id] = [id, id, Number(/^C(\d+)/.exec(id)?.[1] ?? 0)]
    }
}
