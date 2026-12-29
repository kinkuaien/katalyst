import { validateMaps } from './validateMaps'
import { data, program, tally } from '../src/domain/catalog'
import { layouts } from '../src/map/layout'
import { validate } from '../src/domain/validate'
const errors = validate(data)
for (const path of data.pathways) {
  const l = layouts[path.id]
  if (!l) {
    errors.push(path.id + ' 地图不存在')
    continue
  }
  const codes = path.steps.map((t) => t.code)
  if (codes.slice().sort().join() !== Object.keys(l.edges).sort().join())
    errors.push(path.id + ' 箭头与反应不对应')
  if (new Set(l.nodes.map((n) => n.key)).size !== l.nodes.length) errors.push(path.id + ' 重复节点')
  for (const t of path.steps)
    for (const m of [...t.inputs, ...t.outputs])
      if (!l.nodes.some((n) => n.met === m)) errors.push(t.code + ' 地图缺少物质 ' + m)
  for (const node of l.nodes)
    if (!data.metabolites.some((m) => m.id === node.met) || (node.from && !codes.includes(node.from)))
      errors.push(node.key + ' 地图引用错误')
}
console.log(validateMaps(errors))
if (errors.length) throw new Error(errors.join('\n'))
console.log(program, data.version, data.reactions.length + ' 个反应', data.questions.length + ' 道专项题')
for (const p of data.pathways) {
  const full = tally(p)
  console.log(p.zh, p.totals.map((k) => k + '=' + (full[k] ?? 0)).join(' '))
}
