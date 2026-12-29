import { MapPin, Repeat, ArrowLeftRight, ArrowRight } from 'lucide-react'
import { molecule, type SugarStep } from '../data/sugars'
import { useApp } from '../ui/context'
import { controlPoint, changeType } from './marks'

// Keep each abbreviation with its own molecule, including on narrow screens.
// The two sides can wrap independently without separating a name from its arrow.
function Terms({ ids }: { ids: string[] }) {
  const { m } = useApp()
  return (
    <span className="reaction-terms">
      {ids.map((id, i) => {
        const mol = molecule(id)
        const name = m.lang === 'en' ? mol.en || mol.short : mol.zh
        return (
          <span key={i}>
            {i > 0 && <span className="reaction-plus">+</span>}
            {name}
            {m.lang === 'bi' && name !== mol.short && <span className="reaction-short">{mol.short}</span>}
          </span>
        )
      })}
    </span>
  )
}
export function ReactionDetails({ step, index }: { step: SugarStep; index: number }) {
  const control = controlPoint(step)
  return (
    <div className="reaction-details" aria-live="polite" aria-atomic="true">
      <div className="reaction-meta">
        <span>第 {index + 1} 步</span>
        <span>
          <MapPin size={13} />
          {step.place}
        </span>
        <span>
          <Repeat size={13} />×{step.runs}
        </span>
        <span>{step.rev ? '可逆' : '单向'}</span>
      </div>
      <h3>
        <Terms ids={step.inputs} />
        <span className="reaction-direction">
          {step.rev ? <ArrowLeftRight size={22} /> : <ArrowRight size={22} />}
          <span>{step.rev ? '⇌' : '→'}</span>
        </span>
        <Terms ids={step.outputs} />
      </h3>
      <dl>
        <dt>酶或过程</dt>
        <dd className={control === undefined ? '' : 'key-enzyme'}>
          {[...new Set(step.cat.slice(0, 2))].join(' · ')}
        </dd>
        <dt>辅因子与变化</dt>
        <dd className={'step-flow ' + changeType(step.flow)}>{step.flow}</dd>
      </dl>
      {control && <p className="step-regulation">{control}</p>}
      <p>{step.note}</p>
    </div>
  )
}
