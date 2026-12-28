import assert from 'node:assert/strict'
import { launch, site, config } from './helpers.mjs'
const s = await site()
const b = await launch()
try {
  const p = await b.newPage({ ...config, viewport: { width: 390, height: 844 } })
  p.setDefaultTimeout(4000)
  await p.goto(s.url)
  const tap = (name) => p.getByRole('button', { name, exact: true }).click()
  await tap('分子之旅')
  await tap('糖酵解')
  const scene = p.locator('.scene')
  for (let i = 1; i <= 19; i++) {
    assert.ok((await scene.innerText()).includes(i + ' / 19'))
    assert.equal(await p.locator('.transfer:visible').count(), 0)
    assert.ok(await p.locator('.journey .modal-body').evaluate((e) => e.scrollWidth <= e.clientWidth))
    await tap(i === 19 ? '从头看' : '下一步')
  }
  await tap('遮住酶名自测')
  await tap('GPI')
  await tap('HK')
  await tap('重试本轮错题 · 1 步')
  await tap('HK')
  assert.equal(await p.locator('.tour-retry').count(), 0)
  await tap('三羧酸循环')
  await tap('定位地图')
  await p.locator('.journey').waitFor({ state: 'detached' })
  await tap('收起详情')
  await tap('分子之旅')
  assert.ok((await scene.innerText()).includes('T01'))
  console.log('PASS 手机 19 步分子之旅、减弱动效、自测错题重试和地图定位')
} finally {
  await b.close()
  await s.stop()
}
