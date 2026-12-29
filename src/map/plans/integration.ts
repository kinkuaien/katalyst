import { glycogenBreak, glycogenBuild, glycolyticRail, lactateReturn } from './carbohydrate'
import { beta, carnitine, ketogenesis, ketolysis, lipolysis, pdh, tca } from './lipid'
import { respiratory } from './oxidation'
import type { Catalog } from './plan'

export const integration: Catalog = {
  进食后的储能(b) {
    b.story(
      '左列消化吸收后，沿 β 细胞内的氧化路线下行。右侧 ATP 信号向上触发胰岛素释放。肌肉和肝各自取糖、合成糖原。',
    )
    b.chapter(1, '消化与吸收')
    b.chapter(5, 'β 细胞摄糖与糖酵解')
    b.chapter(16, '入线粒体与氧化脱羧')
    b.chapter(22, '三羧酸循环')
    b.chapter(31, '辅基与受体再生')
    b.zone('小肠与门静脉', 'blue', [0, 0], [0, 4])
    b.zone('胰岛 β 细胞 · 胞质', 'violet', [-1, 5], [0, 14])
    b.zone('线粒体 · 氧化脱羧', 'amber', [0, 15], [2, 18.5])
    b.run(1, [0, 0], 'ddddd')
    glycolyticRail(b.group(6, 0, 5))
    b.r(16, [0, 14], [0, 15])
    pdh(b.group(17, 0, 15))
    tca(b.group(22, 0, 19.3))
    respiratory(b.group(37, 4.1, 17.8), 'I', true)
    b.connect('carrier', [2, 18.5], [5.1, 17.8], [3.17, 18.5], [3.17, 17.8])
    b.connect('carrier', [-1.2, 26.95], [5.1, 17.8], [-1.2, 28.1], [3.17, 28.1], [3.17, 17.8])
    b.chapter(59, '膜电位与激素释放')
    b.chapter(63, '靶组织信号')
    b.chapter(68, '肌糖原合成')
    b.chapter(77, '肝糖原合成')
    b.zone('胰岛 β 细胞 · 分泌', 'violet', [7.21, 16.6], [7.72, 19.6])
    b.zone('骨骼肌 · 信号转导', 'blue', [7.21, 12.6], [7.72, 15.6])
    b.run(59, [7.72, 20.6], 'uuuuuuuuu')
    b.zone('肌肉 · 储糖', 'jade', [7.72, 4.6], [8.72, 11.6])
    glycogenBuild(b.group(68, 7.72, 11.6, 1, -1))
    b.zone('肝 · 储糖', 'jade', [10.8, 5.14], [11.8, 12.14])
    b.r(77, [10.8, 13.3], [10.8, 12.14])
    // Dietary glucose can also reach the liver. The liver never receives muscle glycogen.
    b.connect('context', [0, 4], [10.8, 13.3], [0.65, 4], [0.65, 2.97], [12.53, 2.97], [12.53, 13.3])
    glycogenBuild(b.group(78, 10.8, 12.14, 1, -1))
  },
  空腹时的血糖维持(b) {
    b.story('左上方是升糖信号，虚线指向糖原磷解。下方红细胞输出乳酸，右列肝糖异生把葡萄糖送回血液。')
    b.chapter(1, '激素与放大')
    b.chapter(7, '肝糖原分解')
    b.chapter(13, '血糖输出')
    b.chapter(14, '红细胞糖酵解')
    b.chapter(24, '乳酸送回肝脏')
    b.chapter(27, '糖异生')
    b.chapter(36, '合并与回流')
    b.zone('胰高血糖素与肝细胞信号', 'violet', [-1.35, -5.5], [-1.35, 0.5])
    b.run(1, [-1.35, -5.5], 'dddddd')
    b.zone('肝 · 糖原动员', 'amber', [0, 0], [1, 4])
    glycogenBreak(b.group(7, 0, 0))
    b.connect('signal', [-1.35, 0.5], 7)
    b.r(13, [0, 4], [0, 5.3])
    b.zone('红细胞 · 无氧供能', 'blue', [-1, 6.6], [0, 18.3])
    glycolyticRail(b.group(14, 0, 5.3, 1, 1.3))
    b.r(24, [0, 17], [0, 18.3])
    b.r(25, [0, 18.3], [1.78, 18.3])
    b.zone('肝 · 糖异生', 'jade', [1.78, 5.3], [2.78, 18.3])
    lactateReturn(b.group(26, 1.78, 18.3, 1, -1))
    b.connect('carrier', [1.78, 5.3], [0, 5.3])
  },
  脂肪动员与酮体供能(b) {
    b.story(
      '从脂滴取出一条脂肪酸，在肝内逐轮缩短。乙酰基聚成酮体入血，跨到右侧肝外组织后裂解，再进入循环。',
    )
    b.chapter(1, '脂滴动员')
    b.chapter(4, '运入肝与活化')
    b.chapter(8, '肉碱穿梭')
    b.zone('脂肪组织', 'amber', [0, 0], [1, 3])
    lipolysis(b)
    b.r(4, [1, 1.5], [2.35, 1.5])
    b.zone('肝 · 活化与穿梭', 'blue', [2.35, 1.5], [4, 4.5])
    carnitine(b.group(5, 2.35, 1.5))
    beta(b.group(11, 4, 5.65))
    b.chapter(39, '肝内酮体合成')
    b.chapter(43, '经血液送往肝外')
    b.zone('肝 · 生成酮体', 'jade', [6.13, 19.48], [8.42, 24])
    ketogenesis(b.group(39, 7.9, 19.48, -1))
    b.connect('carrier', [8, 16.57], [7.9, 19.48])
    b.connect('carrier', [7, 17.41], [6.68, 19.48])
    b.connect('carrier', [8, 13.21], [8.42, 21.14], [8.99, 13.21], [8.99, 21.14])
    b.r(43, [7.29, 24], [11.07, 24])
    ketolysis(b.group(44, 11.07, 28.45))
  },
}
