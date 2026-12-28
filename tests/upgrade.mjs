import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
import { site, runner, launch, config } from './helpers.mjs'
import { gly } from './answers.mjs'

const previous = process.env.OLD_SITE ?? 'releases/katalyst v0.1.0/web'
if (!fs.existsSync(path.join(previous, 'index.html'))) {
  console.warn('未执行跨版本测试。请设置 OLD_SITE 指向首版 web 文件夹。')
  process.exit(process.env.REQUIRE_UPGRADE ? 1 : 0)
}
const program = 'katalyst v' + JSON.parse(fs.readFileSync('package.json')).version
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'katalyst-update-'))
const b = await launch('chrome')
const p = await b.newPage(config)
const r = runner(p)
const host = path.join(tmp, 'website')
const backup = path.join(tmp, 'backup.json')
const serve = (dir) => fs.cpSync(dir, host, { recursive: true, force: true })
serve(previous)
const web = await site(host)
async function update() {
  return p.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready
    const state = new Promise((resolve) => {
      reg.addEventListener(
        'updatefound',
        () => {
          const worker = reg.installing
          const check = () => {
            if (['activated', 'redundant'].includes(worker.state)) resolve(worker.state)
          }
          worker.addEventListener('statechange', check)
          check()
        },
        { once: true },
      )
      setTimeout(() => resolve('timeout'), 25000)
    })
    await reg.update()
    return state
  })
}
try {
  await r.goto(web.url)
  await r.expect('.storage', '可离线启动')
  assert.equal((await r.state()).version, 'katalyst v0.1.0')
  await r.begin()
  await r.fill({ ...gly(3), enzyme: 'HK' })
  await r.submit()
  await r.tap('.clue button')
  await r.select('G08')
  await r.fill({ enzyme: 'PGA', products: '2-PG' })
  await r.settle()
  await r.click('设置')
  const dl = p.waitForEvent('download')
  await r.click('导出记录')
  await (await dl).saveAs(backup)
  await r.click('关闭对话框')
  const old = await r.state()
  assert.equal(old.session.cards.G03.hint, 2)
  assert.equal(old.session.cards.G08.draft.enzyme, 'PGA')
  assert.equal(old.selected.glycolysis, 'G08')
  const cachesBefore = await p.evaluate(() => caches.keys())
  serve('dist')
  fs.writeFileSync(path.join(host, 'icon-512.png'), 'deliberately incomplete offline update')
  assert.equal(await update(), 'redundant')
  assert.deepEqual(await p.evaluate(() => caches.keys()), cachesBefore)
  await p.context().setOffline(true)
  await p.reload()
  await r.expect('.storage', '可离线启动')
  const restored = await r.state()
  assert.equal(restored.version, old.version)
  assert.deepEqual(restored.events, old.events)
  assert.deepEqual(restored.session, old.session)
  console.log('✓ 新版文件校验失败时继续离线使用完整首版，已改与未提交内容都保留')
  serve('dist')
  await p.context().setOffline(false)
  assert.equal(await update(), 'activated')
  await r.expect('.storage', '有可用更新')
  await p.context().setOffline(true)
  await p.reload()
  await r.expect('.storage', '可离线启动')
  const fresh = await r.state()
  assert.equal(fresh.version, program)
  assert.equal(await p.locator('.path-link[data-core]').count(), 3)
  assert.deepEqual(fresh.session, old.session)
  assert.deepEqual(fresh.events, old.events)
  assert.equal(fresh.selected.glycolysis, 'G08')
  assert.equal(fresh.selected.tca, 'T01')
  assert.equal(await r.$('#field-enzyme').inputValue(), 'PGA')
  assert.ok((await p.evaluate(() => caches.keys())).every((name) => !cachesBefore.includes(name)))
  await r.select('G03')
  await r.expect('.thought', '6-磷酸果糖')
  await r.fill({ enzyme: 'PFK1' })
  await r.submit()
  await r.expect('.success', '提示后完成')
  assert.equal((await r.state()).events.length, old.events.length + 1)
  console.log('✓ 首版升级后离线打开，保留 G08 草稿、G03 原错与提示级别并继续改正')
  const alt = await b.newPage(config)
  const other = runner(alt)
  await other.goto(web.url)
  await other.click('设置')
  await other.$('input[type=file]').setInputFiles(backup)
  await other.expect('.review-backup', '恢复预览')
  await other.click('确认恢复')
  await other.expect('.exercise-panel', '只留起终点')
  const imported = await other.state()
  assert.equal(imported.version, program)
  assert.deepEqual(imported.session, old.session)
  assert.deepEqual(imported.events, old.events)
  assert.equal(await other.$('#field-enzyme').inputValue(), 'PGA')
  r.clean()
  other.clean()
  console.log('PASS 首版 JSON 在空白环境迁移，历史无重复，本机缓存与备份两种路径均通过')
} finally {
  await b.close()
  await web.stop()
  fs.rmSync(tmp, { recursive: true, force: true })
}
