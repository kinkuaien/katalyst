import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
import { backup, readBackup } from '../src/domain/backup.ts'
import { lessonKey } from '../src/data/sugars.ts'
import { solutions } from '../src/domain/courseStudy.ts'
import { runner, site, launch } from './helpers.mjs'

const version = process.argv[2] || 'v0.10.0'
const previous = 'releases/katalyst ' + version + '/web'
if (!fs.existsSync(previous)) {
  if (process.env.REQUIRE_UPGRADE) throw Error('需要 ' + version + ' 离线版')
  console.warn('未找到 ' + version + '，跳过专用地图升级检查。')
  process.exit(0)
}
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'katalyst-map-'))
const copy = (dir) => fs.cpSync(dir, folder, { recursive: true, force: true })
copy(previous)
const web = await site(folder)
const browser = await launch('chrome')
try {
  const p = await browser.newPage({
    viewport: { width: 1366, height: 956 },
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  })
  const r = runner(p, false)
  const key = lessonKey('尿素循环')
  const mode = (name) => p.locator('.study-tools').getByText(name, { exact: true }).click()
  const open = async (name) => {
    await p.getByRole('searchbox').fill(name)
    await p.locator('.route-entry').filter({ hasText: name }).first().click()
  }
  const form = p.locator('.sugar-lab form')
  const first = form.locator('input').first()
  const tap = (text) => p.getByRole('button', { name: text, exact: true }).click()
  const drag = async (x, y, dx, dy) => {
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.waitForTimeout(160)
    assert.ok(await p.locator('.study-tools').isVisible())
    await p.mouse.move(x + dx, y + dy, { steps: 9 })
    await p.mouse.up()
  }
  await r.goto(web.url)
  await open('尿素循环')
  await mode('自由画布')
  const free = p.locator('.free-map .route-node').first()
  await free.waitFor()
  await p.waitForTimeout(250)
  const card = await free.boundingBox()
  await drag(card.x + card.width / 2, card.y + card.height / 2, 41, 18)
  const canvas = await p.locator('.free-map').boundingBox()
  await drag(canvas.x + 9, canvas.y + 11, 20, 12)
  await mode('完整重建')
  await first.fill('CPS1')
  await tap('核对答案')
  await p.getByLabel('跳到未完成的步骤').selectOption('1')
  await first.fill('第二步草稿')
  await tap('给我提示')
  if (version !== 'v0.10.0') {
    const mode = p.getByLabel('遮挡方式')
    await mode.selectOption('enzyme')
    await first.fill('保留单项草稿')
    await r.settle()
    await mode.selectOption('full')
    assert.equal(await first.inputValue(), '第二步草稿')
    await r.settle()
  }
  const old = await r.state()
  if (version !== 'v0.10.0') assert.ok(old.mapDrills && old.mapViews[key])
  assert.ok(old.sugarRounds[key].drafts[0].checked && old.sugarRounds[key].hint === 1)
  assert.ok(old.recall[key + '#0'] && old.coursePositions[key] && old.courseViews[key])
  copy('dist')
  await p.reload()
  await p.locator('.fixed-map .active-step').waitFor()
  const migrated = await r.state()
  for (const k of [
    'study',
    'sugarRounds',
    'recall',
    'coursePositions',
    'courseViews',
    'selected',
    'rounds',
    'events',
    'parked',
  ]) {
    assert.deepEqual(migrated[k], old[k], k)
  }
  if (version !== 'v0.10.0') {
    assert.deepEqual(migrated.mapViews, old.mapViews)
    assert.deepEqual(migrated.mapDrills, old.mapDrills)
    const mode = p.getByLabel('遮挡方式')
    await mode.selectOption('enzyme')
    assert.equal(await first.inputValue(), '保留单项草稿')
    await mode.selectOption('full')
  }
  assert.equal(await first.inputValue(), '第二步草稿')
  if (['v0.12.0', 'v0.13.0', 'v0.14.0', 'v0.15.0', 'v0.16.0', 'v0.16.1', 'v0.17.0'].includes(version)) {
    await r.tap('.network-practice')
    const dialog = p.locator('.network-dialog')
    const answer = dialog.locator('.sugar-lab form input').first()
    const mask = dialog.getByLabel('遮挡方式')
    await dialog.locator('.map-gate.active-step[data-id="1"]').waitFor()
    assert.equal(await answer.inputValue(), '第二步草稿')
    await mask.selectOption('enzyme')
    assert.equal(await answer.inputValue(), '保留单项草稿')
    await mask.selectOption('full')
    const fromNetwork = await r.state()
    for (const k of [
      'mapViews',
      'mapDrills',
      'sugarRounds',
      'study',
      'recall',
      'coursePositions',
      'courseViews',
    ]) {
      assert.deepEqual(fromNetwork[k], old[k], k)
    }
    await answer.fill('总图续写第二步')
    await r.settle()
    await p.reload()
    await dialog.locator('.map-gate.active-step[data-id="1"]').waitFor()
    assert.equal(await answer.inputValue(), '总图续写第二步')
    await dialog.getByRole('button', { name: '关闭对话框' }).click()
    assert.equal(await first.inputValue(), '总图续写第二步')
    await first.fill('第二步草稿')
  }
  const gate = (i) => p.locator('.fixed-map .map-gate[data-id="' + i + '"]')
  const target = p.locator('.fixed-map .map-pool.empty[title="第 1 步产物空位"]')
  const before = await target.boundingBox()
  await target.click()
  assert.equal(await first.inputValue(), 'CPS1')
  assert.deepEqual(await target.boundingBox(), before)
  const full = await r.state()
  const methods = p.getByLabel('遮挡方式')
  await methods.selectOption('enzyme')
  assert.equal(await form.locator('input').count(), 1)
  assert.equal(await p.locator('.map-pool.empty').count(), 0)
  assert.ok(!(await gate(0).innerText()).includes('CPS1'))
  await first.fill(solutions(key, 0)[0])
  await tap('核对答案')
  await tap('完成练习')
  await methods.selectOption('products')
  assert.equal(await p.locator('.map-pool.empty').count(), 1)
  assert.equal(await target.getAttribute('aria-label'), '01 ? · 第 1 步产物空位')
  await first.fill('单项草稿')
  await r.settle()
  await p.reload()
  assert.equal(await first.inputValue(), '单项草稿')
  await methods.selectOption('gap')
  assert.equal(await p.locator('.map-gate.unsolved').count(), 3)
  await first.fill('局部草稿')
  await methods.selectOption('full')
  assert.equal(await first.inputValue(), 'CPS1')
  const after = await r.state()
  assert.deepEqual(after.sugarRounds, full.sugarRounds)
  assert.deepEqual(after.recall, full.recall)
  assert.deepEqual(readBackup(backup(after)).mapDrills, after.mapDrills)
  await mode('探索地图')
  await r.safety()
  await tap('查看全图')
  await r.settle()
  const zoomed = await r.state()
  assert.ok(zoomed.mapViews[key].zoom < 1)
  await tap('定位当前步骤')
  await p.locator('.route-locator').waitFor()
  const centered = (await r.state()).mapViews[key]
  const box = await p.locator('.fixed-map').boundingBox()
  await drag(box.x + 6, box.y + box.height / 2, 35, 28)
  // React Flow dispatches move-end after the pointer is released. Check the
  // actual persisted displacement before comparing it with a cold reload.
  let shifted = await r.state()
  for (let attempt = 0; attempt < 30 && shifted.mapViews[key].x === centered.x; attempt++) {
    await p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())))
    shifted = await r.state()
  }
  assert.equal(Math.round(shifted.mapViews[key].x - centered.x), 35)
  assert.equal(Math.round(shifted.mapViews[key].y - centered.y), 28)
  assert.notDeepEqual(shifted.mapViews[key], zoomed.mapViews[key])
  const position = await gate(0).boundingBox()
  await mode('完整重建')
  assert.deepEqual(await gate(0).boundingBox(), position)
  await r.settle()
  await p.reload()
  await gate(0).waitFor()
  assert.deepEqual((await r.state()).mapViews[key], shifted.mapViews[key])
  assert.deepEqual(await gate(0).boundingBox(), position)
  await r.safety()
  await mode('自由画布')
  await free.waitFor()
  assert.deepEqual((await r.state()).coursePositions, old.coursePositions)
  await open('进食后的储能')
  await p.getByLabel('选择步骤').selectOption('85')
  await mode('完整重建')
  assert.equal(await p.locator('.fixed-map .active-step').getAttribute('data-id'), '85')
  await p.getByLabel('跳到未完成的步骤').selectOption('1')
  const graph = p.locator('.fixed-map')
  const ax = await graph.ariaSnapshot()
  assert.ok(!ax.includes('短链糖') && !ax.includes('PIP3'))
  assert.ok((await p.locator('.sugar-lab p').first().innerText()).includes('第 1 步的产物'))
  await p.getByLabel('跳转分段').selectOption({ index: 3 })
  assert.equal(await p.locator('.fixed-map .active-step').getAttribute('data-id'), '21')
  r.clean()
  console.log('PASS ' + version + ' 自由画布、乱序跳题、多份草稿、提示、错题、视野续存和原位遮挡')
} finally {
  await browser.close()
  await web.stop()
  fs.rmSync(folder, { recursive: true, force: true })
}
