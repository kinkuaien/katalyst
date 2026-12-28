import assert from 'node:assert/strict'
import path from 'node:path'
import { runner, site, launch, config, folder } from './helpers.mjs'
import { bridgeAnswer, bridgeSum, tid, tca, tcaSum } from './answers.mjs'

const web = await site()
const engine = process.env.BROWSER || 'webkit'
const b = await launch(engine)
const p = await b.newPage(config)
const r = runner(p)
const { $, tap, click, expect, text, snap, begin, select, fill, submit, state, settle } = r
const check = async () => {
  if (!process.env.SKIP_AXE) await r.safety()
}
const test = async (name, run) => {
  console.log('→', name)
  await run()
  r.clean()
  console.log('✓', name)
}
const route = async (index) => {
  await p.locator('.path-link[data-core]').nth(index).tap()
  await settle()
}
async function answer(k, value, finish = false) {
  await select(k)
  await fill(value)
  await submit()
  if (finish) await expect('.finish', '独立重建完成')
  else await expect('.feedback', '首次答对')
}
async function options(list) {
  for (let i = 0; i < list.length; i++) {
    const choices = p.locator('.options button')
    await choices.first().waitFor()
    const labels = (await choices.allTextContents()).map((s) => s.slice(1).trim())
    assert.equal(labels.filter((s) => s === list[i]).length, 1, '应有唯一完整选项 ' + list[i])
    await choices.nth(labels.indexOf(list[i])).tap()
    assert.equal((await $('.options button[aria-pressed=true]').textContent()).slice(1).trim(), list[i])
    await submit()
    if (i === list.length - 1) await expect('.finish', '练习完成')
    else {
      await expect('.feedback', '首次答对')
      await click('继续下一项')
    }
  }
}
try {
  await r.goto(web.url)
  await test('来自丙酮酸的跨通路跳转、五种分工与视口恢复', async () => {
    await tap('[data-step=G08]')
    await click('放大')
    await p.waitForFunction(() => parseInt(document.querySelector('.zoom-label').textContent) > 100)
    await p.waitForTimeout(350)
    const box = await $('.map-box').boundingBox()
    const x = box.x + box.width * 0.5,
      y = box.y + box.height * 0.36
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x, y + 128, { steps: 10 })
    await p.mouse.up()
    await settle()
    const position = await $('[data-step=G08]').boundingBox()
    await tap('[data-node=pyr]')
    await p.locator('.related button').filter({ hasText: 'P01' }).click()
    await expect('.details', 'PDHc')
    await expect('.live-balance', '+1 NADH')
    await expect('.live-balance', '+1 CO₂')
    await snap('11-连接反应')
    await check()
    for (const [i, part] of ['E1', 'E2', 'E2', 'E3', 'E3'].entries()) {
      await p.locator('.cofactor-row button').nth(i).tap()
      await expect('.role-text', part)
    }
    await tap('.from-gly')
    await expect('.details', 'PGAM')
    await p.waitForTimeout(400)
    const after = await $('[data-step=G08]').boundingBox()
    for (const k of ['x', 'y', 'width', 'height'])
      assert.ok(Math.abs(after[k] - position[k]) < 2, k + ' viewport')
    await route(1)
    await click('练习分工')
    await click('辅酶与因子', false)
    await options(['TPP', '硫辛酰赖氨酸', 'CoA-SH', 'FAD', 'NAD⁺'])
    assert.equal((await state()).rounds.at(-1).first, 5)
    await click('返回地图')
  })
  await test('P01 独立作答、PDH 歧义先澄清，再核对总账', async () => {
    await begin()
    assert.doesNotMatch(await p.locator('body').ariaSnapshot(), /乙酰辅酶|PDHc|TPP|复合体|Acetyl-CoA/i)
    await fill({ ...bridgeAnswer, enzyme: 'PDH' })
    await submit()
    await expect('.disambiguate', 'PDHc')
    assert.equal((await state()).events.filter((e) => e.question === 'P01').length, 0)
    await tap('.disambiguate button')
    await submit()
    await expect('.feedback', '首次答对')
    await answer('sum', bridgeSum, true)
    await click('返回地图')
    await tap('.scope')
    await expect('.live-balance', '+2 CO₂')
    await tap('.to-tca')
    await expect('.details', '柠檬酸合酶')
    await expect('.scope', '仅一轮')
  })
  await test('T02 两段反应，T06 的内膜与单份当量，六个对照范围及全图定位', async () => {
    await snap('12-TCA全图')
    await check()
    await tap('[data-step=T02]')
    await tap('.inner-steps summary')
    await expect('.inner-steps', '顺乌头酸 + H₂O')
    await expect('.inner-steps', '22144')
    await tap('[data-step=T06]')
    await expect('.details', '线粒体内膜')
    await expect('[data-equation]', 'QH₂')
    await expect('.details', '+1 FADH₂ 当量')
    await snap('13-复合体II')
    await tap('[data-step=T08]')
    await expect('.live-balance', '+3 NADH')
    await tap('.scope')
    await expect('.live-balance', '+6 NADH')
    await tap('.ring-inside button')
    assert.equal(await p.locator('.mini-step').count(), 19)
    await check()
    for (const [k, expected] of Object.entries({
      gly: [2, 2, 0, 0, 0],
      bridge: [0, 1, 0, 0, 1],
      once: [0, 3, 1, 1, 2],
      twice: [0, 6, 2, 2, 4],
      coupled: [0, 8, 2, 2, 6],
      all: [2, 10, 2, 2, 6],
    })) {
      await tap('[data-range=' + k + ']')
      const numbers = await p.locator('[data-total] b').allTextContents()
      assert.deepEqual(numbers.map(Number), expected, k)
    }
    await snap('14-全程对照')
    await tap('.mini-step[data-code=T01]')
    await expect('.details', '柠檬酸合酶')
    await tap('.scope')
    await expect('.scope', '仅一轮')
  })
  await test('锚点重建、屏蔽、补环外底物、错接 T08、纠正并独立闭环', async () => {
    await begin()
    await snap('15-锚点与空图')
    await check()
    const ax = await p.locator('body').ariaSnapshot()
    assert.doesNotMatch(
      ax,
      /琥珀酸|乙酰辅酶|Acetyl|柠檬酸合|Citrate synthase|MDH|α-KG|SDH|脱氢酶|延胡索酸/i,
    )
    assert.equal(
      await p
        .locator('.diagram [marker-start],.diagram [marker-end],.token,.ring-values,.live-balance')
        .count(),
      0,
    )
    await select('T05')
    const zoom = await text('.zoom-label')
    const before = await $('[data-step=T05]').boundingBox()
    await $('#field-enzyme').focus()
    await p.setViewportSize({ width: 1366, height: 500 })
    await p.waitForTimeout(350)
    const submitBox = await $('button.submit').boundingBox()
    assert.ok(submitBox.y + submitBox.height <= 500 && submitBox.y > 0, '软键盘上方可以核对')
    const active = await $('[data-step=T05]').boundingBox()
    const region = await $('.map-box').boundingBox()
    assert.equal(await text('.zoom-label'), zoom)
    assert.ok(
      active.y >= region.y && active.y + active.height <= region.y + region.height,
      '输入时移动当前步骤至可视范围',
    )
    await $('#field-enzyme').blur()
    await p.setViewportSize({ width: 1366, height: 1024 })
    await p.waitForTimeout(350)
    const after = await $('[data-step=T05]').boundingBox()
    assert.ok(Math.abs(before.y - after.y) < 2 && Math.abs(before.x - after.x) < 2, '收起键盘后恢复视口')
    console.log('✓ 软键盘高度变化保留比例与焦点，收起后恢复原视口', zoom)
    for (let i = 1; i <= 7; i++) await answer(tid(i), tca(i))
    await select('T08')
    await fill({ ...tca(8), products: '柠檬酸' })
    await submit()
    await expect('.feedback', '主产物')
    await snap('16-未闭环')
    await select('sum')
    assert.equal(await p.locator('.finish,[data-answer=oaa]').count(), 0)
    await select('T08')
    await fill({ products: 'OAA' })
    await submit()
    await expect('.feedback', '已纠正')
    await expect('.ring-inside', '已闭环')
    await select('sum')
    await fill(tcaSum)
    await submit()
    await expect('.finish', '通路已补全')
    assert.equal((await state()).rounds.at(-1).independent, false)
    await click('从头独立重建')
    for (const i of [8, 1, 2, 4, 5, 6, 7, 3]) await answer(tid(i), tca(i))
    await answer('sum', tcaSum, true)
    await snap('17-闭环完成')
    const line = (await state()).rounds.at(-1)
    assert.equal(line.path, 'tca')
    assert.equal(line.first, 9)
    await click('返回地图')
  })
  await test('TCA 首轮碳来源、计量当量与区室专项题', async () => {
    await tap('.tool-link')
    await click('练习全部', false)
    await options([
      '均来自原有的草酰乙酸',
      '琥珀酸脱氢酶',
      '本轮只列一份 FADH₂ 当量',
      '1 GTP',
      '柠檬酸合酶受抑制',
      '0，入口消耗的受体已再生',
    ])
    await click('返回地图')
  })
  await test('跨通路暂停、两轮口径、旋转屏幕与冷启动恢复', async () => {
    await tap('.scope')
    await begin()
    await select('T04')
    await fill({ enzyme: 'alpha-KGDH', products: 'Succinyl-CoA' })
    await settle()
    await route(1)
    await expect('.scope', '每分子葡萄糖')
    await route(2)
    await expect('.exercise-panel', '每糖两轮')
    assert.equal(await $('#field-products').inputValue(), 'Succinyl-CoA')
    await p.setViewportSize({ width: 820, height: 1180 })
    await settle()
    await p.reload()
    await expect('.exercise-panel', '每糖两轮')
    assert.equal(await $('#field-enzyme').inputValue(), 'alpha-KGDH')
    await snap('18-竖屏续练')
    await p.setViewportSize({ width: 1366, height: 1024 })
    for (let i = 1; i <= 8; i++) await answer(tid(i), tca(i, 2))
    await select('sum')
    await fill({ nadh: 6, fadh: 2, gtp: 2, co2: 4, oaa: 0 })
    await submit()
    await expect('.finish', '通路已补全')
    assert.equal((await state()).rounds.at(-1).independent, false)
    await click('查看今日复习')
    await expect('.review', '从锚点闭环')
    await snap('19-三段复习')
    await check()
  })
  await test('单项遮主产物，末端与双产物不泄题，重开及复测仍能判定', async () => {
    const page = await b.newPage(config)
    const a = runner(page)
    await a.goto(web.url)
    for (const [key, value, hide] of [
      ['G10', '丙酮酸', /丙酮酸 · Pyruvate|Pyr\b/i],
      ['G04', 'GAP + DHAP', /DHAP|磷酸二羟丙酮/i],
    ]) {
      await a.tap('[data-step=' + key + ']')
      await a.tap('.action')
      await a.tap('[data-mode=single]')
      await a.click('主产物')
      await a.click('进入重建')
      await a.expect('.question', '主产物')
      assert.doesNotMatch(await page.locator('.diagram').ariaSnapshot(), hide)
      if (key === 'G10') assert.equal(await page.locator('.diagram [data-node=pyr]').count(), 0)
      await a.fill({ products: value })
      await a.settle()
      await page.reload()
      await a.expect('.question', '主产物')
      assert.equal(await a.$('#field-products').inputValue(), value)
      await a.submit()
      await a.expect('.finish', '练习完成')
      await a.click('返回地图')
    }
    await page.reload()
    await a.expect('.details', '醛缩酶')
    assert.equal((await a.state()).rounds.length, 2)
    a.clean()
    await page.context().close()
  })
  console.log('PASS', '跨通路', engine, b.version())
} catch (e) {
  await p.screenshot({ path: path.join(folder, 'phase2-failure.png') }).catch(() => {})
  console.error('当前界面', (await text('body')).slice(-460))
  throw e
} finally {
  await b.close()
  await web.stop()
}
