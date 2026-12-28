import { useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  GripVertical,
  Undo2,
  ArrowRight,
  ArrowLeft,
  ArrowLeftRight,
  LibraryBig,
  RotateCcw,
} from 'lucide-react'
import { useApp } from './context'
import { Icon } from './Common'
import { enzyme, mets, label, signed, stepFor, prompts } from '../domain/catalog'
import { fields, grade } from '../domain/grading'
import { examActive, undo, updateDraft } from '../domain/session'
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
  const { session: sessionValue, path, revise, notify } = useApp()
  const s = sessionValue!,
    key = s.current,
    c = s.cards[key],
    trial = examActive(s)
  const list = fields(s, key)
  const [bank, openBank] = useState(false)
  const [chosen, choose] = useState('')
  const [ghost, dragTo] = useState<{ x: number; y: number; word: string }>()
  const drag = useRef<{ id: number; x: number; y: number; word: string; active: boolean } | null>(null)
  const multi = useRef(false)
  const changed = (patch: Draft) => {
    clearError()
    revise((d) => {
      const card = d.session!.cards[key]
      updateDraft(card, patch)
      card.spent = false
    })
  }
  const names = ['enzyme', 'entry', 'products'].filter((k) => list.includes(k))
  const wrong = (f: string) => c.wrong.includes(f) && c.tried?.[f] === c.draft[f]
  const right = (f: string) => c.attempts > 0 && !c.wrong.includes(f) && c.draft[f] === c.tried?.[f]
  const state = (f: string) => (wrong(f) || focusError === f ? 'wrong' : right(f) ? 'right' : '')
  const numbers = list.filter((f) => !['enzyme', 'entry', 'products', 'direction', 'choice'].includes(f))
  const words = shuffle(
    [
      ...new Set(
        path.steps.flatMap((t) => [
          ...(names.includes('entry') ? [mets[path.start].short] : []),
          ...(names.includes('enzyme') ? [enzyme(t).short] : []),
          ...(names.includes('products') ? t.outputs.map((id) => mets[id].short) : []),
        ]),
      ),
    ],
    s.id + key,
  )
  function drop(f: string, word: string) {
    if (!word || !names.includes(f)) return
    const append =
      f === 'products' && stepFor(key).outputs.length > 1 && !!c.draft[f] && !/[+和、]/.test(c.draft[f])
    changed({ [f]: append ? c.draft[f] + ' + ' + word : word })
    choose('')
  }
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
              onPointerDown={(e) => {
                if (chosen) {
                  e.preventDefault()
                  drop(f, chosen)
                }
              }}
              onFocus={() => {
                if (chosen) drop(f, chosen)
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
        <Icon
          label="撤销"
          disabled={!c.history.length}
          onClick={() => {
            clearError()
            revise((d) => undo(d.session!.cards[key]))
          }}
        >
          <Undo2 />
        </Icon>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            choose('')
            changed(Object.fromEntries(list.map((k) => [k, ''])))
          }}
        >
          <RotateCcw size={15} />
          清空本步
        </button>
        {!trial && !!names.length && (
          <button
            type="button"
            className="ghost bank-button"
            aria-expanded={bank}
            onClick={() => {
              choose('')
              openBank(!bank)
              if (!bank)
                requestAnimationFrame(() =>
                  document
                    .querySelector('.exercise-panel [data-answer]')
                    ?.scrollIntoView({ block: 'start' }),
                )
              if (!bank)
                revise((d) => {
                  d.session!.cards[key].usedBank = true
                })
            }}
          >
            <LibraryBig size={15} />
            {bank ? '收起词库' : '借助词库'}
          </button>
        )}
      </div>
      {bank && (
        <div
          className="bank"
          onPointerDownCapture={(e) => {
            if (!e.isPrimary) {
              multi.current = true
              drag.current = null
              dragTo(undefined)
            }
          }}
        >
          <p>
            {chosen ? '已选 ' + chosen + '，点输入框放入。' : '先点词再点输入框，也可直接拖入。'}{' '}
            本步计为借助词库。
          </p>
          {words.map((word) => (
            <button
              key={word}
              type="button"
              aria-pressed={chosen === word}
              onClick={(e) => {
                if (e.detail === 0) choose(chosen === word ? '' : word)
              }}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return
                multi.current = false
                e.currentTarget.setPointerCapture(e.pointerId)
                drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, word, active: false }
              }}
              onPointerMove={(e) => {
                const d = drag.current
                if (!d || multi.current || d.id !== e.pointerId) return
                if (Math.hypot(d.x - e.clientX, d.y - e.clientY) > 7) d.active = true
                if (d.active) dragTo({ x: e.clientX, y: e.clientY, word })
              }}
              onPointerCancel={() => {
                drag.current = null
                dragTo(undefined)
              }}
              onPointerUp={(e) => {
                const d = drag.current
                drag.current = null
                dragTo(undefined)
                if (!d || multi.current || d.id !== e.pointerId) return
                if (!d.active) {
                  choose(chosen === word ? '' : word)
                  return
                }
                const target = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest<HTMLElement>('[data-answer]')?.dataset.answer
                if (target && names.includes(target)) drop(target, word)
                else notify('拖到名称输入框内，或点选后再点输入框。')
              }}
            >
              <GripVertical size={11} />
              {word}
            </button>
          ))}
          {ghost && (
            <span className="word-bank-ghost" style={{ left: ghost.x, top: ghost.y }}>
              {ghost.word}
            </span>
          )}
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
