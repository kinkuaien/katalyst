import { sugars } from '../../data/sugars'
import { carbohydrate, glycolyticRail } from './carbohydrate'
import { oxidation } from './oxidation'
import { lipid, pdh, tca } from './lipid'
import { nitrogen } from './nitrogen'
import { nucleotide } from './nucleotide'
import { vitamins } from './vitamins'
import { integration } from './integration'
import { drawPlan, type Catalog } from './plan'

export const designs: Catalog = {
  糖酵解(b) {
    b.story('沿中轴从上向下读。六碳糖裂解后，左侧的磷酸二羟丙酮转成第二份 GAP，两份 GAP 共同进入产能段。')
    b.chapter(1, '磷酸化与投入')
    b.chapter(4, '三碳分支与汇合')
    b.chapter(6, '氧化和底物水平磷酸化')
    b.zone('胞质 · 投入 2 ATP', 'amber', [0, 0], [0, 3])
    b.zone('三碳分支', 'blue', [-1, 4], [0, 4])
    b.zone('产能段 · 运行两次', 'jade', [-0.7, 5], [0, 9])
    glycolyticRail(b)
  },
  丙酮酸氧化(b) {
    b.story(
      '先沿左列读脱羧和乙酰基转移，再沿右侧支路追踪硫辛酰臂与 E3 再氧化。五步共同完成一次丙酮酸氧化。',
    )
    b.chapter(1, 'E1 · 脱羧')
    b.chapter(2, 'E2 · 转移乙酰基')
    b.chapter(4, 'E3 · 辅基再生')
    b.zone('线粒体基质 · 乙酰基转移', 'jade', [0, 0], [0, 3])
    b.zone('辅基再生', 'violet', [1, 2.5], [2, 3.5])
    pdh(b)
  },
  三羧酸循环(b) {
    b.story(
      '从左上的草酰乙酸开始，乙酰基由上方汇入。沿外圈顺时针追踪碳骨架，底部支路完成辅基再生，最后回到草酰乙酸。',
    )
    b.chapter(1, '缩合与异构化')
    b.chapter(5, '两次氧化脱羧')
    b.chapter(10, 'E3 · 辅基再生')
    b.chapter(12, '产能与草酰乙酸再生')
    tca(b)
  },
  ...carbohydrate,
  ...oxidation,
  ...lipid,
  ...nitrogen,
  ...nucleotide,
  ...vitamins,
  ...integration,
}
export function planFor({ key, name }: { key: string; name: string }) {
  const design = designs[name]
  if (!design) throw Error('未配置专用地图 ' + name)
  return drawPlan(name, sugars[key].steps, design)
}
