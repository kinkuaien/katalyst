import type { Sugar, SugarStep } from './sugars'

// New identifiers keep old exams, recall cards and canvas coordinates attached to their original questions.
export const prefix = '逐步 · '
export const baseName = (name: string) => (name.startsWith(prefix) ? name.slice(prefix.length) : name)
type Ledger = [string, number][]
export function expand(
  book: Record<string, Sugar>,
  totals: Record<string, Ledger>,
  s: (
    from: string,
    to: string,
    cat: string,
    flow: string,
    note: string,
    rev?: boolean,
    place?: string,
    runs?: number,
  ) => SugarStep,
  gly: SugarStep[],
) {
  const M = '线粒体基质',
    I = '线粒体内膜',
    C = '胞质'
  const old = (name: string) => book[name].steps
  function add(name: string, steps: SugarStep[], net?: string, ledger?: Ledger) {
    const key = prefix + name
    book[key] = { steps, net: net ?? book[name].net }
    totals[key] = ledger ?? totals[name]
  }
  const at = (steps: SugarStep[], place: string) =>
    steps.map((x) => ({ ...x, place: place + ' · ' + x.place }))
  const twice = (steps: SugarStep[]) => steps.map((x) => ({ ...x, runs: 2 }))
  add('糖酵解', gly, '一分子葡萄糖生成两分子丙酮酸，投资 2 ATP，回收 4 ATP。', [
    ['净得 ATP', 2],
    ['生成 NADH', 2],
    ['生成丙酮酸', 2],
  ])
  function oxidative(keto: string, adduct: string, acyl: string, product: string, enzyme: string) {
    const e = enzyme + '脱氢酶'
    return [
      s(
        keto,
        adduct + ' co2',
        e + ' E1/E1',
        'TPP 稳定脱羧中间体',
        '先释放羧基碳，余下骨架暂时留在 E1。',
        false,
        M,
      ),
      s(
        adduct,
        acyl,
        '二氢硫辛酰基转移酶/E2',
        '硫辛酰臂接收酰基和电子',
        'E1 与 E2 交接，TPP 再生，硫辛酰臂形成硫酯。',
        false,
        M,
      ),
      s(
        acyl,
        product + ' 还原硫辛酰臂',
        '二氢硫辛酰基转移酶/E2',
        '酰基转给 CoA',
        '高能硫酯键得以保留。接下来跟踪载体再生。',
        true,
        M,
      ),
      s(
        '还原硫辛酰臂',
        '还原型E3',
        '二氢硫辛酰胺脱氢酶/E3',
        '硫辛酰臂重新形成二硫键',
        '电子进入 E3，经活性中心二硫键传给结合型 FAD。',
        true,
        M,
      ),
      s(
        '还原型E3',
        'nadh',
        '二氢硫辛酰胺脱氢酶/E3',
        'NAD⁺ 接收还原当量',
        'FAD 再生，NADH 离开复合体。',
        true,
        M,
      ),
    ]
  }
  const pdh = oxidative('pyr', '羟乙基-TPP', '乙酰硫辛酰臂', 'accoa', '丙酮酸')
  add('丙酮酸氧化', pdh, 'E1 脱羧，E2 转酰，E3 再生辅基。主产物在第三步释放。', [
    ['每份丙酮酸生成乙酰 CoA', 1],
    ['释放 CO₂', 1],
    ['生成 NADH', 1],
  ])
  const tca = [
    s('oaa accoa', '柠檬酰CoA', '柠檬酸合酶/CS', '形成碳碳键', '先缩合为六碳硫酯。', false, M),
    s('柠檬酰CoA', 'cit', '柠檬酸合酶/CS', '水解硫酯释放 CoA', '水解推动缩合反应。', false, M),
    s('cit', 'acon', '顺乌头酸酶/ACO/乌头酸酶', '脱水', '形成顺式双键。', true, M),
    s('acon', 'icit', '顺乌头酸酶/ACO/乌头酸酶', '重新加水', '羟基换位，形成可被氧化的仲醇。', true, M),
    s('icit', '草酰琥珀酸', '异柠檬酸脱氢酶/IDH3', 'NAD⁺ → NADH', '氧化先于脱羧。', false, M),
    s(
      '草酰琥珀酸',
      'akg co2',
      '异柠檬酸脱氢酶/IDH3',
      '释放 CO₂',
      '得到五碳骨架，准备第二次氧化脱羧。',
      false,
      M,
    ),
    ...oxidative('akg', '琥珀酸半醛-TPP', '琥珀酰硫辛酰臂', 'succoa', 'α-酮戊二酸'),
    s(
      'succoa',
      'suc',
      '琥珀酰辅酶A合成酶/SCS',
      'GDP + Pi → GTP，释放 CoA',
      '以生成 GTP 的同工酶为例，属于底物水平磷酸化。',
      true,
      M,
    ),
    s(
      'suc',
      'fum',
      '琥珀酸脱氢酶/SDH',
      'FAD 经铁硫中心还原 Q',
      '双键形成，复合体 II 不泵质子。电子支路见琥珀酸呼吸链。',
      true,
      I,
    ),
    s('fum', 'mal', '延胡索酸酶/FH', '加水', '只生成 L 型苹果酸。', true, M),
    s('mal', 'oaa', '苹果酸脱氢酶/MDH', 'NAD⁺ → NADH', '草酰乙酸再生，继续接受乙酰基。', true, M),
  ]
  add('三羧酸循环', tca, '每轮生成 3 NADH、1 QH₂ 和 1 GTP，释放两份 CO₂。辅基再生支线后接回碳骨架。', [
    ['每轮生成 NADH', 3],
    ['生成 QH₂', 1],
    ['释放 CO₂', 2],
  ])
  function carboxylate(substrate: string, product: string, cat: string) {
    return [
      s(
        'bc',
        '羧基生物素',
        cat,
        'ATP → ADP + Pi',
        '碳酸氢根提供无机碳，生物素臂携带活化的羧基。',
        false,
        M,
      ),
      s(
        '羧基生物素 ' + substrate,
        product,
        cat,
        '羧基转移，生物素再生',
        '在第二个活性位点把羧基转到碳骨架。',
        false,
        M,
      ),
    ]
  }
  const pc = carboxylate('pyr', 'oaa', '丙酮酸羧化酶/PC')
  add('草酰乙酸补充', pc)
  const ox = '磷酸戊糖途径 · 氧化阶段'
  add(ox, [
    ...old(ox).slice(0, 2),
    s(
      'pg',
      '3-酮-6-磷酸葡萄糖酸',
      '6-磷酸葡萄糖酸脱氢酶/6PGD',
      'NADP⁺ → NADPH',
      '先氧化第三个碳上的羟基。',
    ),
    s(
      '3-酮-6-磷酸葡萄糖酸',
      'ru co2',
      '6-磷酸葡萄糖酸脱氢酶/6PGD',
      '脱羧生成五碳糖',
      '葡萄糖的第一个碳以 CO₂ 释放。',
    ),
  ])
  const pp = s('焦磷酸', 'pi pi', '无机焦磷酸酶/PPase', 'PPi + H₂O → 2 Pi', '移走焦磷酸，推动上一步向前。')
  const degradation = old('糖原分解')
  const shift = (start: string, end: string) => [
    s(start, '葡萄糖-1,6-二磷酸', '磷酸葡萄糖变位酶/PGM', '酶上的磷酸基转给糖', '形成双磷酸中间体。', true),
    s('葡萄糖-1,6-二磷酸', end, '磷酸葡萄糖变位酶/PGM', '另一端磷酸基回到酶', '酶的磷酸化状态恢复。', true),
  ]
  const breakdown = [...degradation.slice(0, 3), ...shift('g1', 'g6p'), degradation[4]]
  add('糖原分解', breakdown)
  const synth = old('糖原合成')
  const glycogen = [
    synth[0],
    ...shift('g6p', 'g1'),
    { ...synth[2], outputs: ['udp', '焦磷酸'], flow: 'UTP → UDPG + PPi' },
    pp,
    s('udp', '糖基化糖原蛋白', '糖原蛋白/GYG', '释放 UDP', '新起链时第一个葡萄糖接到酪氨酸。'),
    {
      ...synth[3],
      inputs: ['糖基化糖原蛋白', 'udp'],
      note: '再以 UDPG 逐次延长短引物。此处演示一次延长。',
    },
    { ...synth[4], inputs: ['primer', 'udp'] },
    synth[5],
  ]
  add('糖原合成', glycogen)
  const glu = old('糖异生')
  const malate = twice([
    s('oaa', 'mal', '苹果酸脱氢酶/MDH2', 'NADH → NAD⁺', '草酰乙酸不能直接穿内膜。', true, M),
    s('mal', 'mal', '苹果酸-α-酮戊二酸转运体/OGC', '苹果酸外运', '以苹果酸形式带出还原当量。', true, I),
    s('mal', 'oaa', '苹果酸脱氢酶/MDH1', 'NAD⁺ → NADH', '还原当量供后面的 GAP 生成。', true),
  ])
  const importPyr = twice([
    s('pyr', 'pyr', '丙酮酸载体/MPC', '丙酮酸进入基质', '羧化酶位于线粒体内。', false, I),
  ])
  const neo = [...importPyr, ...twice(pc), ...malate, { ...glu[1], place: C }, ...glu.slice(2)]
  add('糖异生', neo)
  const cori = old('乳酸循环')
  const fromLactate = [
    cori[12],
    ...importPyr,
    ...twice(pc),
    { ...glu[1], place: M },
    s(
      'pep',
      'pep',
      'PEP转运',
      'PEP 离开基质',
      '乳酸氧化已提供胞质 NADH，这里演示线粒体 PEPCK 路线。',
      false,
      I,
      2,
    ),
    ...glu.slice(2),
  ]
  add('乳酸循环', [...cori.slice(0, 12), ...at(fromLactate, '肝'), cori[24]])
  const e = (a: string, b: string, c: string, f: string, n: string) => s(a, b, c, f, n, false, I)
  const qcycle = [
    e(
      'qh2',
      '还原型Rieske中心 还原型bL',
      '复合体III/III',
      'Qo 氧化 QH₂，向膜间隙放 2 H⁺',
      '第一轮分流。高电位支路去 c₁，低电位支路去 bH。',
    ),
    e(
      '还原型Rieske中心',
      '还原型c₁',
      '复合体III/III',
      '铁硫中心传递一个电子',
      '高电位支路向细胞色素 c₁ 供电子。',
    ),
    e('还原型c₁', 'cytr', '复合体III/III', '还原第一份 Cyt c', '每个细胞色素 c 只带一个电子。'),
    e('还原型bL', '还原型bH', '复合体III/III', '电子穿过膜内的血红素', '回到低电位支路。'),
    e('还原型bH', '半醌', '复合体III/III', 'Qi 位点的 Q 接受一个电子', '半醌留在 Qi 等待下一轮。'),
    e('qh2', '还原型Rieske中心 还原型bL', '复合体III/III', '第二轮 Qo 再释放 2 H⁺', '使用池中另一份泛醇。'),
    e('还原型Rieske中心', '还原型c₁', '复合体III/III', '再次还原 c₁', '高电位支路重复。'),
    e('还原型c₁', 'cytr', '复合体III/III', '还原第二份 Cyt c', '两份 Cyt c 把电子交给复合体 IV。'),
    e('还原型bL', '还原型bH', '复合体III/III', '第二个低电位电子传至 bH', '与第一轮保留的半醌配对。'),
    e('还原型bH 半醌', 'qh2', '复合体III/III', 'Qi 摄取基质侧 2 H⁺', '再生一份 QH₂。两轮净消耗一份 QH₂。'),
    ...twice([
      e('cytr', '还原型CuA', '复合体IV/IV', 'Cyt c 交出一个电子', '从膜间隙侧进入铜中心。'),
      e('还原型CuA', '还原型血红素a', '复合体IV/IV', 'CuA → 血红素 a', '沿着蛋白内部传递。'),
      e('还原型血红素a', '双核中心电子', '复合体IV/IV', '电子进入 a₃-CuB', '氧在双核中心被还原。'),
    ]),
    e(
      '双核中心电子 双核中心电子',
      'water',
      '复合体IV/IV',
      '每对电子泵出 2 H⁺',
      '按半个 O₂ 折算生成一份水，完整还原一分子氧需四电子。',
    ),
  ]
  const chain = [
    e('nadh', '还原型FMN', '复合体I/I', 'NADH → NAD⁺', 'FMN 接收两个电子。'),
    e('还原型FMN', '还原型铁硫中心', '复合体I/I', '逐个传给铁硫中心', '沿铁硫簇到达末端 N2。'),
    e('还原型铁硫中心', 'qh2', '复合体I/I', 'Q 还原，复合体 I 共泵出 4 H⁺', '还原的泛醇在膜中扩散。'),
    ...qcycle,
  ]
  add('NADH 呼吸链', chain)
  add('琥珀酸呼吸链', [
    e('suc', 'fum 结合型FADH₂', '复合体II/SDH', 'FAD 接收电子', '琥珀酸氧化，跟踪结合型辅基。'),
    e('结合型FADH₂', '还原型铁硫中心', '复合体II/II', '还原铁硫簇', 'FAD 留在酶上。'),
    e('还原型铁硫中心', 'qh2', '复合体II/II', '还原 Q，不泵质子', '绕过复合体 I。'),
    ...qcycle,
  ])
  add('氧化磷酸化', [
    ...chain,
    e('gradient', '转动的c环', 'ATP合酶/Fo', '质子沿 Fo 返回基质', '梯度来自前面的 I、III 和 IV。'),
    e('转动的c环', '旋转的γ轴', 'ATP合酶/Fo', '转矩传至 F₁', '偏心的中央轴改变 β 亚基构象。'),
    e('adp pi', '松弛态底物', 'ATP合酶/F1', 'L 态结合 ADP 和 Pi', '追踪一个催化位点。'),
    e('松弛态底物', '紧密态ATP', 'ATP合酶/F1', 'T 态形成 ATP', 'ATP 仍留在位点中。'),
    e(
      '紧密态ATP',
      'atp',
      'ATP合酶/F1',
      'O 态释放 ATP',
      '位点重新开放。计数按一次位点转换，非每 NADH 恰好一份 ATP。',
    ),
  ])
  const shuttle = '甘油-3-磷酸穿梭'
  add(shuttle, [
    old(shuttle)[0],
    e('glycerolP', 'dhap 结合型FADH₂', old(shuttle)[1].cat.join('/'), 'FAD 接收电子', 'DHAP 返回胞质侧。'),
    e('结合型FADH₂', 'qh2', old(shuttle)[1].cat.join('/'), 'Q 得电子', '绕过复合体 I，从泛醌池接入。'),
  ])
  const gut = '小肠腔',
    enter = '小肠上皮',
    digest = old('脂质消化与吸收')
  add('脂质消化与吸收', [
    digest[0],
    s('emul', 'dag 脂肪酸', '胰脂肪酶/肠道脂肪酶', '水解第一个外侧酯键', '先释放一份游离脂肪酸。', false, gut),
    s('dag', 'mag 脂肪酸', '胰脂肪酶/肠道脂肪酶', '水解另一外侧酯键', '主要保留 2-单酰甘油。', false, gut),
    s('mag 脂肪酸', '混合胶束', '胆汁酸盐/胆盐', '增溶脂解产物', '胶束将脂质送到刷状缘。', false, gut),
    s('混合胶束', 'mag 脂肪酸', '刷状缘摄取', '脂质进入上皮细胞', '胆汁盐留在肠腔。', false, enter),
    s(
      '脂肪酸',
      '长链脂酰CoA',
      '脂酰辅酶A合成酶',
      'ATP → AMP + PPi',
      '为两个酰化位点分别提供酰基。',
      false,
      enter,
      2,
    ),
    ...digest.slice(3, 5).map((x) => ({ ...x, inputs: [...x.inputs, '长链脂酰CoA'] })),
    digest[5],
    s('cm', '淋巴乳糜微粒', '胞吐', '经乳糜管进入淋巴', '长链脂质经胸导管入血。', false, enter),
    s('淋巴乳糜微粒', '循环乳糜微粒', '胸导管', '淋巴回流入血', '在静脉角入血。', false, '淋巴系统'),
  ])
  const ketone = old('酮体利用')
  const oxidizeKetone = [...ketone, ...twice(tca)]
  add(
    '酮体利用',
    oxidizeKetone,
    '先把一份 β-羟丁酸转为两份乙酰 CoA，再各走一轮三羧酸循环。注意区分酮体活化和后续氧化的收支。',
  )
  totals[prefix + '酮体利用'] = [
    ['每份 β-羟丁酸生成乙酰 CoA', 2],
    ['至乙酰 CoA 为止生成 NADH', 1],
    ['两份乙酰 CoA 经循环再得 NADH', 6],
  ]
  const car = '脂肪酸活化与肉碱穿梭',
    ac = '脂酰辅酶A合成酶/ACS'
  const activate = [
    s(
      'fa',
      '棕榈酰AMP 焦磷酸',
      ac,
      'ATP 裂解，形成脂酰腺苷酸',
      '消耗一分子 ATP。',
      false,
      '线粒体外膜胞质侧',
    ),
    s('棕榈酰AMP', 'acyl', ac, 'CoA 取代 AMP', '形成高能硫酯。', false, '线粒体外膜胞质侧'),
    pp,
    ...old(car).slice(1),
  ]
  add(car, activate)
  const beta = '脂肪酸 β 氧化'
  const rounds = Array.from({ length: 7 }, (_, i) => {
    const n = 16 - i * 2
    const acyl = (k: number) =>
      k === 16 ? 'acyl' : k === 14 ? 'c14' : k === 4 ? '丁酰CoA' : 'C' + k + '脂酰CoA'
    const ids = [
      acyl(n),
      'C' + n + '反式烯酰CoA',
      'C' + n + '羟脂酰CoA',
      n === 4 ? 'aac' : 'C' + n + '酮脂酰CoA',
    ]
    return old(beta).map((x, j) => ({
      ...x,
      inputs: [ids[j]],
      outputs: j < 3 ? [ids[j + 1]] : ['accoa', n === 4 ? 'acet2' : acyl(n - 2)],
      place: M + ' · 第 ' + (i + 1) + ' 轮',
      note:
        j === 0
          ? 'α 与 β 碳间形成反式双键，电子经 ETF 传给泛醌。'
          : j !== 3
            ? x.note
            : n === 4
              ? '四碳硫解为两份乙酰 CoA。'
              : '移去二碳，剩余 ' + (n - 2) + ' 碳进入下一轮。',
    }))
  }).flat()
  add(beta, rounds, '棕榈酰 CoA 七轮共得到 8 乙酰 CoA、7 NADH 和 7 FADH₂ 当量。')
  const lipolysis = old('脂肪动员').map((x) => ({ ...x, outputs: [...x.outputs, '脂肪酸'] }))
  add('脂肪动员', lipolysis, '每次水解释放一条脂肪酸，最终余下甘油。')
  const aa = '氨基酸氧化酶脱氨'
  add(aa, [
    s(
      '氨基酸',
      '亚氨基酸 还原型黄素',
      '氨基酸氧化酶/AAO/DAAO/D-氨基酸氧化酶',
      '黄素接受还原当量',
      '先生成亚氨基酸。',
      false,
      '过氧化物酶体示例',
    ),
    s(
      '还原型黄素',
      '过氧化氢',
      '氨基酸氧化酶/AAO/DAAO/D-氨基酸氧化酶',
      '氧接受电子',
      '再生氧化型黄素。',
      false,
      '过氧化物酶体示例',
    ),
    old(aa)[1],
  ])
  const digestP = old('蛋白质消化')
  add('蛋白质消化', [
    digestP[0],
    s(
      '胃蛋白酶原',
      '胃蛋白酶',
      '酸激活',
      '低 pH 下切除前肽',
      '已形成的胃蛋白酶还能激活更多酶原。',
      false,
      '胃',
    ),
    digestP[1],
    s('胰蛋白酶原', '胰蛋白酶', '肠肽酶', '有限蛋白水解', '刷状缘启动胰酶级联。', false, gut),
    s(
      '糜蛋白酶原',
      '糜蛋白酶',
      '胰蛋白酶',
      '切开酶原启动活化',
      '回到蛋白底物，几种胰酶协同作用。',
      false,
      gut,
    ),
    digestP[2],
    s('短肽', '二三肽', '刷状缘肽酶', '继续切开肽键', '选取二肽和三肽吸收支路。', false, gut),
    s('二三肽', '胞内小肽', 'PEPT1', '与 H⁺ 同向转运', '二三肽进入肠上皮。', false, enter),
    s('胞内小肽', '氨基酸', '胞内肽酶', '水解剩余肽键', '游离氨基酸可经基底侧入血。', false, enter),
    s('氨基酸', '门静脉氨基酸', '基底侧氨基酸转运体', '离开肠上皮', '经门静脉到达肝脏。', false, enter),
  ])
  const ub = '泛素介导的蛋白质降解'
  const attach = [
    s('泛素', '泛素腺苷酸', '泛素激活酶/E1', 'ATP → PPi，形成 Ub-AMP', '活化泛素 C 末端。'),
    s('泛素腺苷酸', 'E1结合泛素', '泛素激活酶/E1', '释放 AMP', '形成 E1 硫酯。'),
    old(ub)[1],
  ]
  add(ub, [
    ...['单泛素底物', '双泛素底物', '三泛素底物', '多泛素底物'].flatMap((to, i, arr) => [
      ...attach,
      s(
        'E2结合泛素 ' + (i ? arr[i - 1] : '靶蛋白'),
        to,
        '泛素连接酶/E3',
        '形成异肽键',
        i
          ? '第 ' + (i + 1) + ' 份泛素连到前一份的 Lys48。'
          : '以 RING 型 E3 为例，第一份泛素接到底物赖氨酸。',
      ),
    ]),
    s('多泛素底物', '被识别底物', '19S调节颗粒', '识别 K48 链', '以四泛素链为例。'),
    s('被识别底物', '去泛素底物 泛素链', '去泛素酶', '断开底物与泛素链', '泛素可回收。'),
    s('去泛素底物', '展开的肽链', '19S调节颗粒', 'ATP 水解驱动解折叠', '展开并转入核心。'),
    s('展开的肽链', '短肽', '20S核心颗粒', '肽键水解', '催化中心位于核心内部。'),
    s('短肽', '氨基酸', '胞质肽酶', '水解短肽', '氨基酸可重新利用。'),
  ])
  const ly = '溶酶体降解'
  add(ly, [
    s('长寿命蛋白', '隔离膜包裹物', '隔离膜延伸', '膜包裹货物', '巨自噬由隔离膜扩展开始。'),
    s('隔离膜包裹物', '自噬体', '隔离膜封闭', '双层膜闭合', '形成独立囊泡。'),
    old(ly)[1],
    s('自噬溶酶体', '短肽', '组织蛋白酶', '酸性环境下水解', '蛋白质先被切成小肽。', false, '溶酶体'),
    s('短肽', '氨基酸', '肽酶', '继续水解', '氨基酸可转运回胞质。', false, '溶酶体'),
  ])
  const alt = '丙氨酸氨基转移酶/ALT/GPT'
  const trans = [
    s('丙氨酸', 'pyr PMP', alt, 'PLP → PMP', '磷酸吡哆醛先接收氨基，无游离氨释放。', true),
    s('PMP akg', '谷氨酸', alt, 'PMP → PLP', 'α-酮戊二酸接收氨基，辅酶再生。', true),
  ]
  add('转氨基作用', trans)
  add(
    '联合脱氨基',
    [
      ...at(trans, '肝'),
      s('谷氨酸', '谷氨酸', '谷氨酸载体', '谷氨酸进入基质', '氧化脱氨由基质中的 GDH 催化。', false, I),
      ...old('氧化脱氨基'),
    ],
    '转氨汇聚氮，氧化脱氨释放铵并再生 α-酮戊二酸。',
  )
  function cps(urea: boolean) {
    const cat = urea ? '氨甲酰磷酸合成酶I/CPS1/CPSI/氨基甲酰磷酸合成酶I/氨甲酰磷酸合成酶Ⅰ' : '氨甲酰磷酸合成酶II/CPS2/CPSII/氨基甲酰磷酸合成酶II/氨甲酰磷酸合成酶Ⅱ',
      place = urea ? M : C
    return [
      s('bc', '羧基磷酸', cat, '第一份 ATP → ADP', '先活化碳酸氢根。', false, place),
      s(
        '羧基磷酸 氨',
        '氨基甲酸',
        cat,
        '释放 Pi',
        urea ? '氮来自游离氨。' : '氨由谷氨酰胺酶结构域提供。',
        false,
        place,
      ),
      s(
        '氨基甲酸',
        '氨基甲酰磷酸',
        cat,
        '第二份 ATP → ADP',
        '再次磷酸化，准备转移氨基甲酰基。',
        false,
        place,
      ),
    ]
  }
  const u = old('尿素循环'),
    ass = '精氨代琥珀酸合成酶/ASS1/ASS/精氨酸代琥珀酸合成酶/精氨琥珀酸合成酶'
  add(
    '尿素循环',
    [
      ...cps(true),
      u[1],
      u[2],
      s('瓜氨酸', '瓜氨酸腺苷酸 焦磷酸', ass, 'ATP 裂解生成 PPi', '先活化瓜氨酸。'),
      s('瓜氨酸腺苷酸 asp', '精氨酸代琥珀酸', ass, '释放 AMP', '天冬氨酸贡献第二个氮。'),
      pp,
      u[4],
      u[5],
    ],
    '五个酶促反应拆为分步机制，另列瓜氨酸与鸟氨酸交换及 PPi 水解。消耗 3 ATP，折合 4 个高能磷酸键。',
  )
  const gln = '谷氨酰胺运氨'
  add(gln, [
    s('谷氨酸', 'γ-谷氨酰磷酸', '谷氨酰胺合成酶/GS', 'ATP → ADP', '先活化侧链羧基。', false, '外周组织'),
    s(
      'γ-谷氨酰磷酸 氨',
      '谷氨酰胺',
      '谷氨酰胺合成酶/GS',
      '释放 Pi',
      '将氨固定为酰胺氮。',
      false,
      '外周组织',
    ),
    ...old(gln).slice(1),
  ])
  const alanine = '葡萄糖-丙氨酸循环',
    a = old(alanine)
  add(alanine, [
    ...a.slice(0, 10),
    ...twice(
      at(
        [
          s('谷氨酸', 'akg PMP', alt, 'PLP → PMP', '谷氨酸交出氨基。', true),
          s('PMP pyr', '丙氨酸', alt, '再生 PLP', '丙酮酸携氮离开肌肉。', true),
        ],
        '肌肉',
      ),
    ),
    a[11],
    ...twice(at(trans, '肝')),
    ...at(neo, '肝'),
    a[24],
  ])
  add(
    'α-酮酸的去路',
    [...twice(trans), ...neo, ...pdh, ...tca],
    '两条并行去路。先看两份丙氨酸转氨后经糖异生生成葡萄糖，再另取一份丙酮酸经 PDH、三羧酸循环氧化。收支只计算糖异生。',
  )
  const amide = s(
    '谷氨酰胺',
    '谷氨酸 氨',
    '谷氨酰胺酶结构域/谷氨酰胺酶域',
    '酰胺键水解',
    '氨在酶内传递，不必先释放到胞质。',
  )
  const pur = old('嘌呤从头合成')
  add('嘌呤从头合成', [
    pur[0],
    amide,
    { ...pur[1], inputs: ['磷酸核糖焦磷酸', '氨'], flow: '释放 PPi，形成磷酸核糖胺' },
    pur[2],
    pur[3],
    amide,
    s('FGAR 氨', 'FGAM', 'FGAM合成酶', 'ATP → ADP + Pi', '引入未来的 N3。'),
    ...pur.slice(5),
  ])
  const amp = old('IMP 生成 AMP')
  add('IMP 生成 AMP', [
    s('肌苷酸', '6-磷酸化IMP', '腺苷酸代琥珀酸合成酶/ADSS', 'GTP → GDP', '先在第六位氧上磷酸化。'),
    s('6-磷酸化IMP asp', '腺苷酸代琥珀酸', '腺苷酸代琥珀酸合成酶/ADSS', '释放 Pi', '天冬氨酸取代磷酸基。'),
    amp[1],
  ])
  const gmp = 'IMP 生成 GMP'
  add(gmp, [
    old(gmp)[0],
    amide,
    s('黄苷酸', '腺苷酰黄苷酸 焦磷酸', '鸟苷酸合成酶/GMPS', 'ATP 活化 XMP', '形成活化中间体。'),
    s('腺苷酰黄苷酸 氨', '鸟苷酸', '鸟苷酸合成酶/GMPS', '释放 AMP', '酰胺氮进入 GMP。'),
    pp,
  ])
  const rescue = '嘌呤补救合成'
  add(
    rescue,
    [
      old(rescue)[0],
      { ...old(rescue)[1], outputs: ['肌苷酸', '焦磷酸'] },
      pp,
      s(
        '鸟嘌呤 磷酸核糖焦磷酸',
        '鸟苷酸 焦磷酸',
        '次黄嘌呤鸟嘌呤磷酸核糖转移酶/HGPRT',
        '释放 PPi',
        '平行支路，另取一份 PRPP 回收鸟嘌呤。',
      ),
      s(
        '腺嘌呤 磷酸核糖焦磷酸',
        '腺苷酸 焦磷酸',
        '腺嘌呤磷酸核糖转移酶/APRT',
        '释放 PPi',
        '平行支路，腺嘌呤使用 APRT。',
      ),
    ],
    '三种碱基分别回收，互为替代路线。总账只考次黄嘌呤。',
  )
  const dn = '脱氧核苷酸合成'
  add(dn, [
    s('氧化型硫氧还蛋白', '还原型硫氧还蛋白', '硫氧还蛋白还原酶/TrxR', 'NADPH → NADP⁺', '再生二硫醇。'),
    s('还原型硫氧还蛋白', '还原型RNR', '硫氧还蛋白/Trx', '将电子交给 RNR', '再生酶的活性巯基。'),
    { ...old(dn)[0], flow: '2′-OH 被 H 取代，生成水' },
    old(dn)[1],
  ])
  const pyr = old('嘧啶从头合成')
  add('嘧啶从头合成', [
    amide,
    ...cps(false),
    ...pyr.slice(1, 8),
    amide,
    s('UTP', '4-磷酸化UTP', 'CTP合成酶/CTPS', 'ATP → ADP', '先活化第四位羰基。'),
    s('4-磷酸化UTP 氨', 'CTP', 'CTP合成酶/CTPS', '释放 Pi', '来自谷氨酰胺的氮替代氧。'),
  ])
  const one = s(
    '四氢叶酸 丝氨酸',
    '亚甲基四氢叶酸 甘氨酸',
    '丝氨酸羟甲基转移酶/SHMT',
    'PLP 参与一碳转移',
    '丝氨酸提供一碳单位。',
    true,
  )
  const folate = old('叶酸活化'),
    tmp = old('胸苷酸合成')
  add('胸苷酸合成', [
    one,
    { ...tmp[0], inputs: ['脱氧尿苷酸', '亚甲基四氢叶酸'], outputs: ['胸苷酸', '二氢叶酸'] },
    folate[1],
    ...tmp.slice(1),
  ])
  const v = old('视觉循环'),
    rod = '视杆细胞外节'
  add('视觉循环', [
    v[0],
    s('视紫红质', '光激活视紫红质', '光照', '11-顺式转为全反式', '色团仍与蛋白结合。', false, rod),
    s('光激活视紫红质', '活化转导蛋白', '活化视紫红质', 'GDP 交换为 GTP', '跟随信号支路。', false, rod),
    s('活化转导蛋白', '活化PDE6', '转导蛋白', '解除对 PDE6 的抑制', 'α 亚基结合抑制亚基。', false, rod),
    s('cGMP', '鸟苷酸', '磷酸二酯酶/PDE6', 'cGMP 水解为 5′-GMP', '环核苷酸浓度下降。', false, rod),
    s(
      '低cGMP',
      '阳离子通道关闭',
      '环核苷酸门控通道/CNG',
      '内向电流减少',
      '膜超极化，递质释放减少。',
      false,
      rod,
    ),
    s(
      '光激活视紫红质',
      '全反式视黄醛 视蛋白',
      '席夫碱水解',
      '释放全反式色团',
      '回到色团再生支路。',
      false,
      rod,
    ),
    ...v.slice(2),
  ])
  const d = old('维生素 D₃ 活化')
  const blood = (a: string, b: string, cat: string, n: string) => s(a, b, cat, '血液运输', n, false, '血液')
  add('维生素 D₃ 活化', [
    d[0],
    d[1],
    blood('胆钙化醇', '胆钙化醇', '维生素D结合蛋白/DBP', '运至肝脏。'),
    d[2],
    blood('骨化二醇', '骨化二醇', '维生素D结合蛋白/DBP', '运至肾脏。'),
    d[3],
  ])
  add(
    '叶酸活化',
    [
      ...folate,
      one,
      s(
        '亚甲基四氢叶酸',
        '甲基四氢叶酸',
        '亚甲基四氢叶酸还原酶/MTHFR',
        '消耗 NADPH',
        '生成可用于再甲基化的甲基供体。',
      ),
    ],
    '前两次还原得到 THF。继续示范一碳单位装载与还原，总账按叶酸到 THF 计算。',
  )
  const k = old('维生素 K 与羧化')
  add('维生素 K 与羧化', [
    { ...k[0], inputs: ['还原型维生素K', '谷氨酸残基'], outputs: ['维生素K环氧化物', '羧化谷氨酸残基'] },
    k[1],
    k[2],
    s(
      '羧化谷氨酸残基',
      '钙结合凝血因子',
      '钙离子配位',
      'Gla 残基结合 Ca²⁺',
      '返回羧化后的凝血因子支路。',
      true,
      '血浆',
    ),
    s(
      '钙结合凝血因子',
      '膜结合凝血因子',
      '钙桥作用',
      '结合带负电荷的磷脂膜',
      '便于凝血复合物组装。',
      true,
      '血小板膜',
    ),
  ])
  const met = old('甲硫氨酸循环'),
    mtr = '甲硫氨酸合酶/MTR'
  add('甲硫氨酸循环', [
    ...met.slice(0, 3),
    s('甲基四氢叶酸', '甲基钴胺素 四氢叶酸', mtr, '甲基先交给 B₁₂', '酶结合的钴胺素暂存甲基。'),
    s('甲基钴胺素 同型半胱氨酸', '甲硫氨酸', mtr, '钴胺素再生', '同型半胱氨酸接回甲基，闭合循环。'),
  ])
  const prop = '丙酰辅酶 A 转化'
  add(prop, [
    ...carboxylate('丙酰辅酶A', 'D-甲基丙二酰辅酶A', '丙酰辅酶A羧化酶/PCC'),
    ...old(prop).slice(1),
  ])
  const fed = old('进食后的储能'),
    pan = '胰岛 β 细胞',
    mus = '骨骼肌'
  add(
    '进食后的储能',
    [
      fed[0],
      fed[1],
      s('glc', '胞内葡萄糖', 'SGLT1', '与钠离子同向转运', '刷状缘吸收。', false, enter),
      s('胞内葡萄糖', '血糖升高', 'GLUT2', '基底侧易化扩散', '门静脉将葡萄糖带至肝。', false, enter),
      s(
        '血糖升高',
        'glc',
        '葡萄糖转运体/GLUT',
        '易化扩散',
        '先追踪 β 细胞内一份葡萄糖，随后选取一份 NADH 展开呼吸链。',
        true,
        pan,
      ),
      ...at(
        [
          { ...gly[0], cat: ['葡萄糖激酶', 'GCK', 'GK'], note: 'β 细胞通过葡萄糖激酶感受血糖变化。' },
          ...gly.slice(1),
          ...importPyr,
          ...twice(pdh),
          ...twice(tca),
        ],
        pan,
      ),
      ...at(book[prefix + '氧化磷酸化'].steps, pan),
      s(
        'atp',
        'ATP比例升高',
        '腺嘌呤核苷酸转位酶/ANT',
        'ATP 出基质，ADP 入基质',
        '这里按一份 ATP 示范，供能增加使胞质 ATP 与 ADP 比值升高。',
        true,
        pan + ' · ' + I,
      ),
      s('ATP比例升高', '膜去极化', 'ATP敏感钾通道/KATP', '钾通道关闭', '钾外流减少。', false, pan),
      s('膜去极化', '胞内钙升高', '电压门控钙通道', '钙内流', '钙触发囊泡释放。', false, pan),
      s('胞内钙升高', '胰岛素分泌增加', '胞吐', '分泌颗粒融合', '胰岛素随血到达肌肉。', false, pan),
      s(
        '胰岛素分泌增加',
        '磷酸化IRS',
        '胰岛素受体',
        '受体激酶磷酸化 IRS',
        '肌肉细胞接收信号。',
        false,
        mus,
      ),
      s('磷酸化IRS', 'PIP3', 'PI3K', 'PIP₂ 磷酸化', '膜上招募下游激酶。', false, mus),
      s('PIP3', '活化Akt', 'PDK1与mTORC2', 'Akt 磷酸化', 'Akt 促进 GLUT4 囊泡转移。', false, mus),
      s(
        '活化Akt',
        '膜上GLUT4',
        'GLUT4囊泡转位',
        '转运蛋白数量增加',
        '转位和葡萄糖运输分开记。',
        false,
        mus,
      ),
      s('膜上GLUT4', 'glc', 'GLUT4', '葡萄糖进入肌肉', '转回葡萄糖碳骨架。', false, mus),
      ...at(glycogen, mus),
      s(
        'glc',
        'glc',
        'GLUT2',
        '肝细胞摄取葡萄糖',
        '平行的肝脏支路。肝细胞摄糖无需 GLUT4 转位。',
        true,
        '肝细胞膜',
      ),
      ...at(
        [
          {
            ...glycogen[0],
            cat: ['葡萄糖激酶', 'GCK', 'GK'],
            note: '血糖升高时，肝脏以葡萄糖激酶磷酸化葡萄糖。',
          },
          ...glycogen.slice(1),
        ],
        '肝',
      ),
    ],
    '先看胰岛 β 细胞怎样产生分泌信号。糖酵解按一份葡萄糖，呼吸链按一对电子。再分别看肌肉与肝脏储糖，收支按延长一个糖基计算。',
  )
  const fast = old('空腹时的血糖维持')
  add('空腹时的血糖维持', [
    fast[0],
    ...at(
      [
        s('胰高血糖素升高', '活化Gs', '胰高血糖素受体', 'GDP 换为 GTP', '启动肝细胞信号。'),
        s('活化Gs', 'cAMP', '腺苷酸环化酶', 'ATP 环化', '产生第二信使。'),
        s('cAMP', '活化PKA', '蛋白激酶A/PKA', '调节亚基结合 cAMP', '释放催化亚基。'),
        s('活化PKA', '活化磷酸化酶激酶', '蛋白激酶A/PKA', 'ATP 供磷酸基', '放大信号。'),
        s('活化磷酸化酶激酶', '活化糖原磷酸化酶', '磷酸化酶激酶', '磷酸化 b 型', '进入糖原分解。'),
        ...breakdown,
      ],
      '肝',
    ),
    blood('glc', 'glc', '血液运输', '肝输出葡萄糖供红细胞。'),
    ...at(old('乳酸发酵'), '红细胞'),
    blood('lac', 'lac', '血液运输', '红细胞无线粒体，乳酸返回肝脏。'),
    ...at(fromLactate, '肝'),
  ])
  add(
    '脂肪动员与酮体供能',
    [
      ...at(lipolysis, '脂肪组织'),
      blood('脂肪酸', 'fa', '白蛋白', '从释放的脂肪酸中选棕榈酸运往肝脏。'),
      ...at([...activate, ...rounds, ...old('酮体生成')], '肝'),
      blood('bhb', 'bhb', '血液运输', '选取一份 β-羟丁酸运往肝外。'),
      ...at(oxidizeKetone, '肝外组织'),
    ],
    '先追踪一条棕榈酸，再选取一份 β-羟丁酸追到肝外三羧酸循环。总账截止肝外乙酰 CoA 生成。',
  )
}
