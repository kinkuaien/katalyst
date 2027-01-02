import type { Builder, Catalog } from './plan'

// Repeated organ modules share exact chemical ports. Positions are local so the
// liver can face the muscle or red-cell column on the return trip.
export function glycolyticRail(b: Builder) {
  b.run(1, [0, 0], 'ddd')
  b.r(
    4,
    [0, 3],
    [
      [0, 4],
      [-1, 4],
    ],
    [0, 3.5],
  )
  b.r(5, [-1, 4], [0, 4])
  b.run(6, [0, 4], 'ddddd')
}
export function pyruvateGate(b: Builder) {
  b.r(1, [0, 0], [0, 1])
  b.r(2, [1, 0.55], [1, 1.65])
  b.r(
    3,
    [
      [1, 1.65],
      [0, 1],
    ],
    [0, 2],
    [0, 1.5],
  )
}
function reconvene(b: Builder) {
  b.r(1, [0, 0], [1, 0])
  b.r(
    2,
    [
      [0, 0],
      [1, 0],
    ],
    [0, 1],
    [0, 0.5],
  )
  b.run(3, [0, 1], 'ddd')
}
export function glucoseReturn(b: Builder) {
  pyruvateGate(b)
  b.run(4, [0, 2], 'ddd')
  b.r(
    7,
    [0, 5],
    [
      [0, 6],
      [1, 5.55],
    ],
  )
  b.run(8, [0, 6], 'dddd')
  reconvene(b.group(12, 0, 10))
}
export function lactateReturn(b: Builder) {
  b.r(1, [0, 0], [0, 1])
  pyruvateGate(b.group(2, 0, 1))
  b.r(
    5,
    [0, 3],
    [
      [0, 4],
      [1, 3.62],
    ],
  )
  b.run(6, [0, 4], 'ddddd')
  reconvene(b.group(11, 0, 9))
}
export function glycogenBuild(b: Builder) {
  b.run(1, [0, 0], 'ddd')
  b.r(
    4,
    [0, 3],
    [
      [0, 4],
      [1, 3.5],
    ],
  )
  b.r(5, [1, 3.5], [1, 4.5])
  b.r(6, [0, 4], [0, 5])
  b.r(
    7,
    [
      [0, 5],
      [0, 4],
    ],
    [0, 6],
    [0, 5.5],
  )
  b.bend(7, -2, [-0.56, 4], [-0.56, 5.5])
  b.r(
    8,
    [
      [0, 6],
      [0, 4],
    ],
    [1, 6],
    [0.5, 6],
  )
  b.bend(8, -2, [0.5, 4])
  b.r(9, [1, 6], [1, 7])
}
export function glycogenBreak(b: Builder) {
  b.r(1, [0, 0], [0, 1])
  b.r(2, [1, 1], [1, 2])
  b.r(3, [1, 2], [1, 3])
  b.run(4, [0, 1], 'ddd')
  b.connect('context', 1, [1, 1], [1, 0.5])
}
// The two standalone routes share a fork and a folded return column.
export function glycolysisPair(b: Builder, lactate = false) {
  b.zone('投入与裂解', 'blue', [-0.6, 0], [0.6, 4])
  b.zone(lactate ? '回收与发酵' : '产能段 · 运行两次', 'jade', [1.76, lactate ? -1 : 0], [1.76, 4])
  b.run(1, [0, 0], 'ddd')
  b.r(
    4,
    [0, 3],
    [
      [0.6, 4],
      [-0.6, 4],
    ],
    [0, 3.5],
  )
  b.r(5, [-0.6, 4], [0.6, 4])
  b.r(6, [0.6, 4], [1.76, 4])
  b.run(7, [1.76, 4], lactate ? 'uuuuu' : 'uuuu')
  b.hint([0.6, 4], '合计两份')
  b.hint([1.76, 0], '', 2)
  if (lactate) b.hint([1.76, -1], '', 2)
}
export const carbohydrate: Catalog = {
  乳酸发酵(b) {
    b.story('在裂解处分成两支，再汇入同一份三碳糖池。沿右列向上，最后一步把 NADH 交还给乳酸脱氢酶。')
    b.chapter(1, '糖酵解上段')
    b.chapter(6, '回收能量')
    b.chapter(11, '再生 NAD⁺')
    glycolysisPair(b, true)
  },
  草酰乙酸补充(b) {
    b.story('先看左侧载体获得羧基，再沿丙酮酸支路汇入四碳产物。')
    b.zone('线粒体基质 · 补充反应', 'violet', [0, 0], [1.25, 2.3])
    b.r(1, [0, 0], [0, 1.2])
    b.r(
      2,
      [
        [0, 1.2],
        [1.25, 1.2],
      ],
      [0.625, 2.3],
      [0.625, 1.65],
    )
  },
  '磷酸戊糖途径 · 氧化阶段'(b) {
    b.story(
      '沿左列读六碳糖到五碳糖。右侧两次还原 NADP⁺，最后分出 CO₂。5-磷酸核酮糖可以异构化为 5-磷酸核糖，用于合成核苷酸。',
    )
    b.chapter(1, '第一次氧化与水解')
    b.chapter(3, '第二次氧化与脱羧')
    b.carbon()
    b = b.group(1, 0, 0, 1, 0.91)
    b.run(1, [0, 0], 'ddd')
    b.r(
      4,
      [0, 3],
      [
        [0, 4],
        [0.8, 3.46],
      ],
      [0, 3.46],
    )
    b.continuation([0, 4], [0.8, 4], '5-磷酸核糖', '异构化 · 供核苷酸合成', true)
    b.caption(1, [0.5, 0.5], 226)
    b.caption(2, [0.5, 1.5], 226)
    b.caption(3, [0.5, 2.5], 226)
    b.caption(4, [0.63, 3.01], 158, { brief: '脱羧', height: 39 })
    b.hint([0, 1], '开环前', 1, 220)
    b.hint([0, 3], '脱羧前', 1, 220)
  },
  '磷酸戊糖途径 · 非氧化阶段'(b) {
    b.story(
      '三份五碳糖分成三列。先读中、右两列的两次交换，再接回左边保留的那一份。净产物是两份 6-磷酸果糖和一份 3-磷酸甘油醛，仍为 15 个碳。',
    )
    b.chapter(1, '三份五碳糖')
    b.chapter(3, '先转二碳，再转三碳')
    b.chapter(5, '用掉保留的一份')
    b.carbon()
    b = b.group(1, 0, 0, 1, 0.89)
    const left = -0.73,
      right = 0.73
    b.run(1, [0, 0], 'd')
    b.r(2, [0, 0], [right, 1], [right, 0.5])
    b.repeat(2, [left, 0.5], [left, 1])
    b.r(
      3,
      [
        [right, 1],
        [0, 1],
      ],
      [
        [right, 2],
        [0, 2],
      ],
      [right / 2, 1.5],
    )
    b.r(
      4,
      [
        [0, 2],
        [right, 2],
      ],
      [
        [right, 3],
        [0, 3],
      ],
      [right / 2, 2.5],
    )
    b.r(
      5,
      [
        [left, 1],
        [0, 3],
      ],
      [
        [0, 4],
        [left, 4],
      ],
      [left / 2, 3.5],
    )
    b.bend(5, -1, [left, 3])
    for (const n of [3, 4, 5]) b.exchange(n)
    b.hint([0, 0], '', 3)
    b.hint([left, 1], '留到 ⑤')
    b.hint([right, 1], '用于 ③')
    b.continuation([right, 3], [right, 4], '6-磷酸葡萄糖', '磷酸己糖异构酶', true)
    b.caption(1, [-0.3, 0.61], 120, { brief: '异构酶', height: 34 })
    b.caption(2, [0.4, 0.61], 123, { brief: '差向异构酶', height: 34 })
    b.caption(3, [0.71, 1.5], 113, { action: '转 2C', height: 40 })
    b.caption(4, [0.71, 2.5], 113, { action: '转 3C', height: 40 })
    b.caption(5, [-0.02, 3.5], 113, { action: '转 2C', height: 40 })
  },
  糖原合成(b) {
    b.story('左列活化糖基，右侧单列焦磷酸水解。沿供体的两条回折线分别看引物形成与直链延长。')
    b.chapter(1, '糖基活化')
    b.chapter(6, '起链与分支')
    b.zone('变位及活化', 'blue', [0, 0], [0, 3])
    b.zone('副产物水解', 'amber', [1, 3.5], [1, 4.5])
    b.zone('起链与延长', 'jade', [-0.3, 5.1], [1, 7])
    glycogenBuild(b)
    b.hint([0, 4], '糖基供体')
    b.hint([1, 7], 'α-1,6 键')
  },
  糖原分解(b) {
    b.story('磷解产物走左列。遇到分支时，右列先转移残基再水解支点；这两种释放方式分别追踪。')
    b.zone('肝 · 磷解主路', 'jade', [0, 0], [0, 4])
    b.zone('支点处理', 'amber', [1, 1], [1, 3])
    glycogenBreak(b)
    b.hint([0, 1], '主链磷解')
    b.hint([1, 3], '支点水解')
  },
  糖异生(b) {
    b.story('沿左侧穿过基质和内膜，再沿右侧上行。三碳糖分流后重新缩合，起点与终点都在图的上方。')
    b.chapter(1, '羧化')
    b.chapter(4, '苹果酸外运')
    b.chapter(7, '生成 PEP')
    b.chapter(12, '缩合与水解')
    b.zone('线粒体基质', 'violet', [0, 1], [1, 3])
    b.zone('胞质 · 生成六碳糖', 'jade', [1.97, -1], [2.97, 3])
    b.zone('胞质 · 糖异生下段', 'blue', [0, 4], [1.97, 6])
    pyruvateGate(b)
    b.run(4, [0, 2], 'ddd')
    b.r(
      7,
      [0, 5],
      [
        [0, 6],
        [1, 5.32],
      ],
    )
    b.r(8, [0, 6], [1.97, 6])
    b.run(9, [1.97, 6], 'uuu')
    reconvene(b.group(12, 1.97, 3, 1, -1))
    b.continuation([0, 2], [0.93, 2.7], '基质内生成 PEP', 'PEPCK · 转出基质')
    b.hint([0, 3], '携还原当量')
    b.hint([0, 4], '进入胞质')
  },
  乳酸循环(b) {
    b.story('左侧肌肉向下生成乳酸，底部经血送到肝。右侧逆向读回葡萄糖，上方的回流线闭合整个循环。')
    b.chapter(1, '肌肉 · 糖酵解')
    b.chapter(11, '乳酸入血')
    b.chapter(13, '肝 · 转入基质')
    b.chapter(18, '肝 · 糖异生')
    b.chapter(28, '葡萄糖回流')
    b.zone('肌肉 · 向下读', 'blue', [-1, 0], [0, 10])
    b.zone('肝 · 向上读', 'jade', [1.6, 0], [2.6, 10])
    glycolyticRail(b)
    b.r(11, [0, 9], [0, 10])
    b.r(12, [0, 10], [1.6, 10])
    lactateReturn(b.group(13, 1.6, 10, 1, -10 / 13))
    b.r(28, [1.6, 0], [0, 0])
    b.summary([0.8, 3.1], 275, '乳酸循环', '肌肉 → 乳酸 → 肝', '肌肉 ← 葡萄糖 ← 肝')
    b.anchor([0, 0])
  },
}
