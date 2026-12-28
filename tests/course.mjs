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
  await tap('课件通路')
  await p.context().setOffline(true)
  const find = p.getByRole('searchbox')
  await find.fill('990')
  await p.locator('.course-link').filter({ hasText: '尿素循环' }).click()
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
  await tap('目录')
  await find.fill('')
  assert.equal(await p.locator('.course-link').count(), routes.length)
  for (const [i, r] of routes.entries()) {
    await p.locator('.course-link').nth(i).click()
    assert.deepEqual(await p.locator('.course-card b').allTextContents(), [
      r.start,
      ...r.steps.map((x) => x.to),
    ])
    assert.ok(
      await p
        .locator('.course .modal-body')
        .evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollTop === 0),
      r.name,
    )
    await tap('目录')
  }
  console.log('PASS', routes.length, '条通路手机离线浏览、页码搜索、遮挡和重练')
} finally {
  await b.close()
  await siteInfo.stop()
}
