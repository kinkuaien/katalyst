import test from 'node:test'
import assert from 'node:assert/strict'
import { routes } from '../src/data/routes'
import { molecule, productParts, sugars } from '../src/data/sugars'
import { choiceBank, choiceFields, draftFor, putPiece, searchTerm } from '../src/domain/choiceBank'
import { correctFields } from '../src/domain/courseStudy'
import { chooseQuestion, startRound } from '../src/domain/rebuild'
import { siteFor } from '../src/map/networkLayout'
import { masks } from '../src/map/RouteDrawing'

test('55 条通路的每个空位都能用本通路的卡片复原，包括环路、共享和重复产物', () => {
  let steps = 0,
    multi = 0,
    repeated = 0
  for (const { key, name } of routes) {
    const { map } = siteFor(key)
    const list = sugars[key].steps
    const bank = choiceBank(list)
    for (const field of choiceFields) {
      assert.equal(new Set(bank[field].map((p) => p.value)).size, bank[field].length)
      for (const p of bank[field]) {
        assert.ok(p.name && p.value && p.search.includes(searchTerm(p.name)))
        if (p.short) assert.ok(p.search.includes(searchTerm(p.short)))
      }
    }
    const blank = startRound(list.map((_, j) => j))
    list.forEach((s, i) => {
      const msg = name + ' 第 ' + (i + 1) + ' 步'
      const slot = masks(map, key, chooseQuestion(blank, i)).slots
      const gate = map.gates[i]
      const cat = bank.enzyme.find((p) => p.name === s.cat[0])
      const flow = bank.flow.find((p) => p.name === s.flow)
      assert.ok(cat && flow, msg)
      for (const id of s.inputs)
        assert.ok(
          bank.product.some((p) => p.value === molecule(id).short),
          msg,
        )
      let a = putPiece(blank.answers, cat, s.outputs.length)!
      assert.equal(gate.outputs.length, s.outputs.length, msg)
      // Start at the last branch so an unfilled left-hand blank must survive.
      for (let j = s.outputs.length - 1; j >= 0; j--) {
        const pool = gate.outputs[j]
        const product = bank.product.find((p) => p.value === molecule(s.outputs[j]).short)
        assert.ok(product, msg)
        assert.equal(slot[pool], i, msg)
        const indexes = gate.outputs.flatMap((p, k) => (p === pool ? [k] : []))
        assert.equal(correctFields(key, i, a)[1], false, msg)
        a = putPiece(a, product, s.outputs.length, indexes)!
      }
      assert.deepEqual(
        productParts(a[1]),
        s.outputs.map((id) => molecule(id).short),
        msg,
      )
      a = putPiece(a, flow, s.outputs.length)!
      a[2] = s.rev ? '⇌' : '→'
      a[3] = String(s.runs)
      assert.ok(correctFields(key, i, a).every(Boolean), msg)
      assert.ok(correctFields(key, i, a, true).every(Boolean), msg)
      steps++
      if (s.outputs.length > 1) multi++
      if (new Set(s.outputs).size < s.outputs.length) repeated++
    })
    assert.deepEqual(blank.answers, ['', '', '', '', ''])
  }
  assert.deepEqual([routes.length, steps, multi, repeated], [55, 669, 123, 8])
})

test('缩写检索、带电荷物质、分支替换和跨步骤草稿保持独立', () => {
  const bank = choiceBank(sugars[routes[0].key].steps)
  assert.equal(bank.enzyme.find((p) => p.search.includes(searchTerm('ＰＦＫ‑１')))?.short, 'PFK-1')
  assert.equal(bank.enzyme.find((p) => p.name === '己糖激酶')?.short, 'HK')
  const piece = (value: string) => bank.product.find((p) => p.value === value)!
  assert.equal(piece('G6P').name, '6-磷酸葡萄糖')
  assert.deepEqual(productParts('NH4+ + NH₄⁺'), ['NH₄⁺', 'NH₄⁺'])
  const round = startRound([3, 4])
  round.answers = putPiece(round.answers, piece('G6P'), 2, [1])!
  assert.equal(round.answers[1], ' + G6P')
  round.answers = putPiece(round.answers, piece('GAP'), 2, [1])!
  assert.equal(round.answers[1], ' + GAP')
  assert.equal(putPiece(round.answers, piece('GAP'), 2, [3]), undefined)
  round.placedProducts = true
  const other = chooseQuestion(round, 4)
  assert.equal(other.placedProducts, undefined)
  assert.equal(draftFor(other, 3)?.placedProducts, true)
  assert.equal(draftFor(other, 3)?.answers[1], ' + GAP')
  assert.equal(draftFor(other, 4)?.answers[1], '')
  const back = chooseQuestion(other, 3)
  assert.equal(putPiece(back.answers, piece('DHAP'), 2)![1], 'DHAP + GAP')
  assert.equal(back.placedProducts, true)
  const reversed = sugars[routes[0].key].steps[3].outputs
    .toReversed()
    .map((id) => molecule(id).short)
    .join(' + ')
  assert.equal(correctFields(routes[0].key, 3, ['', reversed])[1], true)
  assert.equal(correctFields(routes[0].key, 3, ['', reversed], true)[1], false)
  const wrong = ['', 'DHAP + G6P']
  const half = putPiece(wrong, piece('GAP'), 2, [0, 1])!
  assert.equal(putPiece(half, piece('GAP'), 2, [0, 1])![1], 'GAP + GAP')
  const changed = putPiece(wrong, piece('GAP'), 2)!
  assert.equal(putPiece(changed, piece('DHAP'), 2)![1], 'GAP + DHAP')
  assert.equal(back.checked, false)
  assert.deepEqual(back.missed, [])
})
