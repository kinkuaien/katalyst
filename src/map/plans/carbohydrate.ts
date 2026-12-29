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
export const carbohydrate: Catalog = {
  乳酸发酵(b) {
    b.story('在裂解处分成两支，再汇入同一份三碳糖池。沿右列向上，最后一步把 NADH 交还给乳酸脱氢酶。')
    b.chapter(1, '糖酵解上段')
    b.chapter(6, '回收能量')
    b.chapter(11, '再生 NAD⁺')
    b.zone('投入与裂解', 'blue', [-0.6, 0], [0.6, 4])
    b.zone('回收与发酵', 'jade', [1.76, -1], [1.76, 4])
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
    b.run(7, [1.76, 4], 'uuuuu')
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
    b.story('两次氧化夹着一次开环。末端分叉分别追踪五碳糖和释放的无机碳。')
    b.zone('胞质 · 六碳氧化', 'blue', [0, 0], [1.22, 1.1])
    b.r(1, [0, 0], [0, 1.1])
    b.r(2, [0, 1.1], [1.22, 1.1])
    b.r(3, [1.22, 1.1], [1.22, 2.2])
    b.r(
      4,
      [1.22, 2.2],
      [
        [0.62, 3.42],
        [1.82, 3.42],
      ],
      [1.22, 2.8],
    )
  },
  '磷酸戊糖途径 · 非氧化阶段'(b) {
    b.story('三份五碳糖先分流。左侧的第二份酮糖绕过中间两次转移，在末次转酮时回到主线。')
    b.run(1, [0, 0], 'r')
    b.r(2, [0, 0], [-1, 0])
    b.r(
      3,
      [
        [-1, 0],
        [1, 0],
      ],
      [
        [0.56, 1.52],
        [-0.56, 1.52],
      ],
      [0, 0.88],
    )
    b.bend(3, -1, [-1, 0.62])
    b.bend(3, -2, [1, 0.62])
    b.r(
      4,
      [
        [-0.56, 1.52],
        [0.56, 1.52],
      ],
      [
        [0.56, 2.92],
        [-0.56, 2.92],
      ],
      [0, 2.22],
    )
    b.r(
      5,
      [
        [-1, 0],
        [-0.56, 2.92],
      ],
      [
        [-1.23, 4.05],
        [0.07, 4.05],
      ],
      [-0.56, 3.47],
    )
    b.bend(5, -1, [-1.68, 0], [-1.68, 3.47])
    b.zone('三碳与七碳交换', 'jade', [-0.56, 1.52], [0.56, 1.52])
    b.zone('六碳与四碳分流', 'amber', [-0.56, 2.92], [0.56, 2.92])
  },
  糖原合成(b) {
    b.story('左列活化糖基，右侧单列焦磷酸水解。沿供体的两条回折线分别看引物形成与直链延长。')
    b.chapter(1, '糖基活化')
    b.chapter(6, '起链与分支')
    b.zone('变位及活化', 'blue', [0, 0], [0, 3])
    b.zone('副产物水解', 'amber', [1, 3.5], [1, 4.5])
    b.zone('起链与延长', 'jade', [-0.3, 5.1], [1, 7])
    glycogenBuild(b)
  },
  糖原分解(b) {
    b.story('磷解产物走左列。遇到分支时，右列先转移残基再水解支点；这两种释放方式分别追踪。')
    b.zone('肝 · 磷解主路', 'jade', [0, 0], [0, 4])
    b.zone('支点处理', 'amber', [1, 1], [1, 3])
    glycogenBreak(b)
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
    b.anchor([0, 0])
  },
}
