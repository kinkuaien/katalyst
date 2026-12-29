// Run the actual forms in a fresh, offline browser. This also checks the
// native-bundle web app, which embeds the same code and data.
import assert from 'node:assert/strict'
import { routes } from '../src/data/routes.ts'
import { solutions } from '../src/domain/courseStudy.ts'
import { backup, readBackup } from '../src/domain/backup.ts'
import { launch, site, runner } from './helpers.mjs'

const network = process.argv.includes('--network')
const diagram = network ? '.network-map' : '.fixed-map'
const drawing = network ? '.atlas-place[data-current]' : '.fixed-map'
const browser = await launch('chrome'),
  web = await site()
try {
  const p = await browser.newPage({
    viewport: { width: 1366, height: 940 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  const r = runner(p, false)
  await r.goto(web.url)
  await p.context().setOffline(true)
  if (network) {
    await r.tap('.network-open')
    await p.locator('.network-sheet').waitFor()
  }
  const form = p.locator((network ? '.network-dialog' : '.dedicated-map') + ' .sugar-lab form')
  const inspect = () =>
    p.locator(drawing).evaluate((el) => {
      const coords = (e) => {
        const a = e.getBoundingClientRect()
        return [a.x, a.y, a.width, a.height].map((v) => Math.round(v * 100) / 100)
      }
      return [
        coords(el.closest('.network-map,.fixed-map')),
        ...[...el.querySelectorAll('.map-pool,.map-gate,.gate-caption,.map-zone')].map(coords),
      ]
    })
  const mode = (text) => p.locator('.study-tools').getByText(text, { exact: true }).click()
  let count = 0,
    total = 0
  for (const { key, name, steps, full } of routes) {
    if (network) {
      if (count) await r.tap('.network-modes button:first-child')
      if ((await p.locator('.network-tools select').inputValue()) === key) await r.tap('.network-go')
      else await p.locator('.network-tools select').selectOption(key)
      await p.locator('.atlas-place[data-current][data-route-key="' + key + '"] .active-step').waitFor()
    } else {
      await p.getByRole('searchbox').fill(name)
      await p.locator('.route-entry').filter({ hasText: name }).first().click()
      if (full) await p.getByRole('button', { name: '分步详图' }).click()
    }
    await p.locator(drawing + ' .active-step').waitFor()
    await r.settle()
    await p.waitForFunction(
      (q) => document.querySelector(q + ' .react-flow__viewport').style.transform.includes('translate('),
      diagram,
    )
    await p.evaluate(
      () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res()))),
    )
    const before = await inspect()
    if (network) await r.tap('.network-modes button:last-child')
    else await mode('完整重建')
    await form.waitFor()
    assert.deepEqual(await inspect(), before, name + ' 遮挡时位置变化')
    const hidden = await p.locator(diagram).evaluate((el) => ({
      gates: [...el.querySelectorAll('.map-gate')].every(
        (b) => b.title.endsWith('待重建') && b.querySelector('.gate-caption')?.textContent === '待填',
      ),
      slots: [...el.querySelectorAll('.map-pool.empty')].every(
        (b) =>
          b.title.endsWith('产物空位') &&
          b.getAttribute('aria-label').endsWith(b.title) &&
          b.textContent.endsWith('?') &&
          !b.querySelector('svg'),
      ),
      clues: el.querySelectorAll('.route-wire.material[marker-start],.route-wire.material[marker-end]')
        .length,
      inset: el.querySelector('.route-locator')?.textContent ?? '',
    }))
    assert.deepEqual(hidden, { gates: true, slots: true, clues: 0, inset: '' }, name + ' 空位泄露')
    for (let i = 0; i < steps.length; i++) {
      const msg = name + ' 第 ' + (i + 1) + ' 步'
      const active = p.locator(drawing + ' .active-step')
      assert.equal(await active.getAttribute('data-id'), String(i), msg)
      const coords = await active.boundingBox()
      const answer = solutions(key, i)
      await form.locator('input').nth(0).fill(answer[0])
      await form.locator('input').nth(1).fill(answer[1])
      for (let j = 0; j < 3; j++)
        await form
          .locator('select')
          .nth(j)
          .selectOption(answer[j + 2])
      await form.getByText('核对答案', { exact: true }).click()
      assert.equal(await active.getAttribute('data-id'), String(i), msg)
      assert.ok((await active.getAttribute('aria-label')).endsWith('已揭示'), msg)
      assert.deepEqual(await active.boundingBox(), coords, msg + ' 核对后移动')
      assert.equal(await p.locator(drawing + ' .map-gate.unsolved').count(), steps.length - i - 1, msg)
      await form.getByText(i + 1 === steps.length ? '进入收支核对' : '下一步', { exact: true }).click()
      total++
    }
    assert.equal(await p.locator(drawing + ' .map-pool.empty').count(), 0, name)
    const net = solutions(key, steps.length)
    for (const [j, v] of net.entries()) await form.locator('input').nth(j).fill(v)
    await form.getByText('核对收支', { exact: true }).click()
    await p.locator('.sugar-lab').getByText('重建完成', { exact: true }).waitFor()
    const saved = await r.state()
    assert.equal(saved.sugarRounds[key].index, steps.length)
    if (network) {
      assert.equal(saved.network.key, key)
      assert.equal(saved.network.mode, 'practice')
      assert.deepEqual(readBackup(backup(saved)).network, saved.network)
      assert.equal(saved.study, undefined)
      assert.ok(saved.recall[key + '#' + steps.length])
    }
    assert.deepEqual(saved.sugarRounds[key].missed, [])
    assert.deepEqual(saved.sugarRounds[key].ledger, net)
    assert.deepEqual(readBackup(backup(saved)).sugarRounds, saved.sugarRounds)
    r.clean()
    console.log('PASS', ++count, name, steps.length)
  }
  assert.equal(count, 55)
  assert.equal(total, 669)
  console.log(network ? '总图' : '专用图', 'PASS 55 条通路，669 次原位作答、55 次收支核对、离线保存和备份')
} finally {
  await browser.close()
  await web.stop()
}
