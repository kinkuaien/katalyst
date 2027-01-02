import assert from 'node:assert/strict'
import { routes } from '../src/data/routes.ts'
import { molecule, sugars } from '../src/data/sugars.ts'
import { solutions } from '../src/domain/courseStudy.ts'
import { backup, readBackup } from '../src/domain/backup.ts'
import { siteFor } from '../src/map/networkLayout.ts'
import { config, launch, runner, site } from './helpers.mjs'

const web = await site()
const gly = routes[0].key
const urea = routes.find((r) => r.name === '尿素循环').key

async function exercise(mode, width, height, dedicated = false) {
  const touch = mode !== 'mouse'
  const browser = await launch(mode === 'tap' ? 'webkit' : 'chrome')
  const p = await browser.newPage({
    ...config,
    hasTouch: touch,
    isMobile: touch,
    viewport: { width, height },
    serviceWorkers: 'block',
  })
  const r = runner(p, touch)
  const board = p.locator('.sugar-lab').last()
  const rack = board.locator('.piece-rack')
  const form = board.locator('form')
  const diagram = p.locator(dedicated ? '.fixed-map' : '.atlas-place[data-current]')
  const gate = (i) => diagram.locator('.map-gate[data-id="' + i + '"] .gate-caption')
  const spot = (key, i, j = 0) =>
    diagram.locator('.map-pool[data-pool="' + siteFor(key).map.gates[i].outputs[j] + '"]')
  const press = (el) => (touch ? el.tap() : el.click())
  const click = (name) => press(board.getByRole('button', { name, exact: true }))
  const jump = (i) => p.locator('.network-steps select').first().selectOption(String(i))
  const box = async (el) => {
    const b = await el.boundingBox()
    assert.ok(b, '空位应在当前缩放级别可见')
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }
  const chip = async (text) => {
    const el = rack.locator('.piece').filter({ hasText: text }).first()
    if (!(await el.count())) {
      const input = rack.locator('.piece-search')
      if (!(await input.count())) await click('搜索卡片')
      await input.fill(text)
      await input.blur()
    }
    await el.waitFor()
    return el
  }
  const cdp = mode === 'finger' ? await p.context().newCDPSession(p) : undefined
  const touchMove = (type, point) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [{ ...point, id: 1 }] : [] })
  async function drag(text, target, cancel = false) {
    const from = await chip(text)
    if (mode === 'tap') {
      await press(from)
      await press(target)
      return
    }
    await from.scrollIntoViewIfNeeded()
    const a = await box(from),
      b = await box(target)
    assert.ok(
      await target.evaluate((el, { x, y }) => {
        const slot = document.elementFromPoint(x, y)?.closest('[data-rack-slot]')
        return !!slot && slot === el.closest('[data-rack-slot]')
      }, b),
      text + ' 的空位被遮挡 ' + JSON.stringify(b),
    )
    if (cdp) await touchMove('touchStart', a)
    else {
      await p.mouse.move(a.x, a.y)
      await p.mouse.down()
    }
    for (let i = 1; i <= 6; i++) {
      const x = a.x + ((b.x - a.x) * i) / 6,
        y = a.y + ((b.y - a.y) * i) / 6
      if (cdp) await touchMove('touchMove', { x, y })
      else await p.mouse.move(x, y)
    }
    if (cdp) await touchMove(cancel ? 'touchCancel' : 'touchEnd')
    else {
      if (cancel) await p.keyboard.press('Escape')
      await p.mouse.up()
    }
    assert.equal(
      await p.locator('[data-over],[data-moving],[data-carry],.piece-preview:visible').count(),
      0,
    )
  }
  async function answers() {
    return form.locator('input,select').evaluateAll((fields) => fields.map((f) => f.value))
  }
  try {
    await r.goto(web.url)
    await p.context().setOffline(true)
    if (dedicated) await r.click('完整重建')
    else {
      await r.tap('.map-tools button[title="代谢关系总图"]')
      await r.tap('.network-go')
      await p.locator('.network-rail').waitFor()
      await r.tap('.network-modes button:last-child')
    }
    await rack.waitFor()
    await gate(0).waitFor()
    await r.settle()
    const hk = await chip('己糖激酶')
    assert.equal(await hk.getAttribute('title'), '己糖激酶 · HK')
    if (mode !== 'tap') {
      await drag('己糖激酶', gate(0), true)
      await drag('己糖激酶', spot(gly, 0))
      assert.deepEqual(await answers(), ['', '', '', '', ''])
    }
    if (mode === 'mouse') {
      await click('搜索卡片')
      await rack.locator('.piece-search').fill('ＰＦＫ‑１')
      await p.keyboard.press('Enter')
      assert.equal(await rack.locator('.piece').count(), 1)
      assert.equal(await rack.locator('.piece small').textContent(), 'PFK-1')
      assert.equal(await board.locator('[data-mark]').count(), 0)
      await p.keyboard.press('Escape')
      assert.equal(await rack.locator('.piece-search').count(), 0)
      await r.safety()
      await press(await chip('己糖激酶'))
      await form.locator('input').first().focus()
      await p.keyboard.press('Enter')
      assert.equal((await answers())[0], '己糖激酶')
      assert.equal(await board.locator('[data-mark]').count(), 0)
      await click('撤回')
    }
    await drag('己糖激酶', gate(0))
    assert.equal((await answers())[0], '己糖激酶')
    assert.match(await gate(0).innerText(), /HK/)
    await click('撤回')
    assert.equal((await answers())[0], '')
    await press(gate(0))
    await press(await chip('己糖激酶'))
    assert.equal((await answers())[0], '己糖激酶')
    if (touch) {
      await drag('G6P', spot(gly, 0))
      await drag('ATP → ADP', gate(0))
      assert.deepEqual(await answers(), ['己糖激酶', 'G6P', '', '', 'ATP → ADP + H⁺'])
      await click('手填')
      assert.equal(await rack.count(), 0)
      assert.equal((await answers())[1], 'G6P')
      await click('拖选')
      await r.settle()
      await p.context().setOffline(false)
      await p.reload()
      await rack.waitFor()
      assert.equal((await answers())[1], 'G6P')
      assert.match(await spot(gly, 0).innerText(), /G6P/)
      await form.locator('select').nth(0).selectOption('→')
      await form.locator('select').nth(1).selectOption('1')
      await click('核对答案')
      await click('下一步')
      assert.deepEqual(await answers(), ['', '', '', '', ''])
    } else {
      const before = await box(gate(1))
      await press(rack.locator('[title="酶与过程"]'))
      await drag('GPI', gate(1))
      assert.deepEqual(await box(gate(1)), before)
      const saved = await r.state()
      assert.equal(saved.sugarRounds[gly].drafts[0].answers[0], '己糖激酶')
      assert.equal(saved.recall?.[gly + '#0'], undefined)
      assert.deepEqual(readBackup(backup(saved)).sugarRounds, saved.sugarRounds)
      await jump(0)
      assert.equal((await answers())[0], '己糖激酶')
      const list = sugars[gly].steps
      for (let i = 0; i < list.length; i++) {
        const s = list[i]
        const answer = solutions(gly, i)
        await gate(i).waitFor()
        assert.equal(await diagram.locator('.active-step').getAttribute('data-id'), String(i))
        if (i === 3) {
          const mode = p.getByLabel('遮挡方式')
          await mode.selectOption('products')
          for (const [j, id] of s.outputs.entries()) await drag(molecule(id).short, spot(gly, i, 1 - j))
          const saved = await r.state()
          assert.deepEqual(readBackup(backup(saved)).mapDrills, saved.mapDrills)
          await click('核对答案')
          await r.expect('.piece-note', '请检查分支上的位置')
          assert.equal(await diagram.locator('.map-pool.empty[data-mark=wrong]').count(), 2)
          assert.equal(await diagram.locator('.map-gate[data-mark=wrong]').count(), 0)
          for (const [j, id] of s.outputs.entries()) await drag(molecule(id).short, spot(gly, i, j))
          await click('核对答案')
          assert.equal(await diagram.locator('[data-mark=wrong]').count(), 0)
          await click('完成练习')
          await mode.selectOption('full')
        }
        await drag(s.cat[0], gate(i))
        for (let j = s.outputs.length - 1; j >= 0; j--)
          await drag(molecule(s.outputs[j]).short, spot(gly, i, j))
        await drag(s.flow, gate(i))
        for (let j = 0; j < 2; j++)
          await form
            .locator('select')
            .nth(j)
            .selectOption(answer[j + 2])
        assert.deepEqual(await answers(), answer)
        await click('核对答案')
        await click(i + 1 === list.length ? '进入收支核对' : '下一步')
      }
      const amounts = solutions(gly, list.length)
      for (const [i, value] of amounts.entries())
        await press(
          form.locator('.amount-options').nth(i).getByRole('button', { name: value, exact: true }),
        )
      await click('核对收支')
      await board.getByText('重建完成', { exact: true }).waitFor()
      const result = (await r.state()).sugarRounds[gly]
      assert.deepEqual(result.ledger, amounts)
      assert.deepEqual(result.missed, [])
      await p.locator('.network-tools select').selectOption(urea)
      await jump(7)
      await r.click('查看整条通路')
      await r.settle()
      if (!(await p.locator('.return-to-slots').count())) await r.click('缩小总图')
      await p.locator('.return-to-slots').waitFor()
      await r.tap('.return-to-slots')
      await gate(7).waitFor()
      assert.equal(await diagram.locator('.active-step').getAttribute('data-id'), '7')
      await p.getByLabel('遮挡方式').selectOption('products')
      const pi = spot(urea, 7)
      await drag('Pi', pi)
      assert.match(await pi.innerText(), /1\/2/)
      await drag('Pi', pi)
      assert.deepEqual(await answers(), ['Pi + Pi'])
      assert.match(await pi.innerText(), /2\/2/)
      await click('核对答案')
      await click('完成练习')
      assert.equal((await r.state()).sugarRounds[gly].index, 10)
    }
    r.clean()
    console.log('PASS', mode, width, dedicated ? '专用图' : '总图', '拖选、点选、草稿、核对')
  } catch (e) {
    console.error(mode, await answers(), await rack.locator('.piece-note').allTextContents())
    if (process.env.QA_DIR) await p.screenshot({ path: process.env.QA_DIR + '/choice-' + mode + '.png' })
    throw e
  } finally {
    await browser.close()
  }
}

try {
  await exercise('mouse', 1366, 940)
  await exercise('finger', 1024, 768, true)
  await exercise('tap', 390, 844)
} finally {
  await web.stop()
}
