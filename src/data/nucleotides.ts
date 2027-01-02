import type { Lesson, Row } from './advanced'

export const nucleicTerms: Record<string, string[]> = {
  磷酸核糖焦磷酸: ['PRPP', '5-磷酸核糖焦磷酸', '5-磷酸核糖-1-焦磷酸'],
  磷酸核糖胺: ['PRA', '5-磷酸核糖胺'],
  肌苷酸: ['IMP', '次黄嘌呤核苷酸'],
  腺苷酸: ['AMP', '腺嘌呤核苷酸'],
  鸟苷酸: ['GMP', '鸟嘌呤核苷酸'],
  黄苷酸: ['XMP', '黄嘌呤核苷酸'],
  尿苷酸: ['UMP', '尿嘧啶核苷酸'],
  乳清苷酸: ['OMP', '乳清酸核苷酸'],
  腺苷酸代琥珀酸: ['AMP-Suc', '腺苷琥珀酸', '腺苷酸琥珀酸'],
  胸苷酸: ['dTMP', '脱氧胸苷酸'],
  脱氧尿苷酸: ['dUMP'],
  核苷二磷酸: ['NDP'],
  脱氧核苷二磷酸: ['dNDP'],
  脱氧核苷三磷酸: ['dNTP'],
  腺苷: ['Ado'],
  鸟苷: ['Guo'],
  肌苷: ['Ino'],
  次黄嘌呤: ['Hyp'],
  鸟嘌呤: ['Gua'],
  黄嘌呤: ['Xan'],
  尿酸: ['UA'],
  氨基甲酰天冬氨酸: ['CAsp'],
  二氢乳清酸: ['DHO'],
  乳清酸: ['Orotate'],
  胸苷: ['Thd'],
  尿嘧啶: ['Ura'],
  胸腺嘧啶: ['Thy'],
}
const prpp: Row = [
  'rib',
  '磷酸核糖焦磷酸',
  '磷酸核糖焦磷酸激酶/PRPS/磷酸核糖焦磷酸合成酶/PRPP合成酶',
  'ATP → AMP',
  '糖来自磷酸戊糖途径。把焦磷酸基转给核糖的 C1，活化核糖。',
]
// Lesson 16, pp. 97–98 follows water cleavage, not mammalian PNP.
// The classroom figure labels the process broadly. Name the action here
// to distinguish it from removal of phosphate in the preceding step.
const hydrolysis = '核苷水解/核苷酶/核苷水解酶/核苷酸酶'
const oxidation = 'H₂O + O₂ → H₂O₂'
const xo = '黄嘌呤氧化酶/XO/黄嘌呤氧化还原酶/XOR'
const nt = '5′-核苷酸酶/5-核苷酸酶/核苷酸酶/NT5'
const end: Row = ['黄嘌呤', '尿酸', xo, oxidation, '人缺少有功能的尿酸氧化酶，嘌呤降解止于尿酸。']
const ndk = '核苷二磷酸激酶/NDPK'
const thym: Row[] = [
  ['胸苷酸', 'dTDP', '胸苷酸激酶/TMPK/DTYMK', 'ATP → ADP', '从单磷酸变为二磷酸。', '胞质', true],
  ['dTDP', 'dTTP', ndk, 'ATP → ADP', '补上第三个磷酸基，供 DNA 合成。', '胞质', true],
]
function degrade(thymine: boolean): Lesson {
  const base = thymine ? '胸腺嘧啶' : '尿嘧啶',
    mid = '二氢' + base,
    acid = thymine ? 'β氨基异丁酸' : 'β丙氨酸',
    open = 'N-氨基甲酰-' + acid
  return {
    title: '嘧啶分解 · ' + base,
    rows: [
      [
        base,
        mid,
        '二氢嘧啶脱氢酶/DPD/DPYD',
        '消耗 NADPH',
        '先还原嘧啶环的双键，便于下一步开环。',
        '肝 · 胞质',
        true,
      ],
      [mid, open, '二氢嘧啶酶/DPYS', '加水开环', '嘧啶环打开，暂时保留氨基甲酰基。', '肝 · 胞质', true],
      [
        open,
        acid + (thymine ? ' 氨 bc' : ' 氨 co2'),
        'β-脲基丙酸酶/UPB1/β-丙氨酸合酶',
        thymine ? '水解释放 NH₄⁺ 和 HCO₃⁻' : '水解并释放氨与 CO₂',
        thymine ? '水解释放铵和碳酸氢根。保留甲基的四碳骨架还可转氨，形成甲基丙二酸半醛。' : '与嘌呤分解不同，嘧啶环最终打开。填写有机产物、铵和 CO₂。',
        '肝 · 胞质',
      ],
    ],
    summary: thymine
      ? '胸腺嘧啶的五个碳中，四个留在 β-氨基异丁酸，另一个以 HCO₃⁻ 形式释放。'
      : '四碳尿嘧啶留下三碳 β-丙氨酸，另一个碳释放为 CO₂。',
    questions: [
      ['每份碱基留下的 β-氨基酸碳数', thymine ? 4 : 3],
      [thymine ? '释放 HCO₃⁻ 份数' : '释放 CO₂ 份数', 1],
      ['释放氨份数', 1],
    ],
  }
}
export const nucleotides: Lesson[] = [
  {
    title: '嘌呤从头合成',
    summary:
      '从核糖-5-磷酸到 IMP，按人体途径消耗 5 个 ATP，相当于 6 个高能磷酸键。嘌呤环在核糖上逐步搭建。',
    questions: [
      ['从核糖-5-磷酸到 IMP 消耗 ATP 分子数', 5],
      ['高能磷酸键当量', 6],
      ['甲酰四氢叶酸供给的碳原子数', 2],
    ],
    rows: [
      prpp,
      [
        '磷酸核糖焦磷酸',
        '磷酸核糖胺',
        '谷氨酰胺磷酸核糖焦磷酸酰胺转移酶/PPAT/谷氨酰胺PRPP酰胺转移酶',
        '谷氨酰胺提供 N9',
        '承诺步骤。焦磷酸被氨基替代，终产物可反馈抑制。',
      ],
      [
        '磷酸核糖胺',
        'GAR',
        'GAR合成酶/GARS/GART',
        '消耗 ATP，接入甘氨酸',
        '甘氨酸一次提供 C4、C5 和 N7。GAR 是甘氨酰胺核苷酸。',
      ],
      [
        'GAR',
        'FGAR',
        'GAR转甲酰酶/GAR transformylase/GART',
        '甲酰四氢叶酸提供 C8',
        '第一次引入一碳单位。产物是甲酰甘氨酰胺核苷酸。',
      ],
      [
        'FGAR',
        'FGAM',
        'FGAM合成酶/PFAS/FGAMS',
        '消耗 ATP，谷氨酰胺提供 N3',
        '第二个酰胺氮进入，形成甲酰甘氨脒核苷酸。',
      ],
      [
        'FGAM',
        'AIR',
        'AIR合成酶/AIRS/GART',
        'ATP 驱动第一次闭环',
        '先形成五元咪唑环。AIR 是氨基咪唑核苷酸。',
      ],
      [
        'AIR',
        'CAIR',
        'AIR羧化酶/AIRC/PAICS',
        'CO₂ 提供 C6',
        '人体直接羧化，与部分微生物需要额外 ATP 的路径不同。',
      ],
      [
        'CAIR',
        'SAICAR',
        'SAICAR合成酶/SAICARS/PAICS',
        '消耗 ATP，接入天冬氨酸',
        '天冬氨酸贡献未来的 N1，碳骨架随后离开。',
      ],
      [
        'SAICAR',
        'AICAR fum',
        '腺苷酸代琥珀酸裂解酶/ADSL/腺苷酸琥珀酸裂解酶',
        '释放延胡索酸',
        '留下氨基咪唑甲酰胺核苷酸，氮保留在合成主线。',
        '胞质',
        true,
      ],
      [
        'AICAR',
        'FAICAR',
        'AICAR转甲酰酶/ATIC',
        '甲酰四氢叶酸提供 C2',
        '第二次引入一碳单位，为六元环闭合做准备。',
        '胞质',
        true,
      ],
      [
        'FAICAR',
        '肌苷酸',
        'IMP环化水解酶/IMP环化酶/ATIC',
        '第二次闭环',
        '六元环闭合，生成 AMP 和 GMP 的共同前体。',
        '胞质',
        true,
      ],
    ],
  },
  {
    title: 'IMP 生成 AMP',
    rows: [
      [
        '肌苷酸 asp',
        '腺苷酸代琥珀酸',
        '腺苷酸代琥珀酸合成酶/ADSS/腺苷酸琥珀酸合成酶',
        'GTP → GDP + Pi',
        '天冬氨酸提供氨基。合成 A 支路消耗 GTP。',
      ],
      [
        '腺苷酸代琥珀酸',
        '腺苷酸 fum',
        '腺苷酸代琥珀酸裂解酶/ADSL/腺苷酸琥珀酸裂解酶',
        '释放延胡索酸',
        '天冬氨酸氮留在 AMP 的环外氨基。',
        '胞质',
        true,
      ],
    ],
    summary: '一份 IMP 生成一份 AMP，用一份 GTP，产一份延胡索酸。',
    questions: [
      ['消耗 GTP', 1],
      ['直接消耗 ATP', 0],
      ['生成延胡索酸', 1],
    ],
  },
  {
    title: 'IMP 生成 GMP',
    rows: [
      ['肌苷酸', '黄苷酸', '肌苷酸脱氢酶/IMPDH/IMP脱氢酶', 'NAD⁺ → NADH', '先氧化 C2 得到 XMP。'],
      [
        '黄苷酸',
        '鸟苷酸',
        '鸟苷酸合成酶/GMPS/GMP合成酶',
        'ATP → AMP + PPi',
        '谷氨酰胺供氮。与 AMP 支路形成能量交叉使用。',
      ],
    ],
    summary: '消耗一个 ATP 至 AMP，等于两个高能磷酸键当量。',
    questions: [
      ['每份 GMP 消耗 ATP 分子数', 1],
      ['高能磷酸键当量', 2],
      ['生成 NADH', 1],
    ],
  },
  {
    title: '嘌呤补救合成',
    rows: [
      prpp,
      [
        '次黄嘌呤 磷酸核糖焦磷酸',
        '肌苷酸',
        '次黄嘌呤鸟嘌呤磷酸核糖转移酶/HGPRT/HPRT1',
        '释放 PPi',
        '同一酶还可把鸟嘌呤转为 GMP；腺嘌呤由 APRT 转为 AMP。',
      ],
    ],
    summary: '示例从核糖-5-磷酸制备 PRPP，再利用预制碱基，无需从头建环。',
    questions: [
      ['回收一份次黄嘌呤所需 PRPP', 1],
      ['已有 PRPP 时转移反应直接消耗 ATP', 0],
    ],
  },
  {
    title: '脱氧核苷酸合成',
    rows: [
      [
        '核苷二磷酸',
        '脱氧核苷二磷酸',
        '核糖核苷酸还原酶/RNR/RR',
        '还原核糖 2′ 位',
        '电子由硫氧还蛋白或谷氧还蛋白系统提供，最终可来自 NADPH。dATP 对总体活性有负反馈。',
      ],
      [
        '脱氧核苷二磷酸',
        '脱氧核苷三磷酸',
        ndk,
        'ATP → ADP',
        '以 dADP 为例。胸苷酸另需 dUMP 甲基化。',
        '胞质',
        true,
      ],
    ],
    summary: '先在二磷酸水平还原，再补上一个磷酸基。',
    questions: [
      ['被还原底物携带的磷酸基数', 2],
      ['最终 dNTP 的磷酸基数', 3],
    ],
  },
  {
    title: '嘌呤分解 · AMP',
    rows: [
      ['腺苷酸', '腺苷', nt, '水解释放 Pi', '此处先去磷酸。另一分支可先由 AMP 脱氨酶生成 IMP。'],
      ['腺苷', '肌苷', '腺苷脱氨酶/ADA', 'H₂O → NH₃', '脱去腺嘌呤环外氨基。'],
      ['肌苷', '次黄嘌呤 核糖', hydrolysis, '消耗 H₂O', '按第 16 讲第 97–98 页，肌苷水解为次黄嘌呤和核糖。磷酸基已在第 1 步去掉。'],
      ['次黄嘌呤', '黄嘌呤', xo, oxidation, '次黄嘌呤先转化成黄嘌呤，再与鸟嘌呤支路汇合。'],
      end,
    ],
    summary: '黄嘌呤氧化酶先后催化两次氧化，均伴随过氧化氢生成。',
    questions: [
      ['从次黄嘌呤到尿酸的氧化次数', 2],
      ['一份 AMP 最终生成尿酸', 1],
    ],
  },
  {
    title: '嘌呤分解 · GMP',
    rows: [
      ['鸟苷酸', '鸟苷', nt, '水解释放 Pi', '先去掉磷酸基，保留糖苷键。'],
      ['鸟苷', '鸟嘌呤 核糖', hydrolysis, '消耗 H₂O', '按第 16 讲第 97–98 页，先水解释放核糖。鸟嘌呤随后脱氨，顺序与腺苷不同。'],
      ['鸟嘌呤', '黄嘌呤', '鸟嘌呤脱氨酶/GDA', 'H₂O → NH₃', '直接到达黄嘌呤，不需要经过次黄嘌呤。'],
      end,
    ],
    summary: '鸟嘌呤先脱氨，再氧化。',
    questions: [
      ['黄嘌呤到尿酸的氧化次数', 1],
      ['一份 GMP 生成尿酸', 1],
    ],
  },
  {
    title: '嘧啶从头合成',
    rows: [
      [
        '谷氨酰胺 bc',
        '氨基甲酰磷酸',
        '氨基甲酰磷酸合成酶II/CPSII/CPS2/CAD',
        '消耗 2 ATP',
        '胞质 CPS II 使用谷氨酰胺供氮，受 UTP 反馈抑制。',
      ],
      [
        '氨基甲酰磷酸 asp',
        '氨基甲酰天冬氨酸',
        '天冬氨酸氨甲酰转移酶/ATCase/CAD/天冬氨酸氨基甲酰转移酶',
        '释放 Pi',
        '天冬氨酸贡献环上的 N1、C4、C5、C6。',
      ],
      [
        '氨基甲酰天冬氨酸',
        '二氢乳清酸',
        '二氢乳清酸酶/DHOase/CAD',
        '脱水闭环',
        '嘧啶先形成环，尚未接上核糖。',
        '胞质',
        true,
      ],
      [
        '二氢乳清酸',
        '乳清酸',
        '二氢乳清酸脱氢酶/DHODH',
        '泛醌接收电子',
        '这是人体该合成途径中与线粒体内膜相连的一步。',
        '线粒体内膜',
      ],
      [
        '乳清酸 磷酸核糖焦磷酸',
        '乳清苷酸',
        '乳清酸磷酸核糖转移酶/OPRT/UMPS',
        '释放 PPi',
        '在乳清酸上接入磷酸核糖。',
      ],
      ['乳清苷酸', '尿苷酸 co2', '乳清苷酸脱羧酶/OMP脱羧酶/UMPS', '释放 CO₂', '脱去环外羧基得到 UMP。'],
      ['尿苷酸', 'UDP', '尿苷酸激酶/UMP激酶/CMPK1', 'ATP → ADP', '尿苷酸第一次磷酸化。', '胞质', true],
      ['UDP', 'UTP', ndk, 'ATP → ADP', '形成三磷酸核苷。', '胞质', true],
      ['UTP', 'CTP', 'CTP合成酶/CTPS', '谷氨酰胺供氮，消耗 ATP', '将 UTP 环上的羰基转成氨基。'],
    ],
    summary: '先建环、后接核糖。下列消耗按 PRPP 已备好，忽略其合成成本。',
    questions: [
      ['从头形成一份 UMP 直接消耗 ATP', 2],
      ['UMP 到 UTP 消耗 ATP', 2],
      ['UTP 到 CTP 消耗 ATP', 1],
    ],
  },
  {
    title: '胸苷酸合成',
    rows: [
      [
        '脱氧尿苷酸',
        '胸苷酸',
        '胸苷酸合酶/TYMS/TS',
        '亚甲基四氢叶酸 → 二氢叶酸',
        '在 C5 加甲基，一碳单位和还原力都来自亚甲基四氢叶酸。',
      ],
      ...thym,
    ],
    summary: 'dUMP 先变为 dTMP，再经过两步磷酸化。',
    questions: [
      ['每份 dTMP 增加的碳数', 1],
      ['从 dTMP 到 dTTP 追加磷酸基数', 2],
    ],
  },
  {
    title: '嘧啶补救合成',
    rows: [['胸苷', '胸苷酸', '胸苷激酶/TK1/TK', 'ATP → ADP', '直接回收胸苷，不必重建嘧啶环。'], ...thym],
    summary: '以胸苷补救生成 dTTP 为例，各步分别增加一个磷酸基。',
    questions: [
      ['胸苷到 dTMP 消耗 ATP', 1],
      ['胸苷到 dTTP 共增加磷酸基数', 3],
    ],
  },
  degrade(false),
  degrade(true),
]
