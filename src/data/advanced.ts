import { vitamins, integration, integrationTerms } from './integration'
import { nucleotides, nucleicTerms } from './nucleotides'
import type { SugarStep, Sugar } from './sugars'

// The arrow tracks the named main products. Cofactors and omitted side products are explained separately.
export type Row = [string, string, string, string, string, string?, boolean?, number?]
export type Lesson = {
  title: string
  summary: string
  questions: [string, number][]
  rows: Row[]
  kind?: 'signal' | 'process' | 'cycle'
}
export const vocabulary: Record<string, string[]> = {
  ...nucleicTerms,
  ...integrationTerms,
  氨: ['NH₄⁺', '铵', 'NH4', '氨离子'],
  丙氨酸: ['Ala', 'Alanine'],
  谷氨酸: ['Glu', 'Glutamate'],
  谷氨酰胺: ['Gln', 'Glutamine'],
  鸟氨酸: ['Orn'],
  瓜氨酸: ['Citrulline', 'Cit'],
  精氨酸: ['Arg'],
  氨基甲酰磷酸: ['CP', '氨甲酰磷酸', 'Carbamoyl phosphate'],
  精氨酸代琥珀酸: ['ArgSuc', 'Argininosuccinate', '精氨琥珀酸', '精氨酸琥珀酸'],
  尿素: ['Urea'],
  亚氨基戊二酸: ['IM', 'α-亚氨基戊二酸'],
  过氧化氢: ['H₂O₂'],
  亚氨基酸: ['Imino'],
  α酮酸: ['Keto', 'α-酮酸'],
  氨基酸: ['AA'],
  多肽: ['Polypeptide'],
  短肽: ['Peptides'],
  泛素: ['Ub'],
  自噬体: ['Autophagosome'],
}
const plp = '磷酸吡哆醛 PLP 参与'
const alt = '丙氨酸氨基转移酶/ALT/GPT/谷丙转氨酶/丙氨酸转氨酶'
const gdh = '谷氨酸脱氢酶/GDH/GLUD'
const matrix = '肝 · 线粒体基质',
  cyto = '肝 · 胞质'
const trans: Row = [
  '丙氨酸 akg',
  'pyr 谷氨酸',
  alt,
  plp,
  '以丙氨酸为例。氨基归到谷氨酸，原来的三碳骨架变为丙酮酸，没有游离氨产生。',
  '胞质',
  true,
]
const deam: Row = [
  '谷氨酸',
  'akg 氨',
  gdh,
  'NAD(P)⁺ → NAD(P)H',
  '氮以铵释放，α-酮戊二酸又能接受氨基。ADP 促进、GTP 抑制哺乳动物谷氨酸脱氢酶。',
  matrix,
  true,
]
const gs: Row = [
  '谷氨酸 氨',
  '谷氨酰胺',
  '谷氨酰胺合成酶/GS/GLUL',
  'ATP → ADP + Pi',
  '先活化侧链羧基，再结合氨。谷氨酰胺含一个氨基氮和一个酰胺氮。',
  '外周组织 · 胞质',
]
export const nitrogen: Lesson[] = [
  {
    title: '尿素循环',
    kind: 'cycle',
    summary:
      '每合成一份尿素消耗 3 ATP，相当于 4 个高能磷酸键。一个氮来自游离氨，另一个来自天冬氨酸，羰基碳来自碳酸氢根。五个酶促反应加一次跨膜交换。',
    questions: [
      ['每份尿素消耗 ATP 分子数', 3],
      ['高能磷酸键当量', 4],
      ['天冬氨酸直接贡献的氮原子数', 1],
    ],
    rows: [
      [
        '氨 bc',
        '氨基甲酰磷酸',
        '氨基甲酰磷酸合成酶I/CPS1/CPSI/氨甲酰磷酸合成酶I',
        '2 ATP → 2 ADP + Pi',
        '第一份氮进入。N-乙酰谷氨酸是 CPS I 必需的变构激活剂，区别于胞质合成嘧啶的 CPS II。',
        matrix,
      ],
      [
        '氨基甲酰磷酸 鸟氨酸',
        '瓜氨酸',
        '鸟氨酸氨基甲酰转移酶/OTC/鸟氨酸转氨甲酰酶/鸟氨酸氨甲酰转移酶',
        '释放 Pi',
        '氨基甲酰基转给鸟氨酸的侧链氨基。鸟氨酸在环末再生。',
        matrix,
      ],
      [
        '瓜氨酸',
        '瓜氨酸',
        '鸟氨酸转运蛋白/ORNT1/SLC25A15/鸟氨酸瓜氨酸反向转运体',
        '瓜氨酸出，鸟氨酸入',
        '两者在内膜交换。主线填写离开基质的分子，反向输入的鸟氨酸供下一轮使用。',
        '线粒体内膜 → 胞质',
        true,
      ],
      [
        '瓜氨酸 asp',
        '精氨酸代琥珀酸',
        '精氨酸代琥珀酸合成酶/ASS1/ASS/精氨琥珀酸合成酶',
        'ATP → AMP + PPi',
        '天冬氨酸贡献第二份氮。这一步只用一个 ATP，但焦磷酸随后水解，共消耗两个高能磷酸键当量。',
        cyto,
      ],
      [
        '精氨酸代琥珀酸',
        '精氨酸 fum',
        '精氨酸代琥珀酸裂解酶/ASL/精氨琥珀酸裂解酶',
        '释放四碳骨架',
        '天冬氨酸的氮留在精氨酸中，碳骨架成为延胡索酸，可经苹果酸、草酰乙酸再转氨。',
        cyto,
        true,
      ],
      [
        '精氨酸',
        '尿素 鸟氨酸',
        '精氨酸酶/ARG1/Arginase',
        '水解，需 Mn²⁺',
        '释放的尿素携带两份氮。鸟氨酸返回线粒体继续参与下一轮，尿素经血运到肾。',
        cyto,
      ],
    ],
  },
  {
    title: '转氨基作用',
    rows: [trans],
    summary: 'ALT 使一份氨基换到另一个碳骨架上。PLP 与 PMP 在两个半反应间交替。',
    questions: [
      ['一次转氨转移的氨基数', 1],
      ['释放游离氨', 0],
    ],
  },
  {
    title: '氧化脱氨基',
    rows: [
      [
        '谷氨酸',
        '亚氨基戊二酸',
        gdh,
        'NAD(P)⁺ → NAD(P)H',
        '先脱氢形成亚氨基中间体，氮还未离开。',
        matrix,
        true,
      ],
      [
        '亚氨基戊二酸',
        'akg 氨',
        gdh,
        '消耗 H₂O',
        '在同一酶催化过程中水解，产生游离氨和五碳酮酸。',
        matrix,
        true,
      ],
    ],
    summary: '两步是一次 GDH 催化的两个阶段。还原胺化是逆过程。',
    questions: [
      ['每份谷氨酸释放铵', 1],
      ['生成还原型辅酶', 1],
    ],
  },
  {
    title: '联合脱氨基',
    rows: [trans, deam],
    summary: '先用 PLP 把氨基交给谷氨酸，再经 GDH 放出铵。α-酮戊二酸再生，图中略去转运。',
    questions: [
      ['每份丙氨酸释放铵', 1],
      ['净消耗 α-酮戊二酸', 0],
    ],
  },
  {
    title: '氨基酸氧化酶脱氨',
    rows: [
      [
        '氨基酸',
        '亚氨基酸 过氧化氢',
        '氨基酸氧化酶/AAO/DAAO',
        '黄素辅酶把电子交给氧',
        '以 D-氨基酸氧化酶为例，FAD 接受电子后再被氧氧化。',
        '过氧化物酶体',
      ],
      [
        '亚氨基酸',
        'α酮酸 氨',
        '自发水解/非酶水解/水解',
        '消耗 H₂O',
        '亚氨基酸水解放出铵。旁产物过氧化氢可由过氧化氢酶清除。',
        '过氧化物酶体',
      ],
    ],
    summary: '产物为相应酮酸、铵和过氧化氢。此途径与主要的联合脱氨不同。',
    questions: [
      ['每份底物生成过氧化氢', 1],
      ['放出铵', 1],
    ],
  },
  {
    title: '谷氨酰胺运氨',
    rows: [
      gs,
      [
        '谷氨酰胺',
        '谷氨酰胺',
        '血液运输/血液/转运',
        '不直接消耗 ATP',
        '以谷氨酰胺形式携带氮，减少外周游离氨积聚。',
        '外周 → 肝或肾',
        true,
      ],
      [
        '谷氨酰胺',
        '谷氨酸 氨',
        '谷氨酰胺酶/GLS/GLS2',
        '水解酰胺键',
        '酰胺氮释放为铵，另一个氮仍在谷氨酸中。肾可排铵，肝可合成尿素。',
        '肝或肾 · 线粒体',
      ],
    ],
    summary: '固定一份游离氨消耗一份 ATP。谷氨酰胺酶只释放酰胺氮。',
    questions: [
      ['合成一份谷氨酰胺消耗 ATP', 1],
      ['一份谷氨酰胺总氮原子数', 2],
      ['一次酰胺水解释放铵', 1],
    ],
  },
  {
    title: '葡萄糖-丙氨酸循环',
    kind: 'cycle',
    rows: [
      [
        'pyr 谷氨酸',
        '丙氨酸 akg',
        alt,
        plp,
        '肌肉将氮转给丙酮酸。与乳酸循环相比，多携带一份氮。',
        '肌肉 · 胞质',
        true,
        2,
      ],
      [
        '丙氨酸',
        '丙氨酸',
        '血液运输/血液/转运',
        '不直接消耗 ATP',
        '两份丙氨酸带六个碳和两个氮向肝移动。',
        '肌肉 → 肝',
        true,
        2,
      ],
      [
        '丙氨酸 akg',
        'pyr 谷氨酸',
        alt,
        plp,
        '碳骨架用于糖异生，氮可经谷氨酸供给游离氨和天冬氨酸。',
        cyto,
        true,
        2,
      ],
    ],
    summary:
      '按一份葡萄糖往返。两份丙氨酸从肌肉向肝转运两份氮。肝糖异生消耗六个高能磷酸键当量，不含尿素合成。',
    questions: [
      ['每份葡萄糖对应丙氨酸份数', 2],
      ['运至肝的氮原子数', 2],
      ['仅肝糖异生消耗高能磷酸键当量', 6],
    ],
  },
  {
    title: 'α-酮酸的去路',
    rows: [
      [
        'pyr bc',
        'oaa',
        '丙酮酸羧化酶/PC',
        'ATP → ADP + Pi',
        '以丙氨酸脱氨得到的丙酮酸为例，重点追踪生糖去路。其他酮酸也可能氧化供能或重新转氨。',
        matrix,
        false,
        2,
      ],
    ],
    summary: '两份三碳骨架合成一份葡萄糖。亮氨酸和赖氨酸是纯生酮氨基酸，不能照搬这条路线。',
    questions: [
      ['两份丙酮酸经糖异生净生成葡萄糖', 1],
      ['消耗 ATP', 4],
      ['消耗 GTP', 2],
    ],
  },
  {
    title: '蛋白质消化',
    kind: 'process',
    rows: [
      [
        '食物蛋白',
        '变性蛋白',
        '盐酸/胃酸/HCl',
        '酸性环境',
        '展开结构便于水解，变性不等于切断肽键。',
        '胃腔',
      ],
      [
        '变性蛋白',
        '多肽',
        '胃蛋白酶/Pepsin',
        '内切肽键',
        '胃蛋白酶原在低 pH 下活化，产物仍含多个肽键。',
        '胃腔',
      ],
      [
        '多肽',
        '短肽',
        '胰蛋白酶/Trypsin',
        '水解碱性残基后的肽键',
        '以胰蛋白酶为例，肠肽酶先激活胰蛋白酶原，胰蛋白酶再激活其他酶原。',
        '小肠腔',
      ],
      [
        '短肽',
        '氨基酸',
        '肽酶/氨肽酶/二肽酶',
        '从末端或小肽释放残基',
        '刷状缘和肠上皮内的肽酶继续水解，氨基酸进入门静脉。',
        '小肠上皮',
      ],
    ],
    summary: '按一个底物依次经过的阶段作答。直链 n 肽完全水解需断开 n−1 个肽键。',
    questions: [
      ['直链十肽完全水解断开肽键数', 9],
      ['得到氨基酸分子数', 10],
    ],
  },
  {
    title: '泛素介导的蛋白质降解',
    kind: 'process',
    rows: [
      [
        '泛素',
        'E1结合泛素',
        '泛素激活酶/E1',
        'ATP → AMP + PPi',
        '活化泛素末端，形成硫酯键。',
        '胞质或细胞核',
      ],
      ['E1结合泛素', 'E2结合泛素', '泛素结合酶/E2', '转移硫酯键', '将活化的泛素交给 E2。', '胞质或细胞核'],
      [
        'E2结合泛素',
        '多泛素底物',
        '泛素连接酶/E3',
        '底物识别与反复连接',
        '以 K48 链为例，E3 赋予底物选择性，图示合并多次连接。',
        '胞质或细胞核',
      ],
      [
        '多泛素底物',
        '短肽',
        '蛋白酶体/26S蛋白酶体/26S',
        'ATP 参与解折叠',
        '泛素被回收，底物进入蛋白酶体核心被切成短肽。',
        '胞质或细胞核',
      ],
    ],
    summary: 'E1 活化、E2 搬运、E3 识别。用量题仅计算一份泛素的活化。',
    questions: [
      ['活化一份泛素消耗 ATP 分子数', 1],
      ['相当于高能磷酸键数', 2],
    ],
  },
  {
    title: '溶酶体降解',
    kind: 'process',
    rows: [
      ['长寿命蛋白', '自噬体', '自噬/巨自噬', '双层膜包裹', '以巨自噬为例，包裹底物形成自噬体。', '胞质'],
      ['自噬体', '自噬溶酶体', '膜融合/融合', '自噬体与溶酶体融合', '溶酶体提供酸性环境和水解酶。', '胞质'],
      [
        '自噬溶酶体',
        '氨基酸',
        '酸性水解酶/组织蛋白酶',
        '水解肽键',
        '多种蛋白酶协作，释放氨基酸供再利用。',
        '溶酶体',
      ],
    ],
    summary: '追踪蛋白质经巨自噬进入溶酶体的路线。用一个四肽片段计算水解。',
    questions: [
      ['四肽完全水解消耗水分子数', 3],
      ['释放氨基酸数', 4],
    ],
  },
]
export const lessons: Lesson[] = [...nitrogen, ...nucleotides, ...vitamins, ...integration]
export const advanced: Record<string, Lesson> = Object.fromEntries(lessons.map((x) => [x.title, x]))
export const expanded: Record<string, Sugar> = Object.fromEntries(
  lessons.map((l) => [
    l.title,
    {
      net: l.summary,
      steps: l.rows.map(([a, b, c, flow, note, place = '胞质', rev = false, runs = 1]): SugarStep => ({
        inputs: a.split(' '),
        outputs: b.split(' '),
        cat: c.split('/'),
        flow,
        note,
        place,
        rev,
        runs,
      })),
    },
  ]),
)
export const extraTotals = Object.fromEntries(lessons.map((l) => [l.title, l.questions]))
