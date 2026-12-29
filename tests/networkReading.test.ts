import test from 'node:test'
import assert from 'node:assert/strict'
import { routes } from '../src/data/routes'
import { network, pageSize } from '../src/map/network'
import { paperLabels, paperScale, paperScales, keepPaperRoute } from '../src/map/networkReading'

const key = (name: string) => routes.find((r) => r.name === name)!.key
const trace = (name: string) => network.lines.filter((w) => w.owners.includes(key(name))).map((w) => w.d)

test('总图上的每条通路都有高亮线段，分叉和循环按实际共用范围绘制', () => {
  const known = new Set(routes.map((r) => r.key))
  assert.equal(known.size, 55)
  for (const route of routes) {
    assert.ok(trace(route.name).length > 0, route.name)
    assert.equal(network.labels.filter((l) => l.key === route.key).length, 1)
  }
  for (const item of [...network.lines, ...network.labels]) {
    for (const id of item.owners) assert.ok(known.has(id))
    assert.equal(item.owners.length, new Set(item.owners).size)
  }
  const gly = trace('糖酵解')
  assert.equal(gly.length, 11)
  assert.ok(gly.every((d) => trace('乳酸发酵').includes(d)))
  assert.ok(!gly.includes('M1095 174L1325 174'))
  assert.ok(trace('三羧酸循环').includes('M842 1164Q840 1134 861 1115'))
  assert.ok(trace('尿素循环').includes('M2245 1120V1198H2180V1282H2029'))
  const first = trace('NADH 呼吸链')
  const second = trace('琥珀酸呼吸链')
  assert.ok(first.includes('M699 1600H864L947 1647') && !second.includes('M699 1600H864L947 1647'))
  assert.ok(second.includes('M687 1697H865L947 1647') && !first.includes('M687 1697H865L947 1647'))
  for (const chain of [first, second]) assert.ok(chain.includes('M1450 1647L1497 1647'))
})

test('缩小时文字让开短箭头和三羧酸循环两侧', () => {
  for (const scale of paperScales) {
    for (const [name, x, y] of [
      ['磷酸戊糖途径 · 氧化阶段', 1210, 174],
      ['IMP 生成 AMP', 1782, 53],
      ['草酰乙酸补充', 1186, 872],
      ['三羧酸循环', 844, 1250],
      ['三羧酸循环', 1354, 1250],
    ] as const) {
      const focus = key(name)
      const labels = paperLabels(scale, focus)
      for (const { i, box, visible } of labels) {
        if (!visible || !network.labels[i].key) continue
        assert.ok(Math.abs(box.x - x) > box.w / 2 || Math.abs(box.y - y) > box.h / 2, name + ' @ ' + scale)
      }
    }
  }
})

test('分级显示始终保留所选标题，文字随放大增加，低倍标注保留间距', () => {
  for (const route of routes)
    for (const practice of [false, true]) {
      let shown = 0
      for (const scale of paperScales) {
        assert.equal(paperScale(scale), scale)
        const layout = paperLabels(scale, route.key, practice)
        const labels = layout.filter((l) => l.visible)
        const name = labels.find((l) => network.labels[l.i].key === route.key)
        assert.ok(name?.active, route.name)
        assert.ok(shown <= labels.length)
        shown = labels.length
        if (practice) assert.ok(labels.every((l) => l.i < 3 || network.labels[l.i].key))
        if (scale === 1) continue // The full-size print layout is checked against browser glyph metrics.
        for (const [i, { box: a }] of labels.entries()) {
          assert.ok(
            a.x >= a.w / 2 &&
              a.x + a.w / 2 <= pageSize.width &&
              a.y >= a.h / 2 &&
              a.y + a.h / 2 <= pageSize.height,
          )
          for (const { box: b } of labels.slice(i + 1))
            assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2)
        }
        const v = keepPaperRoute({ x: 0, y: 0, zoom: scale }, route.key, 390, 620)
        assert.ok(v.x + name.box.x * scale >= 0 && v.x + name.box.x * scale <= 390)
        assert.ok(v.y + name.box.y * scale >= 0 && v.y + name.box.y * scale <= 620)
      }
      assert.equal(shown, practice ? 58 : network.labels.length)
    }
})
