import assert from 'node:assert/strict'
import { config, launch, runner, site } from './helpers.mjs'

const web = await site()
const sizes = [
  [320, 480],
  [320, 568],
  [360, 640],
  [375, 667],
  [393, 712],
  [390, 740],
  [402, 778],
  [390, 844],
  [412, 915],
  [430, 932],
  [600, 850],
  [768, 1024],
  [820, 1180],
  [844, 390],
]

// locator.tap() would scroll a clipped button into view and mask the regression.
async function visibleTarget(el) {
  const rect = await el.evaluate((node) => {
    const r = node.getBoundingClientRect()
    const panel = node.closest('.route-info').getBoundingClientRect()
    const x = r.left + r.width / 2,
      y = r.top + r.height / 2
    return {
      x,
      y,
      visible:
        r.top >= panel.top - 1 &&
        r.bottom <= Math.min(innerHeight, panel.bottom) + 1 &&
        node.contains(document.elementFromPoint(x, y)),
    }
  })
  assert.ok(rect.visible, (await el.getAttribute('class')) + JSON.stringify(rect))
  return rect
}

async function testCards(browser, network) {
  const p = await browser.newPage({
    ...config,
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  })
  const r = runner(p)
  try {
    await r.goto(web.url)
    await p.context().setOffline(true)
    if (network) {
      await r.tap('.map-tools button[title="代谢关系总图"]')
      await r.tap('.network-go')
      await p.locator('.network-rail').waitFor()
      await r.tap('.network-modes button:last-child')
    } else {
      await r.click('分步详图')
      await p.locator('.study-tools').getByText('完整重建', { exact: true }).tap()
    }
    const board = p.locator('.sugar-lab').last()
    const cards = board.locator('.piece')
    const search = board.locator('.piece-search')
    const button = (name) => board.getByRole('button', { name, exact: true })
    const map = p.locator(network ? '.network-map' : '.fixed-map').first()
    const submit = button('核对答案')
    const size = async (width, height) => {
      await p.setViewportSize({ width, height })
      await p.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
    }
    await cards.first().waitFor()
    await r.settle()
    for (const [w, h] of sizes) {
      await size(w, h)
      const before = await map.boundingBox()
      assert.ok(before && before.width > 0 && before.height > 0)
      await visibleTarget(submit)
      await button('搜索卡片').tap()
      await search.blur()
      await visibleTarget(search)
      await visibleTarget(submit)
      await search.fill('ＨＫ')
      await search.blur()
      assert.equal(await cards.count(), 1)
      assert.equal(await cards.first().getAttribute('title'), '己糖激酶 · HK')
      await visibleTarget(submit)
      await button('收起搜索').tap()
      await board.locator('[title="辅因子与变化"]').tap()
      await visibleTarget(submit)
      await board.locator('[title="酶与过程"]').tap()
      assert.deepEqual(await map.boundingBox(), before)
    }

    // Verify small-page traversal, cancellation and anchoring on rotation.
    await size(320, 568)
    const distinct = new Set()
    const total = Number(await board.locator('[title="酶与过程"] span').innerText())
    for (let page = 0; page < total; page++) {
      for (const card of await cards.all()) {
        const id = await card.getAttribute('title')
        assert(!distinct.has(id))
        distinct.add(id)
      }
      if (await button('下一页卡片').isDisabled()) break
      await button('下一页卡片').tap()
    }
    assert.equal(distinct.size, total)
    const selected = await cards.last().getAttribute('title')
    await cards.last().tap()
    for (const dims of [
      [844, 390],
      [390, 844],
      [320, 568],
    ]) {
      await size(...dims)
      assert.equal(await board.locator('.piece[aria-pressed=true]').getAttribute('title'), selected)
    }
    await button('取消选择').tap()
    await size(393, 712)
    await button('搜索卡片').tap()
    await search.fill('HK')
    await search.blur()
    await cards.first().tap()
    const gate = p.locator(
      network
        ? '.atlas-place[data-current] .map-gate[data-id="0"] .gate-caption'
        : '.fixed-map .active-step .gate-caption',
    )
    await gate.tap()
    const { x, y } = await visibleTarget(submit)
    await p.touchscreen.tap(x, y)
    await board.locator('[data-mark=wrong]').first().waitFor()
    assert.equal(await board.locator('form input').first().inputValue(), '己糖激酶')
    r.clean()
  } finally {
    await p.close()
  }
}

try {
  for (const engine of ['webkit', 'chrome']) {
    const browser = await launch(engine)
    try {
      for (const network of [true, false]) {
        await testCards(browser, network)
        console.log(
          'PASS',
          engine,
          network ? '总图' : '专用图',
          sizes.length,
          '组尺寸，原位搜索、卡片翻页、旋转和核对按钮命中',
        )
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  await web.stop()
}
