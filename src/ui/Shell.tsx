import { cardsFor } from '../domain/courseStudy'
import {
  BookOpen,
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
} from 'lucide-react'
import { Glyph, Icon, Logo, ModalBox } from './Common'
import { useApp, modeName, offlineNames } from './context'
import { data, program } from '../domain/catalog'
import { dueEvents, examDays, independentEnzymes, resume, pending } from '../domain/session'

export function Header() {
  const { m, small, show, rail, toggleRail, session: s, review, go, saving, revise, path } = useApp()
  const count = dueEvents(m).length + cardsFor(m).length
  const back = () => (s ? show('exit') : go(m.path))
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
        <Icon label="设置" onClick={() => show('settings')}>
          <Settings />
        </Icon>
        {s ? (
          <button className="secondary action" onClick={() => show('exit')}>
            <CornerUpLeft size={17} />
            返回探索
          </button>
        ) : m.tab === 'review' ? (
          <button className="primary action" onClick={() => go(m.path)}>
            回到地图
            <ArrowRight size={17} />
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
export function Rail({ mobile = false }: { mobile?: boolean }) {
  const { m, path, session: s, go, rail, show, review, offline, select } = useApp()
  const expanded = mobile || rail
  const days = examDays(m.exam)
  const learned = independentEnzymes(m, path.id)
  const full = m.rounds.filter((r) => r.path === path.id && r.independent)
  const due = dueEvents(m).filter((e) => e.path === path.id).length
  return (
    <aside className={'rail ' + (expanded ? '' : 'mini')} aria-label="学习导航">
      <div className="rail-scroll">
        {expanded && <h4>{s ? '正在重建' : '代谢通路'}</h4>}
        <div className="path-list">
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
          {!s && (
            <button
              className="overview-link"
              aria-label="课件通路"
              title="课件通路"
              onClick={() => show('course')}
            >
              <BookOpen size={19} />
              <span>课件通路</span>
            </button>
          )}
          {data.pathways.map((p) => (
            <button
              key={p.id}
              className="path-link"
              aria-label={expanded ? undefined : p.zh}
              title={p.zh}
              aria-current={p.id === m.path ? 'page' : undefined}
              onClick={() => go(p.id)}
            >
              <Glyph id={p.id} />
              <span>
                <b>{m.lang === 'en' ? (p.en.length > 13 ? p.short : p.en) : p.zh}</b>
                <small>{m.lang === 'zh' ? p.steps.length + ' 步' : p.en}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="rail-block">
          {expanded && <h4>{s ? modeName(s, path) : '学习工具'}</h4>}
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
              {!!pending(m, m.path) && (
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
          {m.examPlan && days >= 0 && (
            <button className="exam-date" onClick={() => show('settings')}>
              距考试 <b>{days}</b> 天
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
