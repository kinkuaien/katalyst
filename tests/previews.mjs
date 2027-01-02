// Render only local release assets, in fresh contexts without saved learner data.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import assert from 'node:assert/strict'
import { config, launch, runner, site } from './helpers.mjs'
import { routes } from '../src/data/routes.ts'

const { name, version } = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const program = name + ' v' + version
const web = await site()
const browser = await launch('webkit')
try {
  for (const [width, height] of [
    [1366, 880],
    [390, 844],
  ]) {
    const page = await browser.newPage({ ...config, viewport: { width, height } })
    const r = runner(page)
    const save = async (folder) => {
      await r.settle()
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      const dir = path.join('docs', '验收', program, folder)
      fs.mkdirSync(dir, { recursive: true })
      // WebKit can add EXIF fields. Publish only the rendered pixels.
      const capture = await page.screenshot({ animations: 'disabled' })
      const file = path.join(dir, program + '.png')
      await sharp(capture).png().toFile(file)
      const pixels = (input) => sharp(input).ensureAlpha().raw().toBuffer()
      assert.ok((await pixels(capture)).equals(await pixels(file)), '截图像素发生变化')
      assert.equal((await sharp(file).metadata()).exif, undefined)
    }
    await r.goto(web.url)
    assert.ok((await page.title()).startsWith(program), '请先构建本版网页')
    await page.locator('.diagram').waitFor()
    if (width < 600) {
      await save('手机主图')
      await r.tap('.layer-toggle')
      await save('手机图层')
      await page.keyboard.press('Escape')
    } else {
      await r.expect('.storage', '可离线启动')
      await save('主图')
      await r.click('专注读图')
      await save('专注读图')
      await r.click('全屏看图')
      await page.locator('[data-full-map] .leave-full-map').waitFor()
      await save('全屏看图')
      await r.click('退出全屏')
      await r.click('退出专注')
      await r.tap('.detail-open')
      await page.locator('.fixed-map .active-step').waitFor()
      await page.locator('.study-tools').getByText('完整重建', { exact: true }).tap()
      await page.locator('.piece').first().waitFor()
      await save('分步重建')
      await r.tap('.route-entry[data-core="glycolysis"]')
      await page.locator('.diagram').waitFor()
    }
    const study = async (name, query = name) => {
      if (!(await page.getByRole('searchbox').isVisible())) await r.click('通路导航')
      await page.getByRole('searchbox').fill(query)
      await page.locator('.route-entry').filter({ hasText: name }).first().tap()
      await page.locator('.fixed-map .map-gate.active-step').waitFor()
      await r.settle()
    }
    const nonOx = '磷酸戊糖途径 · 非氧化阶段'
    if (width >= 600) {
      await study('磷酸戊糖途径 · 氧化阶段', '11:54')
      await save('磷酸戊糖氧化')
    }
    await study(nonOx, '11:55')
    await page.getByLabel('选择步骤', { exact: true }).selectOption('2')
    if (width >= 600) await save('磷酸戊糖重排')
    await page.getByLabel('地图图层').selectOption('碳数图')
    await save(width < 600 ? '手机碳数图' : '碳数图')
    if (width >= 600) {
      await page.locator('.pentose-return summary').tap()
      await page.locator('[data-pentose-return]').first().waitFor()
      await save('五碳糖再生')
    }
    await page.getByLabel('地图图层').selectOption('全部')
    if (width >= 600) {
      await study('尿素循环')
      await r.click('查看全图')
      await r.click('全屏看图')
      await page.locator('[data-full-map] .leave-full-map').waitFor()
      await save('尿素循环')
      await r.click('退出全屏')
    } else {
      await study('进食后的储能')
      await r.click('查看全图')
      await page.locator('.flow-stops button').last().waitFor()
      await save('手机阶段导航')
    }
    if (!(await page.getByRole('searchbox').isVisible())) await r.click('通路导航')
    await page.getByRole('searchbox').fill('糖酵解')
    await r.tap('.route-entry[data-core="glycolysis"]')
    await page.locator('.diagram').waitFor()
    await r.tap('.map-tools button[title="代谢关系总图"]')
    await page.locator('.network-sheet').waitFor()
    if (width >= 600) await save('关系总图')
    const route = page.locator('.network-tools select')
    await route.selectOption(routes.find((r) => r.name === '糖酵解').key)
    await page.locator('.network-rail').waitFor()
    if (width >= 600) {
      await page.locator('.network-steps select').first().selectOption('2')
      await r.expect('.reaction-details', 'PFK-1')
      await save('日间')
    }
    await r.tap('.network-dialog .theme-key')
    await page.locator('html[data-night]').waitFor()
    if (width >= 600) {
      await save('夜间')
      await route.selectOption(routes.find((r) => r.name === '三羧酸循环').key)
      await r.tap('.network-frames button:first-child')
      await page.locator('.network-sheet').waitFor()
      await save('通路高亮')
      await r.tap('.network-camera button:last-child')
      await save('分级标注')
      await r.tap('.network-frames button:nth-child(2)')
      await page.locator('.atlas-place[data-current] .atlas-sketch').waitFor()
      await save('通路轮廓')
      await route.selectOption(routes[0].key)
      await page.locator('.network-steps select').first().selectOption('0')
      await r.tap('.network-dialog .theme-key')
      await r.tap('.network-modes button:last-child')
      const tile = page.locator('.piece[title="己糖激酶 · HK"]')
      const target = page.locator('.atlas-place[data-current] .active-step .gate-caption')
      await tile.waitFor()
      await r.settle()
      const a = await tile.boundingBox(),
        b = await target.boundingBox()
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
      await page.mouse.down()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 })
      await page.locator('.active-step[data-over="ok"]').waitFor()
      await save('拖选重建')
      await page.mouse.up()
      assert.equal(await page.locator('.sugar-lab form input').first().inputValue(), '己糖激酶')
      const panel = page.locator('.network-info')
      await page.locator('.network-steps .map-mode').selectOption('pair')
      await page.locator('.network-steps select').first().selectOption('3')
      await panel.locator('form input').first().fill('HK')
      await panel.locator('form input').last().fill('DHAP + PEP')
      await panel.getByRole('button', { name: '核对答案' }).tap()
      await page.locator('.atlas-place[data-current] .destination[data-mark=wrong]').waitFor()
      await page.locator('.atlas-place[data-current] .destination[data-mark=right]').waitFor()
      await save('图上改错')
    } else {
      await route.selectOption(routes.find((r) => r.name === '尿素循环').key)
      await r.tap('.network-modes button:last-child')
      await page.locator('.sugar-lab form input').first().waitFor()
      await save('手机重建')
    }
    r.clean()
    await page.close()
  }
} finally {
  await browser.close()
  await web.stop()
}
