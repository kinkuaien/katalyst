import assert from 'node:assert/strict'
import { routes } from '../src/data/routes.ts'
import { launch, site, config } from './helpers.mjs'
assert.equal(new Set(routes.map((r) => r.name)).size, routes.length)
for (const r of routes) {
  const [a, z] = r.pages.split('–').map(Number)
  assert.ok(a > 0 && a <= z && z <= 1145 && r.start && r.steps.length && r.note, r.name)
  for (const s of r.steps) assert.ok(s.to && s.via, r.name)
}
const b = await launch(),
  siteInfo = await site()
try {
  const p = await b.newPage({ ...config, viewport: { width: 390, height: 844 } })
  p.setDefaultTimeout(3500)
  await p.goto(siteInfo.url)
  const tap = (name) => p.getByRole('button', { name, exact: true }).click()
  await tap('通路导航')
  assert.equal(await p.getByText('课件通路', { exact: true }).count(), 0)
  for (const btn of await p
    .locator('.path-heading[aria-expanded=false]')
    .all()
    .then((a) => a.reverse()))
    await btn.click()
  assert.equal(await p.locator('.route-entry').count(), 55)
  await p.context().setOffline(true)
  const find = p.getByRole('searchbox')
  await find.fill('990')
  await p.locator('.route-entry').filter({ hasText: '尿素循环' }).click()
  await tap('复习')
  await tap('逐步说明与遮挡自测')
  await tap('遮挡自测')
  await tap('回想下一站，查看答案')
  await tap('再练一次')
  for (let i = 1; i < routes.find((r) => r.name === '尿素循环').steps.length; i++) {
    await tap('回想下一站，查看答案')
    await tap('记住了')
  }
  await tap('重练 1 步')
  await tap('回想下一站，查看答案')
  await tap('继续')
  for (const r of routes) {
    await tap('通路导航')
    await find.fill(r.name)
    await p.locator('.route-entry').filter({ hasText: r.name }).first().click()
    const tools = p.locator('.study-tools')
    assert.equal(await tools.locator('button').count(), 7)
    if (!r.full) {
      await p.locator('.active-step').waitFor()
      assert.equal(await p.locator('.route-node').count(), r.steps.length)
    }
    await tools.getByText('分子之旅').click()
    await p.locator('.volume canvas').waitFor()
    await tools.getByText('完整重建').click()
    await p.locator('.sugar-lab form input').first().waitFor()
    await tools.getByText('自由画布').click()
    await p.locator('.route-node').first().waitFor()
    await tools.getByText('限时考试').click()
    await p.getByText('开始考试').waitFor()
    await tools.getByText('复习').click()
    await p.getByText('全程复测').waitFor()
    await tools.locator('.references').click()
    assert.deepEqual(await p.locator('.course-card b').allTextContents(), [
      r.start,
      ...r.steps.map((x) => x.to),
    ])
    assert.ok(
      await p
        .locator('.route-scroll')
        .evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollTop === 0),
      r.name,
    )
  }
  console.log('PASS', routes.length, '条通路手机离线浏览、页码搜索、遮挡和重练')
} finally {
  await b.close()
  await siteInfo.stop()
}
