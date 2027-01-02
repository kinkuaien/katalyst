import { savedRound } from '../domain/rebuild'
import { useState, useEffect, useRef } from 'react'
import { matchesPage, sourceLabel } from '../data/lessons'
import { routes } from '../data/routes'
import { molecule, sugars } from '../data/sugars'
import { Search, ChevronDown, ListTree } from 'lucide-react'
import { cardsFor } from '../domain/courseStudy'
import {
  CircleCheck,
  Menu,
  Orbit,
  Settings,
  Languages,
  Layers3,
  History,
  Network,
  GraduationCap,
  ChevronRight,
  CornerUpLeft,
  PanelLeftClose,
  PanelLeftOpen,
  CloudOff,
  ArrowRight,
  Check,
  CircleDashed,
  PencilLine,
  RotateCcw,
  TriangleAlert,
  CalendarDays,
  ArrowUpRight,
  SearchX,
} from 'lucide-react'
import { Glyph, Icon, Logo, ModalBox, ThemeKey } from './Common'
import { useApp, modeName, offlineNames } from './context'
import { paths, program } from '../domain/catalog'
import { dueEvents, examDays, independentEnzymes, resume, pending } from '../domain/session'

export function Header() {
  const { m, small, show, rail, toggleRail, session: s, review, go, saving, revise, path } = useApp()
  const count = dueEvents(m).length + cardsFor(m).length
  const { study } = useApp()
  const back = () => {
    if (s) show('exit')
    else if (m.study) study(m.study.key)
    else go(m.path)
  }
  const restore = pending(m, path.id)
  return (
    <header className="bar">
      <div className="brand">
        {small && (
          <Icon label="通路导航" onClick={() => show('mobileNav')}>
            <Menu />
          </Icon>
        )}
        <Logo />
        <span>katalyst</span>
        {!small && (
          <Icon label={rail ? '折叠通路' : '展开通路'} onClick={toggleRail}>
            {rail ? <PanelLeftClose /> : <PanelLeftOpen />}
          </Icon>
        )}
      </div>
      <nav aria-label="主导航">
        <button aria-label="通路地图" aria-current={m.tab === 'atlas' ? 'page' : undefined} onClick={back}>
          <Network /> <span>通路地图</span>
        </button>
        <button
          aria-label={'今日复习' + (count ? ' ' + count : '')}
          aria-current={m.tab === 'review' ? 'page' : undefined}
          onClick={review}
        >
          <History /> <span>今日复习</span>
          {!!count && <b>{count}</b>}
        </button>
      </nav>
      <div className="bar-actions">
        <button
          className={
            'save-state ' + (saving === '已保存' ? '' : saving === '保存中' ? 'saving' : 'warning')
          }
          onClick={() => show('settings')}
          aria-label={'数据与备份 · ' + saving}
        >
          {saving === '已保存' ? (
            <CircleCheck size={15} />
          ) : saving === '保存中' ? (
            <CircleDashed size={15} />
          ) : (
            <TriangleAlert size={16} />
          )}
          <span>{saving === '已保存' || saving === '保存中' ? saving : '保存异常'}</span>
        </button>
        <button
          className="lang"
          onClick={() => show('language')}
          aria-label={(m.lang === 'bi' ? '双语' : m.lang === 'en' ? 'EN' : '中文') + ' · 术语语言'}
        >
          <Languages size={18} />
          <span>{m.lang === 'bi' ? '双语' : m.lang === 'en' ? 'EN' : '中文'}</span>
        </button>
        <ThemeKey />
        <Icon label="设置" onClick={() => show('settings')}>
          <Settings />
        </Icon>
        {s ? (
          <button className="secondary action" onClick={() => show('exit')}>
            <CornerUpLeft size={17} />
            返回探索
          </button>
        ) : m.tab === 'review' ? (
          <button className="primary action" onClick={back}>
            回到地图
            <ArrowRight size={17} />
          </button>
        ) : m.study ? (
          <button className="primary action" onClick={() => study(m.study!.key, 'practice')}>
            <PencilLine size={17} />
            {savedRound(m, m.study.key, m.study.drill, m.study.step) ? '继续练习' : '开始重建'}
          </button>
        ) : restore ? (
          <button className="primary action" onClick={() => revise((d) => resume(d, d.path))}>
            继续练习
            <ArrowRight size={17} />
          </button>
        ) : (
          <button className="primary action" onClick={() => show('start')}>
            <PencilLine size={17} />
            开始重建
          </button>
        )}
      </div>
    </header>
  )
}
const sections = [...new Set(routes.map((r) => r.chapter))]
const searchText = routes.map((r) => {
  const book = sugars[r.key]
  const terms = [...new Set(book.steps.flatMap((s) => [...s.inputs, ...s.outputs]))].map(molecule)
  return JSON.stringify([r, book, terms]).toLowerCase()
})
function PathList({ expanded }: { expanded: boolean }) {
  const { m, study, show } = useApp()
  const current = routes.find((r) => (m.study ? r.key === m.study.key : r.full === m.path))!
  const [open, setOpen] = useState([current.chapter])
  const [query, search] = useState('')
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setOpen((prev) => (prev.includes(current.chapter) ? prev : [...prev, current.chapter]))
    search('')
  }, [current])
  useEffect(() => {
    if (!expanded) return
    if (query) {
      // The last studied route can be far down the list. Keep the first
      // match within reach even while the software keyboard is visible.
      const pane = root.current?.closest('.nav-dialog .rail-scroll')
      if (pane) pane.scrollTop = 0
      return
    }
    const frame = requestAnimationFrame(() =>
      root.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }),
    )
    return () => cancelAnimationFrame(frame)
  }, [current, expanded, query])
  if (!expanded)
    return (
      <button
        className="overview-link"
        aria-label="全部代谢通路"
        title="全部代谢通路"
        onClick={() => show('mobileNav')}
      >
        <ListTree size={20} />
      </button>
    )
  const term = query.trim().toLowerCase()
  const list = routes.filter((r, i) => {
    const [a, b] = r.pages.split('–').map(Number)
    if (!term) return true
    if (matchesPage(r.name, term) || (+term >= a && +term <= b)) return true
    return !/^\d+$/.test(term) && searchText[i].includes(term)
  })
  return (
    <div className="path-tree" ref={root} data-searching={term ? true : undefined}>
      <label className="course-find">
        <Search size={16} />
        <input
          aria-label="搜索通路"
          name="pathway"
          type="search"
          placeholder="通路、酶或页码"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {!term && (
        <button className="fold-chapters" onClick={() => setOpen(open.length ? [] : [current.chapter])}>
          {open.length ? '收起分类' : '展开当前分类'}
          <span>{sections.length} 类</span>
        </button>
      )}
      {term && <small role="status">找到 {list.length} 条通路</small>}
      {!list.length && (
        <div className="empty-search">
          <SearchX size={24} />
          <p>试试通路名、缩写，或用 11:55 查第 11 讲第 55 页。</p>
          <button
            onClick={() => {
              search('')
              root.current?.querySelector('input')?.focus()
            }}
          >
            清空搜索
          </button>
        </div>
      )}
      {sections.map((chapter) => {
        const items = list.filter((r) => r.chapter === chapter)
        if (!items.length) return null
        const visible = !!term || open.includes(chapter)
        return (
          <div key={chapter} className="path-section">
            <button
              className="path-heading"
              aria-expanded={visible}
              disabled={!!term}
              onClick={() => setOpen(visible ? open.filter((c) => c !== chapter) : [...open, chapter])}
            >
              <ChevronDown size={14} />
              {chapter === '代谢整合' ? '全身代谢整合' : chapter}
              <small>{items.length}</small>
            </button>
            {visible &&
              items.map((r) => {
                const path = r.full ? paths[r.full] : undefined
                const round = savedRound(
                  m,
                  r.key,
                  m.study?.key === r.key && m.study.drill === 'pair' ? 'pair' : undefined,
                )
                return (
                  <button
                    className="route-entry path-link"
                    data-core={r.full}
                    key={r.key}
                    title={r.name + ' · ' + sourceLabel(r.name)}
                    aria-current={current === r ? 'page' : undefined}
                    onClick={() => {
                      search('')
                      study(r.key)
                    }}
                  >
                    {path ? <Glyph id={path.id} /> : <i />}
                    <span>{path && m.lang === 'en' ? path.en : r.name}</span>
                    <small>{round ? round.index + '/' + round.order.length : r.steps.length + ' 步'}</small>
                  </button>
                )
              })}
          </div>
        )
      })}
    </div>
  )
}
// The network shortcut stands apart from individual lessons in the index.
function NetworkMark() {
  return (
    <svg aria-hidden="true" className="network-mark" viewBox="0 0 92 68" fill="none">
      <g stroke="currentColor" strokeWidth="1.25">
        <path d="M18 48 37 37V15L56 4l19 11v22L56 48 37 37M75 15 94 4M75 37l19 11M56 48v22M37 15 18 4" />
        <path d="M42 18 56 10M70 18v16M42 34l14 8" />
      </g>
      <g fill="currentColor">
        <circle cx="18" cy="48" r="3" />
        <circle cx="37" cy="37" r="3.5" />
        <circle cx="56" cy="4" r="3" />
        <circle cx="75" cy="37" r="4" />
        <circle cx="56" cy="48" r="3" />
      </g>
    </svg>
  )
}
export function Rail({ mobile = false }: { mobile?: boolean }) {
  const { m, path, session: s, rail, show, review, offline, select } = useApp()
  const expanded = mobile || rail
  const days = examDays(m.exam)
  const learned = independentEnzymes(m, path.id)
  const detailed = m.study && routes.find((r) => r.key === m.study?.key)
  const pair = m.study?.drill === 'pair'
  const round = detailed ? savedRound(m, detailed.key, pair ? 'pair' : undefined) : undefined
  const full = m.rounds.filter((r) => r.path === path.id && r.independent)
  const due = detailed
    ? cardsFor(m).filter((x) => x.name === detailed.key).length
    : dueEvents(m).filter((e) => e.path === path.id).length
  return (
    <aside className={'rail ' + (expanded ? '' : 'mini')} aria-label="学习导航">
      <div className="rail-scroll">
        {expanded && (
          <h2>
            {s ? (
              '正在重建'
            ) : (
              <>
                代谢通路 <span>{routes.length}</span>
              </>
            )}
          </h2>
        )}
        <div className="path-list">
          {!s && !m.paper && m.study?.mode !== 'practice' && (
            <button
              className="overview-link network-open"
              title="代谢关系总图"
              aria-label="代谢关系总图"
              onClick={() => show('network')}
            >
              <Network size={19} />
              <span>代谢关系总图</span>
              {expanded && (
                <>
                  <NetworkMark />
                  <ArrowUpRight size={15} />
                </>
              )}
            </button>
          )}
          {!s && (
            <button
              className="overview-link"
              title="葡萄糖氧化全图"
              aria-label="全程地图"
              onClick={() => show('overview')}
            >
              <Orbit size={19} />
              <span>全程地图</span>
            </button>
          )}
          <PathList expanded={expanded} />
        </div>
        <div className="rail-block">
          {expanded && <h2>{s ? modeName(s, path) : '学习工具'}</h2>}
          {s ? (
            <>
              {expanded && (
                <div className="mini-steps">
                  {s.keys.map((k, i) => (
                    <button
                      key={k}
                      aria-current={s.current === k ? 'step' : undefined}
                      onClick={() => {
                        select(k)
                        show(null)
                      }}
                    >
                      {s.cards[k].success ? (
                        <Check />
                      ) : s.cards[k].wrong.length ? (
                        <TriangleAlert />
                      ) : (
                        <CircleDashed />
                      )}
                      {k === 'sum'
                        ? '收支核对'
                        : s.mode === 'review' || s.mode === 'drill'
                          ? '第 ' + (i + 1) + ' 题'
                          : '第 ' + Number(k.slice(1)) + ' 步'}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <button
                className="tool-link"
                title="专项练习"
                aria-label="专项练习"
                onClick={() => show('challenge')}
              >
                <GraduationCap />
                <span>专项练习</span>
              </button>
              <button className="tool-link" title="重建记录" aria-label="重建记录" onClick={review}>
                <Layers3 />
                <span>重建记录</span>
                {!!due && expanded && <em>{due}</em>}
              </button>
              {!m.study && !!pending(m, m.path) && (
                <button
                  className="tool-link"
                  title="续练选项"
                  aria-label="续练选项"
                  onClick={() => show('resume')}
                >
                  <RotateCcw />
                  <span>续练选项</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {expanded && !s && (
        <div className="progress-card">
          <button className="progress-head" onClick={review}>
            <b>学习进度</b>
            <ChevronRight size={16} />
          </button>
          {detailed ? (
            <>
              <p>{detailed.name}</p>
              <progress
                aria-label="通路重建进度"
                value={round?.index ?? 0}
                max={round?.order.length ?? detailed.steps.length}
              />
              <p>
                {pair ? '酶和产物' : '已重建'} {round?.index ?? 0} /{' '}
                {round?.order.length ?? detailed.steps.length} 步 · 待复习 {due}
              </p>
            </>
          ) : (
            <>
              <div className="progress-bars">
                {path.steps.map((t) => (
                  <i key={t.id} className={learned.has(t.reaction + '.enzyme') ? 'done' : ''} />
                ))}
              </div>
              <p>
                独立答对酶名{' '}
                <b>
                  {learned.size} / {path.steps.length}
                </b>
              </p>
              <p>
                独立重建 <b>{full.length} 次</b>
              </p>
            </>
          )}
          {m.examPlan && days >= 0 && (
            <button className="exam-date" onClick={() => show('settings')}>
              <CalendarDays size={15} /> 距考试 <b>{days}</b> 天
            </button>
          )}
        </div>
      )}
      <button
        className="storage"
        onClick={() => show('settings')}
        aria-label={expanded ? undefined : offlineNames[offline]}
      >
        {offline === 'native' || offline === 'installed' ? <CircleCheck /> : <CloudOff />}
        <span>
          {offlineNames[offline]}
          <small>{program}</small>
        </span>
      </button>
    </aside>
  )
}
export function MobileNav() {
  return (
    <ModalBox title="通路导航" extra="nav-dialog">
      <Rail mobile />
    </ModalBox>
  )
}
