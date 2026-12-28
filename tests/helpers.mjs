import { chromium, webkit } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { server } from '../scripts/serve.mjs'
import { gly, gid, glucoseSum } from './answers.mjs'
export const folder = process.env.QA_DIR ?? '.test-output'
fs.mkdirSync(folder, { recursive: true })
export const port = Number(process.env.TEST_PORT ?? 0)
export const config = {
  isMobile: true,
  hasTouch: true,
  viewport: { width: 1366, height: 1024 },
  locale: 'zh-CN',
  reducedMotion: 'reduce',
  acceptDownloads: true,
}
export async function site(dir = 'dist', usePort = port) {
  const host = server(path.resolve(dir))
  await new Promise((resolve, reject) => {
    host.once('error', reject)
    host.listen(usePort, '127.0.0.1', resolve)
  })
  return {
    url: 'http://127.0.0.1:' + host.address().port + '/',
    port: host.address().port,
    stop: () =>
      new Promise((resolve) => {
        host.close(resolve)
        host.closeAllConnections()
      }),
  }
}
export async function launch(engine = 'webkit') {
  return engine === 'chrome'
    ? chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })
    : webkit.launch({ headless: true })
}
export function runner(p, touch = true) {
  p.setDefaultTimeout(10000)
  const issues = []
  p.on('pageerror', (e) => {
    issues.push(e.message)
    console.error('页面异常', e.message)
  })
  const $ = (q) => p.locator(q).first()
  const tap = (q) => (touch ? $(q).tap() : $(q).click())
  const click = (name, exact = true) => p.getByRole('button', { name, exact }).first().click()
  const expect = async (q, word) => {
    await p.locator(q).filter({ hasText: word }).first().waitFor({ state: 'visible' })
  }
  const text = (q) => $(q).innerText()
  const settle = async () => {
    await p.locator('.save-state').filter({ hasText: '已保存' }).waitFor({ state: 'attached' })
    await p.evaluate(() => document.fonts.ready)
  }
  const snap = async (id) => {
    await settle()
    await p.waitForTimeout(150)
    await p.screenshot({ path: path.join(folder, id + '.png'), animations: 'disabled' })
  }
  const goto = async (url) => {
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 40000 })
    await $('.app').waitFor({ timeout: 15000 })
    await settle()
  }
  const begin = async (mode = 'full', timer = false) => {
    await tap('.action')
    await tap('[data-mode="' + mode + '"]')
    if (timer) await tap('.start-dialog input')
    await click('进入重建')
    await $('.exercise-panel').waitFor()
  }
  const select = (code) => tap('[data-index="' + code + '"]')
  const fill = async (answer) => {
    for (const [field, value] of Object.entries(answer)) {
      if (value == null) continue
      if (field === 'direction') {
        await tap('[data-dir="' + value + '"]')
        continue
      }
      const el = $('[data-answer="' + field + '"]')
      if (field === 'products' || field === 'enzyme' || field === 'entry') await el.fill(String(value))
      else await el.selectOption(String(value))
    }
  }
  const submit = () => tap('button.submit')
  const finishGly = async (first = 1, last = 10, shouldSum = true) => {
    for (let i = first; i <= last; i++) {
      await select(gid(i))
      await fill(gly(i))
      await submit()
      await expect('.feedback', '首次答对')
    }
    if (shouldSum) {
      await select('sum')
      await fill(glucoseSum)
      await submit()
      await expect('.finish', '独立重建完成')
    }
  }
  const state = async () => {
    await settle()
    return p.evaluate(
      () =>
        new Promise((res, rej) => {
          const request = indexedDB.open('katalyst')
          request.onsuccess = () => {
            const db = request.result
            const get = db.transaction('study').objectStore('study').get('state')
            get.onsuccess = () => {
              res(get.result)
              db.close()
            }
            get.onerror = () => rej(get.error)
          }
          request.onerror = () => rej(request.error)
        }),
    )
  }
  const clean = () => assert.deepEqual(issues, [])
  const safety = async () => {
    await settle()
    await p.waitForTimeout(200)
    if (!(await p.evaluate(() => !!window.axe)))
      await p.addScriptTag({ content: fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8') })
    const errors = await p.evaluate(async () => {
      const violations = (await window.axe.run()).violations
      return violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        targets: v.nodes.slice(0, 6).map((n) => n.target),
        first: v.nodes[0]?.failureSummary,
      }))
    })
    assert.deepEqual(errors, [])
  }
  return {
    $,
    tap,
    click,
    expect,
    text,
    settle,
    snap,
    goto,
    begin,
    select,
    fill,
    submit,
    finishGly,
    state,
    clean,
    safety,
  }
}
