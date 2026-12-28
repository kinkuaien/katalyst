import assert from 'node:assert/strict'
import { launch, site, config, runner } from './helpers.mjs'
import { gid, gly, glucoseSum } from './answers.mjs'

const web = await site()
const b = await launch('chrome')
try {
  const p = await b.newPage({
    ...config,
    hasTouch: false,
    isMobile: false,
    viewport: { width: 1440, height: 900 },
  })
  const r = runner(p, false)
  await r.goto(web.url)
  await r.begin()
  await r.select(gid(1))
  for (let i = 1; i <= 10; i++) {
    const { enzyme, products, direction, atp, nadh } = gly(i)
    await r.expect('.question-kicker', '第 ' + i + ' 步')
    await r.$('#field-enzyme').click()
    await p.keyboard.insertText(enzyme)
    if (products) {
      await p.keyboard.press('Enter')
      assert.equal(await p.evaluate(() => document.activeElement.id), 'field-products')
      await p.keyboard.insertText(products)
    }
    await p.keyboard.press('Enter')
    await r.expect('form .warn', '方向')
    await r.$('[data-dir="' + direction + '"]').press('Space')
    await r.fill({ atp, nadh })
    await r.$('button.submit').press('Enter')
    await r.expect('.feedback', '首次答对')
    await p.keyboard.press('ArrowRight')
  }
  await r.expect('.question', '核对整条通路')
  await r.fill(glucoseSum)
  await r.$('button.submit').press('Enter')
  await r.expect('.finish', '独立重建完成')
  await r.snap('21-键盘重建')
  const round = (await r.state()).rounds.at(-1)
  assert.equal(round.independent, true)
  assert.equal(round.first, 11)
  r.clean()
  console.log('PASS Mac 桌面视口用鼠标与键盘完成糖酵解十步和总账，漏项定位不扣分')
} finally {
  await b.close()
  await web.stop()
}
