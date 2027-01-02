import { ChoiceRack } from '../map/ChoiceRack'
import { useSessionChoices } from './useSessionChoices'
import {
  Check,
  ChevronDown,
  Undo2,
  ArrowRight,
  ArrowLeft,
  ArrowLeftRight,
  LibraryBig,
  RotateCcw,
} from 'lucide-react'
import { useApp } from './context'
import { Icon } from './Common'
import { mets, label, signed, stepFor, prompts } from '../domain/catalog'
import { pendingErrors, fields, grade } from '../domain/grading'
import { updateDraft } from '../domain/session'
import type { Draft } from '../domain/types'

export function shuffle<T>(options: T[], seed: string) {
  let a = 0
  for (let i = 0; i < seed.length; i++) a = (Math.imul(a, 31) + seed.charCodeAt(i)) >>> 0
  const out = [...options]
  for (let i = out.length - 1; i > 0; i--) {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0
    const j = a % (i + 1)
    ;[out[j], out[i]] = [out[i], out[j]]
  }
  return out
}
export function Inputs({ focusError, clearError }: { focusError: string; clearError: () => void }) {
  const { session: sessionValue, revise } = useApp()
  const s = sessionValue!,
    key = s.current,
    c = s.cards[key]
  const list = fields(s, key)
  const changed = (patch: Draft) => {
    clearError()
    revise((d) => {
      const card = d.session!.cards[key]
      updateDraft(card, patch)
      card.spent = false
    })
  }
  const names = ['enzyme', 'entry', 'products'].filter((k) => list.includes(k))
  const errors = pendingErrors(c)
  const wrong = (f: string) => errors.includes(f)
  const right = (f: string) => c.attempts > 0 && !c.wrong.includes(f) && c.draft[f] === c.tried?.[f]
  const state = (f: string) => (wrong(f) || focusError === f ? 'wrong' : right(f) ? 'right' : '')
  const numbers = list.filter((f) => !['enzyme', 'entry', 'products', 'direction', 'choice'].includes(f))
  const choices = useSessionChoices(s, names, changed, clearError)
  const options = prompts[key] ? shuffle(prompts[key].options, s.id + key) : []
  return (
    <>
      {prompts[key] && (
        <div role="group" aria-label="选择答案" className="options">
          {options.map((o, i) => (
            <button
              type="button"
              key={o}
              aria-pressed={c.draft.choice === o}
              className={c.draft.choice === o ? state('choice') : ''}
              onClick={() => changed({ choice: o })}
            >
              <span>{String.fromCharCode(65 + i)}</span>
              {o}
            </button>
          ))}
        </div>
      )}
      {names.map((f) => {
        const ambiguous = grade(s, key, f, c.draft[f] ?? '').choices
        return (
          <div key={f} className={'field ' + state(f)}>
            <label htmlFor={'field-' + f}>
              {f === 'enzyme'
                ? '催化酶'
                : f === 'entry'
                  ? '环外底物'
                  : stepFor(key).outputs.length > 1
                    ? '两种主产物'
                    : '主产物'}
              {right(f) && <Check size={15} />}
            </label>
            <input
              name={f}
              id={'field-' + f}
              data-answer={f}
              autoComplete="off"
              enterKeyHint={names.indexOf(f) < names.length - 1 ? 'next' : 'done'}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={wrong(f)}
              value={c.draft[f] ?? ''}
              placeholder={
                f === 'enzyme'
                  ? '中文、英文或缩写'
                  : stepFor(key).outputs.length > 1
                    ? '用 + 分隔，顺序不限'
                    : '只填名称或缩写'
              }
              maxLength={160}
              data-session-slot={choices.active ? f : undefined}
              data-rack-slot={choices.active ? (f === 'enzyme' ? 'enzyme' : 'product') : undefined}
              onPointerDown={(e) => {
                if (choices.selected) e.preventDefault()
              }}
              onKeyDown={(e) => {
                if (choices.selected && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  e.stopPropagation()
                  choices.rack.drop(choices.selected, e.currentTarget)
                }
              }}
              onChange={(e) => changed({ [f]: e.target.value })}
            />
            {ambiguous && (
              <div className="disambiguate">
                <p>
                  {key.startsWith('P01') ? '请区分整个复合体和 E1，暂不计分。' : '请明确编号，暂不计分。'}
                </p>
                {ambiguous.map((a) => (
                  <button key={a} type="button" onClick={() => changed({ [f]: a })}>
                    {a}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
      <div className="answer-tools">
        <Icon label="撤销" disabled={!c.history.length} onClick={choices.undoChoice}>
          <Undo2 />
        </Icon>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            choices.cancel()
            changed(Object.fromEntries(list.map((k) => [k, ''])))
          }}
        >
          <RotateCcw size={15} />
          清空本步
        </button>
        {choices.canUse && (
          <button
            type="button"
            className="ghost bank-button"
            aria-expanded={choices.active}
            aria-description="拖选酶和物质卡片，本步计为借助词库"
            onClick={choices.toggle}
          >
            <LibraryBig size={15} />
            {choices.active ? '收起词库' : '借助词库'}
          </button>
        )}
      </div>
      {choices.active && (
        <div className="session-choices">
          <ChoiceRack board={choices.rack} />
          <small>本步计为借助词库。</small>
        </div>
      )}
      {list.includes('direction') && (
        <div className={'field ' + state('direction')}>
          <span>反应方向 {right('direction') && <Check size={15} />}</span>
          <div className="seg directions" role="group" aria-label="反应方向">
            {(
              [
                ['→', '正向', ArrowRight],
                ['⇌', '可逆', ArrowLeftRight],
                ['←', '反向', ArrowLeft],
              ] as const
            ).map(([value, name, I]) => (
              <button
                type="button"
                key={value}
                data-dir={value}
                aria-pressed={c.draft.direction === value}
                onClick={() => changed({ direction: value })}
              >
                <I size={16} />
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
      {!!numbers.length && (
        <div className="field quantities">
          <div>
            <span>{key === 'sum' ? '净收支与终产物' : '本步净变化'}</span>
            {key !== 'sum' && numbers.length > 1 && (
              <button
                type="button"
                className="link"
                onClick={() => changed(Object.fromEntries(numbers.map((n) => [n, '0'])))}
              >
                均无变化
              </button>
            )}
          </div>
          <div className="numbers">
            {numbers.map((n) => {
              const lower = key === 'sum' || n !== 'atp' ? 0 : -2
              const upper = key === 'sum' ? 12 : 4
              return (
                <label className={state(n)} key={n}>
                  {key === 'sum' || n === 'fadh' ? label(n) : mets[n]?.short}
                  <span>
                    <select
                      value={c.draft[n] ?? ''}
                      data-answer={n}
                      name={n}
                      aria-label={key === 'sum' || n === 'fadh' ? label(n) : mets[n].short}
                      onChange={(e) => changed({ [n]: e.target.value })}
                    >
                      <option value="">请选择</option>
                      {Array.from({ length: upper - lower + 1 }, (_, i) => lower + i).map((v) => (
                        <option key={v} value={String(v)}>
                          {key === 'sum' ? v : signed(v)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} />
                  </span>
                </label>
              )
            })}
          </div>
          {key !== 'sum' && <small>消耗填负数，生成填正数，无变化填 0。</small>}
        </div>
      )}
    </>
  )
}
