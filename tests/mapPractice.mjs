// Run the actual forms in a fresh, offline browser. This also checks the
// native-bundle web app, which embeds the same code and data.
import assert from 'node:assert/strict'
import { routes } from '../src/data/routes.ts'
import { savedRound } from '../src/domain/rebuild.ts'
import { choiceBank } from '../src/domain/choiceBank.ts'
import { molecule, sugars } from '../src/data/sugars.ts'
import { siteFor } from '../src/map/networkLayout.ts'
import { solutions } from '../src/domain/courseStudy.ts'
import { backup, readBackup } from '../src/domain/backup.ts'
import { launch, site, runner } from './helpers.mjs'

const useTiles = process.argv.includes('--choices')
const network = process.argv.includes('--network')
const pair = process.argv.includes('--pair')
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
    if (pair) {
      await p.getByLabel('遮挡方式').selectOption('pair')
      if (!useTiles && (await p.locator('.sugar-lab .piece-rack').count())) await r.click('手填')
      assert.deepEqual(await inspect(), before, name + ' 两项练习时位置变化')
    }
    const bank = choiceBank(sugars[key].steps)
    const { map } = siteFor(key)
    for (let i = 0; i < steps.length; i++) {
      const msg = name + ' 第 ' + (i + 1) + ' 步'
      const active = p.locator(drawing + ' .active-step')
      assert.equal(await active.getAttribute('data-id'), String(i), msg)
      const coords = await active.boundingBox()
      const answer = solutions(key, i)
      if (pair) {
        assert.deepEqual(
          await form.locator('[data-k]').evaluateAll((xs) => xs.map((x) => x.dataset.k)),
          ['0', '1'],
          msg,
        )
        assert.equal(await form.locator('select').count(), 0, msg)
        assert.equal(
          await p.locator('.piece-tabs [title="辅因子与变化"], .piece-rack[data-category=flow]').count(),
          0,
          msg,
        )
      }
      if (useTiles) {
        const card = (field, value, target) => {
          const tile = bank[field].find((t) => t.value === value)
          assert.ok(tile, msg)
          return {
            field,
            title: [tile.name, tile.short].filter(Boolean).join(' · '),
            target,
            count: bank[field].length,
          }
        }
        const gate = '.map-gate[data-id="' + i + '"]'
        const sequence = [
          card('enzyme', answer[0], gate),
          ...sugars[key].steps[i].outputs
            .map((id, j) =>
              card('product', molecule(id).short, '.map-pool[data-pool="' + map.gates[i].outputs[j] + '"]'),
            )
            .reverse(),
          ...(pair ? [] : [card('flow', answer[4], gate)]),
        ]
        // Traverse the UI's actual pages, without using the text fields or
        // assigning any state. Pointer capture is exercised in choiceDrag.
        await p.locator(drawing).evaluate(async (diagram, sequence) => {
          const click = async (el) => {
            if (!el || el.disabled) throw Error('不可操作的选项或空位')
            el.click()
            await Promise.resolve()
          }
          const rack = document.querySelector('.sugar-lab .piece-rack')
          for (const { field, title, target, count } of sequence) {
            if (rack.dataset.category !== field)
              throw Error('意外的卡片类别 ' + rack.dataset.category + ' / ' + title)
            const button = (label) => rack.querySelector('button[aria-label="' + label + '"]')
            const piece = () => [...rack.querySelectorAll('.piece')].find((el) => el.title === title)
            if (!piece()) {
              for (let j = 0; !button('上一页卡片').disabled && j < count; j++)
                await click(button('上一页卡片'))
              for (let j = 0; !piece() && !button('下一页卡片').disabled && j < count; j++)
                await click(button('下一页卡片'))
            }
            const tile = piece()
            if (!tile || tile.scrollWidth > tile.clientWidth + 1) throw Error('卡片缺失或溢出 ' + title)
            await click(tile)
            await click(diagram.querySelector(target))
          }
        }, sequence)
      } else {
        await form.locator('input').nth(0).fill(answer[0])
        await form.locator('input').nth(1).fill(answer[1])
      }
      for (let j = 0; !pair && j < (useTiles ? 2 : 3); j++)
        await form
          .locator('select')
          .nth(j)
          .selectOption(answer[j + 2])
      if (useTiles)
        assert.deepEqual(
          await form.locator('input, select').evaluateAll((els) => els.map((el) => el.value)),
          pair ? answer.slice(0, 2) : answer,
          msg,
        )
      await form.getByText('核对答案', { exact: true }).click()
      assert.equal(await active.getAttribute('data-id'), String(i), msg)
      assert.ok((await active.getAttribute('aria-label')).endsWith('已揭示'), msg)
      assert.deepEqual(await active.boundingBox(), coords, msg + ' 核对后移动')
      assert.equal(await p.locator(drawing + ' .map-gate.unsolved').count(), steps.length - i - 1, msg)
      await form
        .getByText(i + 1 === steps.length ? (pair ? '完成练习' : '进入收支核对') : '下一步', {
          exact: true,
        })
        .click()
      total++
    }
    assert.equal(await p.locator(drawing + ' .map-pool.empty').count(), 0, name)
    if (pair) {
      await p.getByText('酶和产物练习完成', { exact: true }).waitFor()
      assert.equal(await form.count(), 0, name)
      const saved = await r.state()
      const round = savedRound(saved, key, 'pair')
      assert.equal(round.index, steps.length)
      assert.deepEqual(round.missed, [])
      assert.deepEqual(round.ledger, [])
      assert.equal(saved.sugarRounds?.[key], undefined)
      assert.equal(saved.recall?.[key + '#' + steps.length], undefined)
      assert.deepEqual(readBackup(backup(saved)).mapDrills, saved.mapDrills)
      r.clean()
      console.log('PASS', ++count, name, steps.length, '酶和产物')
      continue
    }
    const net = solutions(key, steps.length)
    for (const [j, v] of net.entries()) {
      if (useTiles)
        await form.locator('.amount-options').nth(j).getByRole('button', { name: v, exact: true }).click()
      else await form.locator('input').nth(j).fill(v)
    }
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
  console.log(
    network ? '总图' : '专用图',
    pair
      ? 'PASS 55 条通路，669 步酶和产物、无收支、离线保存和备份'
      : 'PASS 55 条通路，669 次原位作答、55 次收支核对、离线保存和备份',
  )
} finally {
  await browser.close()
  await web.stop()
}
