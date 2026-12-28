import { baseName } from '../data/detail'
import { molecule, sugars, type SugarStep } from '../data/sugars'
import { advanced } from '../data/advanced'

const nitrogen: Record<string, number> = {
  氨: 1,
  谷氨酸: 1,
  丙氨酸: 1,
  谷氨酰胺: 2,
  asp: 1,
  氨基酸: 1,
  亚氨基酸: 1,
  亚氨基戊二酸: 1,
}
const ureaN: Record<string, string> = {
  氨: 'a',
  氨基甲酰磷酸: 'a',
  瓜氨酸: 'a',
  氨基甲酸: 'a',
  瓜氨酸腺苷酸: 'a',
  asp: 'b',
  精氨酸代琥珀酸: 'ab',
  精氨酸: 'ab',
  尿素: 'ab',
}
export function ReactionScene({ name, s, index }: { name: string; s: SugarStep; index: number }) {
  const urea = baseName(name) === '尿素循环'
  const kind = advanced[baseName(name)]?.kind
  const phase =
    kind === 'signal'
      ? '器官间调节'
      : kind === 'process'
        ? '过程示意'
        : kind === 'cycle'
          ? '循环进度'
          : '主线进度'
  const count = sugars[name].steps.length

  function group(id: string, i: number) {
    const atoms = urea ? (ureaN[id] ?? '') : 'n'.repeat(nitrogen[id] ?? 0)
    return (
      <div className="reactant" key={i}>
        <b>{molecule(id).short}</b>
        {atoms && (
          <div>
            {[...atoms].map((n, k) => (
              <i key={k} className={'atom-' + n}>
                N
              </i>
            ))}
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="reaction-scene" key={index}>
      <div className="reaction-stages" aria-label={phase}>
        {Array.from({ length: count }, (_, j) => (
          <i key={j} data-past={j <= index} />
        ))}
      </div>
      <div className="reaction-pair">
        <div>{s.inputs.map(group)}</div>
        <span aria-hidden="true">
          {s.rev ? '⇌' : '→'}
          <i />
        </span>
        <div>{s.outputs.map(group)}</div>
      </div>
      {urea ? (
        <div className="atom-key">
          <span>● 游离氨的氮</span>　<span>● 天冬氨酸的氮</span>
          <small>仅标出最终进入尿素的氮</small>
        </div>
      ) : (
        <small>
          {kind === 'signal' ? '器官之间的调节关系' : kind === 'process' ? '按阶段追踪过程' : s.place}
        </small>
      )}
    </div>
  )
}
