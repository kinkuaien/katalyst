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
    const page = await browser.newPage({ ...config, viewport: { width, height }, serviceWorkers: 'block' })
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
    if (width < 600) await save('手机主图')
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
    if (width >= 600) await save('夜间')
    else {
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
