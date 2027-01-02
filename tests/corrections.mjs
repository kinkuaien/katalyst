// Exercises deliberately wrong answers. Do not read a real device's storage.
import assert from 'node:assert/strict'
import { config, runner, launch, site } from './helpers.mjs'
import { gly } from './answers.mjs'
import { routes } from '../src/data/routes.ts'
import { solutions } from '../src/domain/courseStudy.ts'
import { siteFor } from '../src/map/networkLayout.ts'
import { backup, readBackup } from '../src/domain/backup.ts'

const key = routes[0].key
const web = await site()
const desktop = {
  ...config,
  hasTouch: false,
  isMobile: false,
  serviceWorkers: 'block',
  viewport: { width: 1366, height: 900 },
}
async function classic(browser) {
  const p = await browser.newPage(desktop)
  const r = runner(p, false)
  await r.goto(web.url)
  await r.begin()
  await r.select('G04')
  const diagram = p.locator('.diagram')
  const step = diagram.locator('.edge-hit[data-step=G04]')
  const errors = diagram.locator('[data-mark=wrong]')
  await r.fill({ enzyme: 'GPI', products: 'G6P + DHAP', direction: '→', atp: 1, nadh: 2 })
  assert.equal(await errors.count(), 0)
  await r.submit()
  assert.equal(await step.getAttribute('data-mark'), 'wrong')
  assert.match(await step.locator('.enz > span[data-mark=wrong]').first().innerText(), /GPI/)
  assert.match(await step.locator('.count-errors').innerText(), /方向.*收支/)
  for (const [mark, answer] of [
    ['wrong', 'G6P'],
    ['right', 'DHAP'],
  ]) {
    const slot = diagram.locator('.metabolite[data-node="slot-G04"][data-mark=' + mark + ']')
    assert.match(await slot.innerText(), new RegExp(answer))
  }
  await r.safety()
  await r.fill({ enzyme: 'ALDO' })
  assert.equal(await step.locator('.enz > span[data-mark=wrong]').count(), 1)
  assert.equal(await diagram.locator('.metabolite[data-mark=wrong]').count(), 1)
  await r.fill(gly(4))
  await r.submit()
  assert.equal(await errors.count(), 0)
  r.clean()
  await p.close()
  console.log('经典图 · 方向、收支、酶与产物左右分支')
}

async function detailed(browser) {
  const p = await browser.newPage(desktop)
  const r = runner(p, false)
  await r.goto(web.url)
  await r.click('完整重建')
  const lab = p.locator('.sugar-lab').last()
  const action = (name) => lab.getByRole('button', { name, exact: true }).click()
  const form = lab.locator('form')
  const mode = p.getByLabel('遮挡方式').last()
  const check = () => lab.getByRole('button', { name: '核对答案' }).click()
  const field = (k) => form.locator('[data-k="' + k + '"] :is(input,select)')
  const wrong = '[data-mark=wrong]'
  const surface = p.locator('.fixed-map')
  const gate = surface.locator('.map-gate[data-id="0"]')
  await action('手填')
  await field(0).fill('PFK-1')
  await field(1).fill('PEP')
  await field(2).selectOption('⇌')
  await field(3).selectOption('2')
  assert.equal(await surface.locator(wrong).count(), 0)
  await check()
  assert.equal(await form.locator('[aria-invalid=true]').count(), 5)
  assert.equal(await gate.getAttribute('data-mark'), 'wrong')
  assert.match(await gate.locator('.gate-caption').innerText(), /方向·次数·辅因子/)
  assert.match(await form.getByRole('status').innerText(), /请检查酶或过程、产物、方向、次数、辅因子/)
  assert.equal(await surface.locator('.map-pool.destination' + wrong).count(), 1)
  assert.ok(await surface.locator('.route-wire.material' + wrong).count())
  await r.safety()
  await field(0).fill('HK')
  assert.equal(await gate.locator('strong' + wrong).count(), 0)
  assert.equal(await form.locator('[aria-invalid=true]').count(), 4)
  const saved = (await r.state()).sugarRounds
  await mode.selectOption('pair')
  assert.deepEqual(await form.locator('[data-k]').evaluateAll((items) => items.map((el) => el.dataset.k)), [
    '0',
    '1',
  ])
  assert.equal(await surface.locator(wrong).count(), 0)
  await p.getByLabel('跳到未完成的步骤').selectOption('3')
  await field(0).fill('ALDO')
  await field(1).fill('DHAP + PEP')
  await check()
  const [gap, dhap] = siteFor(key).map.gates[3].outputs
  const branch = (scope, k) => scope.locator('.destination[data-pool="' + k + '"]')
  const marks = async (scope) => {
    await branch(scope, gap).waitFor()
    assert.equal(await branch(scope, gap).getAttribute('data-mark'), 'wrong')
    assert.match(await branch(scope, gap).innerText(), /PEP/)
    assert.equal(await branch(scope, dhap).getAttribute('data-mark'), 'right')
    assert.match(await branch(scope, dhap).innerText(), /DHAP/)
    assert.equal(await scope.locator('.map-gate' + wrong).count(), 0)
    assert.equal(await scope.locator('.route-wire' + wrong).count(), 0)
  }
  await marks(surface)
  await r.click('总图重建')
  const dialog = p.locator('.network-dialog')
  const active = dialog.locator('.atlas-place[data-current]')
  await marks(active)
  await r.settle()
  await p.reload()
  await marks(active)
  assert.equal(await mode.inputValue(), 'pair')
  const before = await r.state()
  assert.deepEqual(readBackup(backup(before)).mapDrills, before.mapDrills)
  await action('拖选')
  assert.equal(await lab.locator('.piece-tabs [aria-pressed]').count(), 2)
  async function fixBranch() {
    await branch(active, gap).click()
    const search = lab.locator('.piece-search')
    if (!(await search.count())) await action('搜索卡片')
    await search.fill('GAP')
    await lab.locator('.piece[title$="· GAP"]').click()
    assert.equal(await active.locator('.destination' + wrong).count(), 0)
    assert.equal(await field(1).inputValue(), 'GAP + DHAP')
  }
  await fixBranch()
  await action('撤回')
  await marks(active)
  await fixBranch()
  await check()
  await r.expect('.piece-success', '本步正确')
  await action('下一步')
  await mode.selectOption('full')
  assert.deepEqual((await r.state()).sugarRounds, saved)
  await active.locator('.map-pool' + wrong).waitFor()
  await action('手填')
  const answer = solutions(key, 0)
  await field(1).fill(answer[1])
  for (const k of [2, 3, 4]) await field(k).selectOption(answer[k])
  await check()
  assert.equal(await active.locator(wrong).count(), 0)
  await action('下一步')
  const map = dialog.locator('.network-map')
  const rect = await map.boundingBox()
  await p.mouse.move(rect.x + 55, rect.y + 80)
  await p.mouse.down()
  await p.mouse.move(rect.x + rect.width - 75, rect.y + 80, { steps: 10 })
  await p.mouse.up()
  await r.settle()
  const visible = async () =>
    active
      .locator('.active-step')
      .evaluateAll(
        (els, max) => els.length > 0 && els[0].getBoundingClientRect().left < max,
        rect.x + rect.width,
      )
  assert.ok(!(await visible()), '平移后当前题应在视野外')
  await check()
  await active.locator('.active-step' + wrong).waitFor()
  assert.ok(await visible(), '答错后应重新定位')
  await r.safety()
  r.clean()
  await p.close()
  console.log('分步图和总图 · 五项与两项、跨图重开、撤回、点卡改错和平移后重新定位')
}

async function phone(browser) {
  for (const [width, height] of [
    [390, 844],
    [375, 667],
    [320, 568],
    [568, 320],
    [820, 388],
  ]) {
    const p = await browser.newPage({ ...config, serviceWorkers: 'block', viewport: { width, height } })
    const r = runner(p)
    await r.goto(web.url)
    await r.tap('.action')
    await r.tap('[data-mode=pair]')
    await r.click('进入重建')
    const lab = p.locator('.sugar-lab').last()
    const action = (name) => lab.getByRole('button', { name, exact: true }).click()
    const mode = p.getByLabel('遮挡方式').last()
    const button = lab.getByRole('button', { name: '核对答案' })
    const visible = async (label) => {
      await r.settle()
      await p.waitForTimeout(125)
      const bounds = await button.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        const rail = el.closest('.route-info').getBoundingClientRect()
        return [
          rect.left - rail.left,
          rail.right - rect.right,
          rect.top - rail.top,
          rail.bottom - rect.bottom,
        ]
      })
      assert.ok(
        bounds.every((d) => d >= -1),
        width + ' ' + label + ' ' + JSON.stringify(bounds),
      )
    }
    for (const phase of ['分步图', '总图']) {
      if (phase === '总图') {
        await r.click('总图重建')
        await p.locator('.network-info').waitFor()
      }
      await mode.selectOption('full')
      await mode.selectOption('pair')
      await visible(phase + '拖选')
      await button.tap()
      await visible(phase + '错项')
      await action('手填')
      await visible(phase + '手填')
      await action('拖选')
    }
    r.clean()
    await p.close()
    console.log('两项模式 · 核对按钮 ' + width + ' × ' + height)
  }
}

try {
  const chrome = await launch('chrome')
  try {
    await classic(chrome)
    await detailed(chrome)
  } finally {
    await chrome.close()
  }
  const mobile = await launch('webkit')
  try {
    await phone(mobile)
  } finally {
    await mobile.close()
  }
} finally {
  await web.stop()
}
