import { launch, site, config, runner } from './helpers.mjs'
import { gly } from './answers.mjs'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const b = await launch('chrome')
const web = await site()
const version = JSON.parse(fs.readFileSync('package.json')).version
try {
  const context = await b.newContext({
    ...config,
    isMobile: false,
    hasTouch: false,
    viewport: { width: 1440, height: 900 },
  })
  const p = await context.newPage()
  const r = runner(p, false)
  await r.goto(web.url)
  await r.snap('09-Mac')
  await p.keyboard.press('ArrowRight')
  await r.expect('.details', 'ALDO')
  await p.keyboard.press('ArrowLeft')
  await r.expect('.details', 'PFK-1')
  await r.click('开始重建')
  await r.click('进入重建')
  await r.click('借助词库')
  const chip = p.locator('.session-choices .piece').filter({ hasText: 'PFK-1' })
  await chip.scrollIntoViewIfNeeded()
  await p.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
  )
  await chip.hover()
  const drag = await chip.boundingBox(),
    target = await p.locator('[data-step="G03"][data-session-slot="enzyme"]').boundingBox()
  const itemAtPointer = await p.evaluate(
    ({ x, y }) => document.elementFromPoint(x + 10, y + 15)?.closest('button')?.innerText,
    drag,
  )
  assert.match(itemAtPointer?.trim(), /磷酸果糖激酶.*\s+PFK-1$/u)
  await p.mouse.move(drag.x + 10, drag.y + 15)
  await p.mouse.down()
  await p.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 10 })
  await p.mouse.up()
  assert.equal(await p.locator('[name=enzyme]').inputValue(), 'PFK-1')
  await r.click('撤销')
  assert.equal(await p.locator('[name=enzyme]').inputValue(), '')
  await r.tap('.session-choices .piece-tabs [title="物质"]')
  const product = p.locator('.session-choices .piece[title$=" · G6P"]')
  if (!(await product.count())) await r.click('下一页卡片')
  await product.click()
  await r.tap('[name=products]')
  assert.equal(await p.locator('[name=products]').inputValue(), 'G6P')
  await r.click('撤销')
  assert.equal(await p.locator('[name=products]').inputValue(), '')
  await r.fill(gly(3))
  await p.locator('#field-enzyme').focus()
  const beforeComposition = (await r.state()).events.length
  await p.locator('#field-enzyme').dispatchEvent('compositionstart')
  await p.keyboard.press('Enter')
  await p.locator('#field-enzyme').dispatchEvent('compositionend')
  assert.equal((await r.state()).events.length, beforeComposition)
  await p.keyboard.press('Enter')
  await r.expect('.success', '借助词库完成')
  console.log('✓ 桌面方向键、真实鼠标拖错、撤销、组词保护、Enter 提交与词库标记')
  await r.settle()
  const old = await r.state()
  await p.evaluate(() => {
    const orig = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'study') throw new DOMException('测试空间不足', 'QuotaExceededError')
      return orig.apply(this, args)
    }
  })
  await r.click('继续下一项')
  await r.expect('.save-state', '保存异常')
  await r.click('设置')
  await r.expect('.settings-dialog', '空间不足')
  await p.reload()
  assert.deepEqual((await r.state()).session, old.session)
  console.log('✓ 写入异常显示警告，重开保留上一次完整快照')
  const other = await p.context().newPage(),
    r2 = runner(other)
  await r2.goto(web.url)
  await r.click('继续下一项')
  await r.expect('.save-state', '保存异常')
  await r.click('设置')
  await r.expect('.settings-dialog', '另一窗口已有新进度')
  await other.close()
  console.log('✓ 并行窗口不会覆盖最新进度')
  const single = await b.newPage({ ...config, isMobile: false, hasTouch: false })
  const standalone = runner(single, false)
  await standalone.goto(pathToFileURL(path.resolve('artifacts/katalyst v' + version + '.html')).href)
  await standalone.expect('.storage', '本地单文件')
  await standalone.click('开始重建')
  await standalone.click('进入重建')
  await standalone.fill(gly(3))
  await standalone.click('核对答案')
  await standalone.expect('.success', '首次答对')
  console.log('✓ 无服务器的独立 HTML 文件可答题')
  const phone = await b.newPage({ ...config, viewport: { width: 390, height: 844 } })
  const mobile = runner(phone)
  await mobile.goto(web.url)
  await mobile.tap('[data-step=G03]')
  await mobile.expect('.details', 'PFK-1')
  await mobile.begin('single')
  await mobile.click('借助词库')
  const slot = phone.locator('[data-step="G03"][data-session-slot="enzyme"]')
  await mobile.tap('.session-choices .piece[title$=" · PFK-1"]')
  await slot.tap()
  assert.equal(await phone.locator('#field-enzyme').inputValue(), 'PFK-1')
  const targetBox = await slot.boundingBox(),
    panelBox = await phone.locator('.exercise-panel').boundingBox()
  assert.ok(targetBox.y + targetBox.height <= panelBox.y)
  await mobile.click('撤销')
  await mobile.click('收起词库')
  await mobile.fill({ enzyme: 'PFK1' })
  await mobile.snap('10-手机练习')
  await mobile.submit()
  await mobile.expect('.finish', '练习完成')
  assert.ok(await phone.evaluate(() => document.body.scrollWidth <= innerWidth))
  console.log('✓ 手机词库与地图分开显示、点选填空、撤销及手填')
  for (const a of [r, r2, standalone, mobile]) a.clean()
} finally {
  await b.close()
  await web.stop()
}
