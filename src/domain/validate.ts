import type { Knowledge } from './types'

/** The pool is ordered by carbon flow. Cofactors never satisfy a missing backbone. */
export function validate(db: Knowledge) {
  const errors: string[] = []
  const check = (pass: unknown, msg: string) => {
    if (!pass) errors.push(msg)
  }
  const unique = (codes: string[], type: string) => {
    const seen = new Set<string>()
    for (const id of codes) {
      check(id && !seen.has(id), type + ' ID 重复或空白 ' + id)
      seen.add(id)
    }
  }
  for (const arr of [db.metabolites, db.enzymes, db.reactions, db.questions, db.pathways])
    unique(
      arr.map((x) => x.id),
      '实体',
    )
  unique(
    db.pathways.flatMap((p) => p.steps.map((s) => s.id)),
    '步骤',
  )
  unique(
    db.pathways.flatMap((p) => p.steps.map((s) => s.code)),
    '显示编号',
  )
  const terms = Object.fromEntries(db.metabolites.map((m) => [m.id, m]))
  const rx = Object.fromEntries(db.reactions.map((r) => [r.id, r]))
  for (const r of db.reactions) {
    check(
      db.enzymes.some((e) => e.id === r.enzyme),
      r.id + ' 悬空酶 ' + r.enzyme,
    )
    check(
      r.checked &&
        r.lecture &&
        r.pages &&
        r.references.length &&
        r.references.every((a) => a.accession && a.rhea) &&
        r.regulations.every((g) => g.source),
      r.id + ' 缺少核实来源',
    )
    check(r.think && r.action && r.significance && r.clue && r.recall, r.id + ' 提示不完整')
    for (const m of r.factors) check(terms[m], r.id + ' 缺少辅因子 ' + m)
    if (r.roles) {
      unique(
        r.roles.map((role) => role.factor),
        r.id + ' 分工',
      )
      check(
        r.roles.length === r.factors.length &&
          r.roles.every((role) => r.factors.includes(role.factor) && role.part && role.task),
        r.id + ' 辅助因子分工错误',
      )
    }
    if (r.via)
      check(
        terms[r.via.met] && r.via.first && r.via.second && r.via.first !== r.via.second,
        r.id + ' 中间体不完整',
      )
    if (r.equivalent) {
      const { from, as } = r.equivalent
      check(
        terms[from] &&
          terms[as] &&
          from !== as &&
          r.products.some(([m]) => m === from) &&
          !r.products.some(([m]) => m === as),
        r.id + ' 当量映射错误',
      )
    }
    let carbon = 0
    for (const side of [r.reactants, r.products]) {
      unique(
        side.map(([m]) => m),
        r.id + ' 物质',
      )
      for (const [m, n] of side) {
        check(terms[m], r.id + ' 物质缺失 ' + m)
        check(Number.isInteger(n) && n > 0, r.id + ' 系数错误 ' + m)
        carbon += (terms[m]?.carbon ?? 0) * n * (side === r.reactants ? -1 : 1)
      }
    }
    check(carbon === 0, r.id + ' 碳数不平衡')
  }
  for (const [i, p] of db.pathways.entries()) {
    const prev = db.pathways[i - 1]
    if (prev)
      check(
        prev.end === p.start && prev.steps.at(-1)?.runs === p.steps[0]?.runs,
        p.id + ' 与上游的衔接错误',
      )
    if (!p.steps.length) {
      errors.push(p.id + ' 没有步骤')
      continue
    }
    check(!p.anchor || terms[p.anchor], p.id + ' 缺少锚点')
    check(
      p.counts.every((k) => terms[k]) && p.totals.every((k) => terms[k] || ['cost', 'yield'].includes(k)),
      p.id + ' 计量字段不完整',
    )
    check(terms[p.start] && terms[p.end], p.id + ' 起终点无效')
    const pool: Record<string, number> = { [p.start]: p.steps[0].runs }
    if (p.anchor) pool[p.anchor] = p.steps[0].runs
    for (const s of p.steps) {
      const r = rx[s.reaction]
      if (!r) {
        errors.push(s.code + ' 缺反应')
        continue
      }
      check(Number.isInteger(s.runs) && s.runs > 0, s.code + ' 次数错误')
      for (const [keys, pairs, sign] of [
        [s.inputs, r.reactants, -1],
        [s.outputs, r.products, 1],
      ] as const) {
        const carbonKeys = pairs.filter(([m]) => terms[m]?.carbon && m !== 'co2').map(([m]) => m)
        check(keys.slice().sort().join() === carbonKeys.sort().join(), s.code + ' 分支与反应不一致')
        for (const m of keys) {
          pool[m] = (pool[m] ?? 0) + sign * s.runs * (pairs.find(([id]) => id === m)?.[1] ?? 0)
          check(pool[m] >= 0, s.code + ' 上游断开 ' + m)
        }
      }
    }
    for (const [m, n] of Object.entries(pool))
      check(m === p.end ? n === p.steps.at(-1)!.runs : n === 0, p.id + ' 主链残余 ' + m)
    check(pool[p.end] === p.steps.at(-1)!.runs, p.id + ' 终点未生成')
    if (p.anchor)
      check(
        p.end === p.anchor &&
          p.steps.at(-1)!.outputs.includes(p.anchor) &&
          p.steps[0].inputs.includes(p.anchor),
        p.id + ' 未闭环',
      )
  }
  for (const q of db.questions) {
    unique(
      q.options.map((o) => o.normalize('NFKC')),
      q.id + ' 选项',
    )
    check(
      q.source &&
        q.reason &&
        q.options.length >= 2 &&
        q.options.filter((o) => o === q.correct).length === 1,
      q.id + ' 解析或选项错误',
    )
    check(
      db.pathways.find((p) => p.id === q.path)?.steps.some((s) => s.code === q.code),
      q.id + ' 引用错误',
    )
  }
  return errors
}
