import { markRevealed, savedRound } from './domain/rebuild'
import { routes } from './data/routes'
import { Study } from './map/Study'
import { CourseExam } from './map/CourseExam'
import { Journey } from './map/Journey'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Header, Rail, MobileNav } from './ui/Shell'
import { Details } from './ui/Details'
import { Atlas } from './map/Atlas'
import { AppContext } from './ui/context'
import type { Context, Modal, Revise } from './ui/context'
import { ExamClock, Exercise } from './ui/Exercise'
import { Dialogs } from './ui/Dialogs'
import { saveTheme } from './ui/appearance'
import { Review } from './ui/Review'
import { paths, steps, adjacent } from './domain/catalog'
import type { Memory, Session } from './domain/types'
import { switchPath, enter, park, point, examActive, handIn, pending, resume } from './domain/session'
import { persist, offline } from './storage'
import type { Ready } from './storage'

function useMedia(query: string) {
  const [result, set] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const q = matchMedia(query)
    const update = () => set(q.matches)
    q.addEventListener('change', update)
    return () => q.removeEventListener('change', update)
  }, [query])
  return result
}

export function App({ initial, initialNight }: { initial: Memory; initialNight: boolean }) {
  const current = useRef(initial)
  const [m, set] = useState(initial)
  const [night, setNight] = useState(initialNight)
  const [modal, setModal] = useState<Modal>(initial.network?.open ? 'network' : null)
  const small = useMedia('(max-width: 899px)')
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const [panel, setPanel] = useState(() => !small || !!initial.session)
  const [expanded, toggle] = useState(() => innerWidth >= 900)
  const [playing, play] = useState(false)
  const [ready, setReady] = useState<Ready>('checking')
  const [saving, saveText] = useState('保存中')
  const [notice, notify] = useState('')
  const path = paths[m.path]
  const step = steps[m.selected[m.path]] ?? path.steps[0]
  const s = m.session
  const put = useCallback((next: Memory, commit = true) => {
    next.updated = Math.max(Date.now(), current.current.updated + 1)
    if (commit) {
      current.current = next
      set(next)
    }
    saveText('保存中')
    return persist(next)
      .then(() => {
        if (!commit) {
          current.current = next
          set(next)
        }
        if (current.current === next) saveText('已保存')
      })
      .catch((e) => {
        if (current.current === next || !commit) saveText(e instanceof Error ? e.message : String(e))
        if (!commit) throw e
      })
  }, [])
  const revise = useCallback<Revise>(
    (fn) => {
      const next = structuredClone(current.current)
      const before = next.study
      fn(next)
      if (
        before?.mode === 'practice' &&
        ((before.key === next.study?.key &&
          ['explore', 'tour', 'canvas', 'outline'].includes(next.study.mode)) ||
          (!next.study &&
            next.tab === 'atlas' &&
            routes.some((r) => r.key === before.key && r.full === next.path)))
      ) {
        markRevealed(next, before)
      }
      void put(next)
    },
    [put],
  )
  function show(next: Modal) {
    if (next === 'network') {
      if (s || m.paper) return
      revise((d) => {
        const pos = d.study
        const prior = d.network
        if (pos?.mode === 'practice') {
          const same =
            prior?.mode === 'practice' &&
            prior.key === pos.key &&
            prior.step === pos.step &&
            prior.drill === pos.drill
          d.network = {
            ...(prior?.drills ? { drills: prior.drills } : {}),
            key: pos.key,
            step: pos.step,
            mode: 'practice',
            ...(pos.drill ? { drill: pos.drill } : {}),
            open: true,
            detail: true,
            ...(same && prior.detail && prior.view ? { view: prior.view } : {}),
          }
        } else if (prior) prior.open = true
        else {
          const key = pos?.key ?? routes.find((r) => r.full === d.path)!.key
          d.network = { key, step: pos?.step ?? d.mapViews?.[key]?.step ?? 0, mode: 'explore', open: true }
        }
      })
    } else if (modal === 'network') {
      revise((d) => {
        if (d.network) d.network.open = false
      })
    }
    setModal(next)
  }
  useEffect(() => {
    void offline(setReady)
    revise(() => {})
  }, [revise])
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(''), 3100)
      return () => clearTimeout(timer)
    }
  }, [notice])
  useEffect(() => {
    if (!playing || s || m.tab !== 'atlas' || modal) return
    const id = setTimeout(() => {
      if (m.selected[path.id] === 'reset')
        revise((d) => {
          d.selected[path.id] = path.steps[0].code
          delete d.focus
        })
      else if (step === path.steps.at(-1)) play(false)
      else
        revise((d) => {
          delete d.focus
          d.selected[path.id] = adjacent(path, step.code, 1)
        })
    }, 2000)
    return () => clearTimeout(id)
  }, [playing, m.selected, m.tab, modal, s, step, path, revise])
  useEffect(() => {
    if (!s || !examActive(s)) return
    const tick = () => {
      const session = current.current.session
      if (session && examActive(session) && session.endAt! <= Date.now()) {
        show(null)
        revise((d) => handIn(d))
        notify('计时结束，已交卷。未填项目已标记。')
      }
    }
    const id = window.setInterval(tick, 500)
    document.addEventListener('visibilitychange', tick)
    tick()
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [s?.id, s?.endAt, s?.handed, revise])
  useEffect(() => {
    const adjust = () => {
      const v = window.visualViewport
      if (!v) return
      document.documentElement.style.setProperty('--vh', Math.round(v.height) + 'px')
      document.documentElement.style.setProperty('--vo', Math.round(v.offsetTop) + 'px')
    }
    window.visualViewport?.addEventListener('resize', adjust)
    window.visualViewport?.addEventListener('scroll', adjust)
    adjust()
    return () => {
      window.visualViewport?.removeEventListener('resize', adjust)
      window.visualViewport?.removeEventListener('scroll', adjust)
    }
  }, [])
  const select = (key: string, open = true) => {
    play(false)
    if (s && !s.keys.includes(key)) return
    revise((d) => {
      delete d.focus
      if (d.session) point(d, key)
      else if (steps[key]) d.selected[d.path] = key
    })
    if (open && !document.querySelector('[data-full-map]')) setPanel(true)
  }
  function go(id: string, code?: string) {
    if (s && id === s.path) {
      show('exit')
      return
    }
    if (s && examActive(s)) {
      notify('限时练习中，请先交卷。')
      show(null)
      return
    }
    play(false)
    show(null)
    revise((d) => {
      park(d, true)
      d.tab = 'atlas'
      switchPath(d, id)
      delete d.focus
      if (!code) resume(d, id)
      else
        Object.values(d.parked)
          .filter((v) => v.path === id)
          .forEach((v) => {
            v.exposed = true
          })
      if (code) d.selected[id] = code
    })
    if (s && !s.finished && !s.exposed) notify('已保存草稿。切换通路后，本轮不计独立重建。')
    setPanel(!small || !!code || !!pending(m, id))
  }
  const study: Context['study'] = (key, mode = 'explore', index, drill) => {
    const route = routes.find((r) => r.key === key)
    if (!route) return
    if (s && examActive(s)) {
      notify('限时练习中，请先交卷。')
      show(null)
      return
    }
    // The current practice link and header action both mean "continue".
    if (
      !s &&
      mode === 'practice' &&
      m.study?.mode === mode &&
      m.study.key === key &&
      index === undefined &&
      !drill &&
      m.tab === 'atlas'
    ) {
      show(null)
      return
    }
    // Core lessons have an overview and a full reaction map. An explicit
    // index opens the matching detailed step. A plain navigation opens the overview.
    if (route.full && mode === 'explore' && index === undefined) {
      go(route.full)
      return
    }
    play(false)
    show(null)
    revise((d) => {
      const saved = d.mapViews?.[key]?.step
      const step =
        index ??
        (d.study?.key === key
          ? d.study.mode === 'practice'
            ? (saved ?? d.study.step)
            : d.study.step
          : (saved ?? 0))
      park(d, true)
      if (route.full && route.full !== d.path) switchPath(d, route.full)
      const existing = mode === 'practice' ? savedRound(d, key, drill) : undefined
      d.study = { key, mode, step: existing?.order[existing.index] ?? step, ...(drill ? { drill } : {}) }
      d.tab = 'atlas'
      delete d.focus
    })
    if (s && !s.finished) notify('已保存原通路草稿。')
  }
  function launch(session: Session) {
    play(false)
    show(null)
    setPanel(true)
    revise((d) => {
      park(d)
      if (session.mode !== 'review') delete d.parked[session.path]
      enter(d, session)
    })
  }
  useEffect(() => {
    if (s?.id) setPanel(true)
  }, [s?.id])
  function review() {
    if (s && examActive(s)) {
      notify('限时练习中，请先交卷。')
      return
    }
    show(null)
    play(false)
    if (s && !s.finished) {
      show('pauseReview')
      return
    }
    revise((d) => {
      park(d)
      d.tab = 'review'
      delete d.focus
    })
  }
  function playback(on: boolean) {
    if (on) {
      revise((d) => {
        delete d.focus
        if (step === path.steps.at(-1) || d.selected[path.id] === 'reset')
          d.selected[path.id] = path.steps[0].code
      })
    }
    play(on)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        m.study ||
        m.paper ||
        (e.key === 'Escape' && !!document.querySelector('[data-full-map]')) ||
        e.isComposing ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        modal ||
        m.tab !== 'atlas'
      )
        return
      const target = e.target as HTMLElement
      if (target.matches('input,textarea,select,[contenteditable]')) {
        if (e.key === 'Escape') target.blur()
        return
      }
      if (e.key === 'Escape') {
        if (s) show('exit')
        else setPanel(false)
        return
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const add = e.key === 'ArrowLeft' ? -1 : 1
        e.preventDefault()
        select(
          s
            ? s.keys[(s.keys.indexOf(s.current) + add + s.keys.length) % s.keys.length]
            : adjacent(path, step.code, add),
        )
      } else if (!s && e.key === ' ' && !target.closest('button,summary')) {
        e.preventDefault()
        playback(!playing)
      }
    }
    const back = (event: Event) => {
      // Android dispatches directly on window. Chrome may invoke this
      // listener before the canvas's own capture listener on the same target.
      if (event.defaultPrevented || document.querySelector('[data-full-map]')) return
      if (m.paper) {
        event.preventDefault()
        return
      }
      if (modal) show(null)
      else if (m.tab === 'review')
        revise((d) => {
          d.tab = 'atlas'
        })
      else if (m.study && m.study.mode !== 'explore') study(m.study.key)
      else if (small && panel && !m.study) setPanel(false)
      else if (s) show('exit')
      else return
      event.preventDefault()
    }
    window.addEventListener('katalyst-back', back)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('katalyst-back', back)
    }
  })
  const ctx: Context = {
    m,
    night,
    toggleTheme: () => {
      saveTheme(!night)
      setNight(!night)
    },
    study,
    path,
    step,
    session: s,
    revise,
    modal,
    show,
    small,
    rail: expanded,
    toggleRail: () => toggle((x) => !x),
    panel,
    setPanel,
    select,
    go,
    active: (k) => m.layers.includes(k),
    offline: ready,
    saving,
    playing,
    play: playback,
    review,
    launch,
    notify,
    restore: async (v) => {
      play(false)
      await put(structuredClone(v), false)
      setPanel(!small || !!v.session)
      setModal(v.network?.open ? 'network' : null)
      notify('已恢复本机进度')
    },
  }
  return (
    <AppContext.Provider value={ctx}>
      <div
        className={
          'app ' +
          (small ? 'small ' : '') +
          (expanded ? 'expanded ' : '') +
          (panel ? 'with-panel ' : '') +
          (s ? 'practicing ' : '') +
          (m.reduced || reduced ? 'reduced' : '')
        }
      >
        {m.paper ? (
          <CourseExam />
        ) : (
          <>
            <Header />
            <div className="workspace">
              {!small && <Rail />}
              {m.tab === 'review' ? (
                <Review />
              ) : (
                <Study>
                  <Atlas key={m.path} />
                  {panel && (s ? <Exercise key={s.id} /> : <Details />)}
                </Study>
              )}
            </div>
            {s && examActive(s) && <ExamClock end={s.endAt!} />}
            {modal === 'journey' ? (
              <Journey />
            ) : modal === 'mobileNav' ? (
              <MobileNav />
            ) : (
              modal && <Dialogs key={modal} />
            )}
          </>
        )}
        <div className={'toast ' + (notice ? 'show' : '')} role="status">
          {notice}
        </div>
      </div>
    </AppContext.Provider>
  )
}
