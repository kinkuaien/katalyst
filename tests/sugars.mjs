import { advanced } from '../src/data/advanced.ts'
import assert from 'node:assert/strict'
import { launch, site, config } from './helpers.mjs'
import { membraneNames, sugars, molecule, matches, totals } from '../src/data/sugars.ts'
import { routes } from '../src/data/routes.ts'
import { defaults } from '../src/domain/session.ts'
import { migrate, backup, readBackup } from '../src/domain/backup.ts'
const b = await launch(),
  web = await site()
try {
  const p = await b.newPage({ ...config, viewport: { width: 390, height: 844 } })
  p.setDefaultTimeout(4500)
  const tap = (name) =>
    (name === '串联演示' ? p : p.getByRole('dialog')).getByRole('button', { name, exact: true }).click()
  await p.goto(web.url)
  const open = async (name) => {
    await tap('串联演示')
    await p.locator('.sugar-picker').selectOption(name)
    await p.locator('.sugar-lab .scene').waitFor()
  }
  for (const [name, sugar] of Object.entries(sugars)) {
    const detailed = name.startsWith('逐步 · ')
    assert.ok(routes.find((r) => r.name === name || r.key === name))
    await open(name)
    await tap('逐步地图')
    assert.equal(await p.locator('.sugar-line').count(), sugar.steps.length)
    await tap('完整重建')
    const form = p.locator('.sugar-lab form')
    for (const [j, s] of sugar.steps.entries()) {
      const atoms = (ids) => ids.reduce((a, id) => a + molecule(id).carbon, 0)
      if (!detailed && !advanced[name] && !membraneNames.includes(name))
        assert.equal(atoms(s.inputs), atoms(s.outputs))
      const values = [
        s.cat[0],
        s.outputs.map((id) => molecule(id).short).join('+'),
        s.rev ? '⇌' : '→',
        String(s.runs),
        s.flow,
      ]
      assert.ok(matches(s, values).every(Boolean))
      assert.equal(matches(s, ['?', ...values.slice(1)])[0], false)
      const first = form.locator('input').first()
      await first.fill(values[0])
      if (!j && name === '糖异生') {
        await p.getByText(/课件 .*已保存/).waitFor()
        await p.reload()
        await open(name)
        await tap('完整重建')
        assert.equal(await first.inputValue(), values[0])
      }
      await form.locator('input').last().fill(values[1])
      for (let i = 0; i < 3; i++)
        await form
          .locator('select')
          .nth(i)
          .selectOption(values[i + 2])
      if (name === '草酰乙酸补充') {
        await first.fill('HK')
        await tap('核对答案')
        await p.getByText('催化酶 · 再想想').waitFor()
        await first.fill('PC')
      }
      await tap('核对答案')
      assert.ok(
        await p.locator('.course .modal-body').evaluate((el) => el.scrollWidth <= el.clientWidth),
        name,
      )
      await tap(j + 1 === sugar.steps.length ? '进入收支核对' : '下一步')
    }
    for (const [k, [, v]] of totals[name].entries()) await form.locator('input').nth(k).fill(String(v))
    await tap('核对收支')
    await p.getByText('重建完成').waitFor()
    if (name === '草酰乙酸补充') {
      await tap('重练 1 个易错步骤')
      assert.equal(await form.locator('input').first().inputValue(), '')
    }
    await tap('关闭对话框')
    console.log('PASS', name, sugar.steps.length)
  }
  assert.throws(() =>
    migrate({
      ...defaults(),
      sugarRounds: {
        糖异生: {
          ledger: [],
          submitted: false,
          order: [999],
          index: 0,
          answers: ['', '', '', '', ''],
          missed: [],
          checked: false,
          hint: 0,
          assisted: false,
        },
      },
    }),
  )
} finally {
  await b.close()
  await web.stop()
}

const memory = defaults()
memory.sugarRounds = {
  糖异生: {
    order: [0, 1],
    index: 1,
    answers: ['PEPCK', 'PEP + CO2', '→', '2', 'GTP → GDP'],
    checked: true,
    missed: [0],
    hint: 0,
    assisted: false,
    ledger: [],
    submitted: false,
  },
}
assert.deepEqual(readBackup(backup(memory)).sugarRounds, memory.sugarRounds)
assert.ok(matches(sugars['糖异生'].steps[1], ['PEPCK', 'CO2 + PEP', '→', '2']).every(Boolean))
assert.equal(matches(sugars['糖异生'].steps[1], ['PEPCK', 'PEP', '→', '2'])[1], false)
assert.deepEqual(
  totals['糖异生'].map((x) => x[1]),
  [4, 2, 2],
)
assert.deepEqual(
  sugars['磷酸戊糖途径 · 非氧化阶段'].steps.map((x) => x.cat[1]),
  ['RPI', 'RPE', 'TKT', 'TAL', 'TKT'],
)
