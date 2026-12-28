import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
import { launch, site, runner } from './helpers.mjs'
import { readBackup, backup } from '../src/domain/backup.ts'
import { lessonKey } from '../src/data/sugars.ts'

const previous = 'releases/katalyst v0.9.0/web'
if (!fs.existsSync(previous)) {
  if (process.env.REQUIRE_UPGRADE) throw Error('需要 v0.9.0 离线版')
  console.warn('未找到 v0.9.0，跳过上一版升级检查。')
  process.exit(0)
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'katalyst-nav-'))
const serve = (dir) => fs.cpSync(dir, tmp, { recursive: true, force: true })
serve(previous)
const web = await site(tmp),
  b = await launch('chrome')
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' })
  const r = runner(p, false)
  p.setDefaultTimeout(5000)
  const key = lessonKey('尿素循环')
  await p.goto(web.url)
  await p.locator('.tour-open').click()
  await p.locator('.sugar-picker').selectOption(key)
  await p.locator('.sugar-tabs').getByText('完整重建').click()
  const answer = p.locator('.sugar-lab form input').first()
  await answer.fill('CPS1')
  await p.getByText('核对答案', { exact: true }).click()
  const old = await r.state()
  assert.equal(old.sugarRounds[key].answers[0], 'CPS1')
  assert.ok(old.recall[key + '#0'])
  serve('dist')
  await p.reload()
  const choose = async (name) => {
    await p.getByRole('searchbox').fill(name)
    await p.locator('.route-entry').filter({ hasText: name }).first().click()
  }
  const mode = (title) => p.locator('.study-tools').getByText(title, { exact: true }).click()
  await choose('尿素循环')
  await p.locator('.active-step').waitFor()
  await mode('完整重建')
  assert.equal(await answer.inputValue(), 'CPS1')
  const next = await r.state()
  assert.deepEqual(next.sugarRounds, old.sugarRounds)
  assert.deepEqual(next.recall, old.recall)
  await answer.fill('旧草稿-2')
  const node = (i) => p.locator('.rebuild-graph .route-node[data-id="' + i + '"]')
  assert.ok(!(await p.locator('.rebuild-graph').innerText()).includes('氨基甲酰磷酸'))
  await node(1).click()
  await answer.fill('跳题草稿')
  const jumping = await r.state()
  assert.deepEqual(readBackup(backup(jumping)).sugarRounds, jumping.sugarRounds)
  await p.reload()
  await node(0).waitFor()
  assert.equal(await answer.inputValue(), '跳题草稿')
  await node(0).click()
  assert.equal(await answer.inputValue(), '旧草稿-2')
  await choose('脂肪酸 β 氧化')
  await p.getByLabel('选择步骤').selectOption('23')
  await mode('分子之旅')
  await p.locator('.volume').waitFor()
  const saved = await r.state()
  assert.equal(saved.study.step, 23)
  assert.deepEqual(readBackup(backup(saved)).study, saved.study)
  await p.reload()
  await p.locator('.volume').waitFor()
  assert.deepEqual((await r.state()).study, saved.study)
  await choose('尿素循环')
  await mode('完整重建')
  assert.equal(await answer.inputValue(), '旧草稿-2')
  await mode('复习')
  await p.getByText('复习到期项', { exact: true }).click()
  await p.locator('.course form, .course input').first().waitFor()
  r.clean()
  console.log('PASS v0.9.0 草稿、错题、跨通路和重载恢复、路线复测')
} finally {
  await b.close()
  await web.stop()
  fs.rmSync(tmp, { recursive: true, force: true })
}
