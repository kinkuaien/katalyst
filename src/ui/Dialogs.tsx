import { routes } from '../data/routes'
import { savedRound } from '../domain/rebuild'
import { MetabolicNetwork } from '../map/MetabolicNetwork'
import { MapKey } from '../map/MapKey'
import { Overview } from '../map/Overview'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  Download,
  FileUp,
  Languages,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react'
import { ModalBox, Icon } from './Common'
import { useApp, modeName } from './context'
import { start, enter, handIn, resume, park, examActive, pending } from '../domain/session'
import type { Memory, Stage, Scope } from '../domain/types'
import { data, program, scopeTitle } from '../domain/catalog'
import { origin, exportBackup } from '../storage'
import { readBackup } from '../domain/backup'

function Start() {
  const { m, path, step, launch, study } = useApp()
  const [stage, choose] = useState<Stage | 'pair'>('full')
  const route = routes.find((r) => r.full === path.id)!
  const pair = savedRound(m, route.key, 'pair')
  const [target, setTarget] = useState<'enzyme' | 'products'>('enzyme')
  const [timed, time] = useState(false)
  const [scope, change] = useState<Scope>(m.scope)
  const loop = !!path.anchor
  const next = start(m.path, stage === 'pair' ? 'full' : stage, step.code, scope, timed)
  if (stage === 'single') next.singleTarget = target
  const keyCount = next.keys.length - 1
  const minutes = Math.round(((next.endAt ?? 0) - next.started) / 60000)
  return (
    <ModalBox title={'重建' + path.zh} extra="start-dialog">
      <p className="muted">
        {stage === 'pair' ? (
          '分步详图只核对酶和产物。进度单独保存，原来的重建草稿会保留。'
        ) : (
          <>
            {path.steps.length > 1 ? '点箭头编号可跳步。' : '单独核对连接反应。'}
            首次全部答对，且没看提示、词库或原图，才计入独立重建。
          </>
        )}
      </p>
      <div className="mode-list">
        {(['full', 'pair', 'gap', 'single'] as const)
          .filter((x) => x !== 'gap' || path.steps.length >= 3)
          .map((x) => {
            const name =
              x === 'full'
                ? path.id === 'bridge'
                  ? '重建连接反应'
                  : loop
                    ? '从锚点闭环'
                    : '只留起终点'
                : x === 'pair'
                  ? '酶和产物'
                  : x === 'gap'
                    ? '局部缺口'
                    : '单项遮挡'
            return (
              <button key={x} aria-pressed={stage === x} onClick={() => choose(x)} data-mode={x}>
                <span className={'glyph-mode ' + x}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <i key={i} />
                  ))}
                </span>
                <span>
                  <b>{name}</b>
                  <small>
                    {x === 'full'
                      ? loop
                        ? '草酰乙酸出发，补回八步和总账。'
                        : '补全主产物、酶、方向和收支，核对总账。'
                      : x === 'pair'
                        ? '分步详图 ' +
                          (pair ? pair.index + ' / ' : '') +
                          route.steps.length +
                          ' 步，只填两项。'
                        : x === 'gap'
                          ? '从当前附近选连续三步。'
                          : '只遮住当前反应的酶名或主产物。'}
                  </small>
                </span>
                {stage === x ? <Check size={18} /> : <ChevronRight size={16} />}
              </button>
            )
          })}
      </div>
      {stage === 'single' && (
        <div className="seg" role="group" aria-label="遮挡内容">
          <button aria-pressed={target === 'enzyme'} onClick={() => setTarget('enzyme')}>
            酶名
          </button>
          <button aria-pressed={target === 'products'} onClick={() => setTarget('products')}>
            主产物
          </button>
        </div>
      )}
      {(stage === 'gap' || (stage === 'full' && path.id !== 'glycolysis')) && (
        <div className="seg">
          {(['unit', 'glucose'] as const).map((v) => (
            <button key={v} aria-pressed={scope === v} onClick={() => change(v)}>
              {scopeTitle(path, v)}
            </button>
          ))}
        </div>
      )}
      {stage !== 'pair' && (
        <label className="switch-line">
          <Clock size={18} />
          <span>
            限时交卷
            <small>{timed ? minutes + ' 分钟，交卷后才显示反馈' : '默认逐步反馈，可随时请求提示'}</small>
          </span>
          <input type="checkbox" checked={timed} onChange={(e) => time(e.target.checked)} />
        </label>
      )}
      {stage === 'full' && (
        <p className="fine">
          {keyCount} 步 + 总账 · {scopeTitle(path, next.scope)} · 保留当前视口
        </p>
      )}
      {stage !== 'pair' && m.parked[path.id] && (
        <p className="warn">开始新一轮会替换该通路尚未完成的草稿。已提交的作答历史仍保留。</p>
      )}
      <button
        className="primary wide"
        onClick={() => (stage === 'pair' ? study(route.key, 'practice', 0, 'pair') : launch(next))}
      >
        进入重建 <ArrowRight size={17} />
      </button>
    </ModalBox>
  )
}
function Challenge() {
  const { path, launch, step, m } = useApp()
  const list = data.questions.filter((q) => q.path === path.id)
  const kinds = {
    carbon: '碳追踪',
    direction: '不可逆步骤',
    regulation: '调控原因',
    cofactor: '辅酶与因子',
    location: '区室',
    concept: '反应关系',
  }
  const categories = [...new Set(list.map((q) => q.kind))]
  function run(keys: string[]) {
    launch(start(path.id, 'drill', step.code, 'unit', false, keys))
  }
  return (
    <ModalBox title={path.zh + '专项练习'}>
      <p className="muted">自编题 · 作答后查看依据和对应反应。</p>
      {m.parked[path.id] && (
        <p className="warn">本通路有未完成的练习。开始专项会替换草稿，已提交的记录保留。</p>
      )}
      <div className="choices">
        {categories.map((k) => {
          const keys = list.filter((q) => q.kind === k).map((q) => q.id)
          return (
            <button key={k} onClick={() => run(keys)}>
              <BookOpen size={18} />
              <b>{kinds[k]}</b>
              <span>{keys.length} 题</span>
              <ChevronRight size={17} />
            </button>
          )
        })}
      </div>
      <button className="wide primary" onClick={() => run(list.map((q) => q.id))}>
        练习全部 {list.length} 题 <ArrowRight size={18} />
      </button>
    </ModalBox>
  )
}
function Settings() {
  const { night, toggleTheme } = useApp()
  const { m, saving, offline, revise, restore } = useApp()
  const [preview, previewData] = useState<Memory>()
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const [license, licenseOpen] = useState(false)
  const [ipadPackage, offerPackage] = useState(false)
  useEffect(() => {
    if (offline !== 'network' || location.protocol !== 'http:') return
    const ac = new AbortController()
    fetch('./ipad', { method: 'HEAD', signal: ac.signal, redirect: 'error', credentials: 'omit' })
      .then((r) =>
        offerPackage(
          r.ok &&
            r.headers.get('content-type') === 'application/zip' &&
            !!r.headers.get('content-disposition')?.includes(program + '.swiftpm.zip'),
        ),
      )
      .catch(() => {})
    return () => ac.abort()
  }, [offline])
  const info = {
    native: '程序和题库随本地应用提供，可断网重启。移除应用前请先导出进度。',
    local: '程序和题库已嵌入文件。请固定文件位置，定期导出进度。',
    network: '当前入口需要网络。要断网重启，请使用 iPad 本地包，或在 HTTPS 站点联网打开后确认已缓存。',
    installed:
      '当前版本的所有离线资源已核对。若添加到主屏幕，请在新入口联网启动一次，确认此处仍显示可离线。',
    update: '已缓存新版本。请等待已保存后重新打开。',
    checking: '正在核对离线文件。',
    failed: '缓存尚未就绪。请联网重新打开，或使用本地版。',
  }[offline]
  async function pick(file?: File) {
    previewData(undefined)
    fail('')
    if (!file) return
    try {
      if (file.size > 50000000) throw new Error('文件过大。')
      previewData(readBackup(await file.text()))
    } catch (e) {
      fail(e instanceof SyntaxError ? '文件不可读，请选择导出的 JSON。' : String(e))
    }
  }
  return (
    <ModalBox title="设置与数据" extra="settings-dialog">
      <h4>
        <ShieldCheck size={18} />
        {saving}
      </h4>
      <p className="muted">{info}</p>
      <p className="mono fine origin">{origin}</p>
      {ipadPackage && (
        <div className="ipad-option">
          <a className="primary wide" href="./ipad" download={program + '.swiftpm.zip'}>
            <Download size={16} />
            下载 iPad 离线包
          </a>
          <p className="fine">
            在「文件」中解压，用 Swift Playground 打开并运行。切换前先导出记录，到本地版再恢复。
          </p>
        </div>
      )}
      <div className="tools">
        <button
          className="secondary"
          onClick={() => {
            fail('')
            void exportBackup(m).catch(() => fail('导出未完成，请重试。'))
          }}
        >
          <Download size={17} />
          导出记录
        </button>
        <label className="secondary import">
          <FileUp size={17} />
          恢复备份
          <input
            aria-label="恢复备份"
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              void pick(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      </div>
      <p className="fine">
        {Object.keys(m.sugarRounds ?? {}).length > 0 && (
          <>通路重建 {Object.keys(m.sugarRounds ?? {}).length} 条 · </>
        )}
        {m.rounds.length} 轮练习 · {m.events.length}{' '}
        条作答。看到「已保存」后再退出。切换网址或设备时请用文件迁移。
      </p>
      {preview && (
        <div className="review-backup">
          <div className="row">
            <h4>恢复预览</h4>
            <Icon label="取消恢复" onClick={() => previewData(undefined)}>
              <X />
            </Icon>
          </div>
          <p>
            {new Date(preview.updated).toLocaleString()}
            <br />
            {preview.rounds.length} 轮练习 · {preview.events.length} 条作答 ·{' '}
            {preview.session ? '有当前练习' : '无当前练习'}
          </p>
          <p className="warn">将整体替换当前进度。请先导出需要保留的记录。</p>
          <button
            className="primary wide"
            disabled={busy}
            onClick={async () => {
              wait(true)
              try {
                await restore(preview)
              } catch {
                fail('本地写入失败，未替换当前进度。')
              } finally {
                wait(false)
              }
            }}
          >
            确认恢复
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      <label className="switch-line">
        夜间模式
        <input type="checkbox" checked={night} onChange={toggleTheme} />
      </label>
      <label className="switch-line">
        减弱动效
        <input
          type="checkbox"
          checked={m.reduced}
          onChange={() =>
            revise((d) => {
              d.reduced = !d.reduced
            })
          }
        />
      </label>
      <label className="switch-line">
        考前复习
        <input
          type="checkbox"
          checked={m.examPlan}
          onChange={() =>
            revise((d) => {
              d.examPlan = !d.examPlan
            })
          }
        />
      </label>
      {m.examPlan && (
        <label className="switch-line">
          考试日期
          <input
            type="date"
            value={m.exam}
            onChange={(e) => {
              if (e.target.value)
                revise((d) => {
                  d.exam = e.target.value
                })
            }}
          />
        </label>
      )}
      <details>
        <summary>操作帮助</summary>
        <p>
          点代谢物查看生成和消耗，点箭头编号答题。双指缩放，拖空白处平移。左右方向键切换步骤，空格播放，输入时按
          Enter 提交。碳点只表示主链碳数，不表示化学结构。放大可查看长名称。
        </p>
      </details>
      <details onToggle={(e) => licenseOpen(e.currentTarget.open)}>
        <summary>开源组件与许可</summary>
        {license && (
          <pre>
            {typeof __NOTICES__ === 'undefined' ? '开发环境 · 见各依赖的 LICENSE 文件。' : __NOTICES__}
          </pre>
        )}
      </details>
      <p className="fine mono">
        {program} · 知识库 {data.version}
      </p>
    </ModalBox>
  )
}
declare const __NOTICES__: string
export function Dialogs() {
  const { modal, show, m, session: s, revise, launch } = useApp()
  if (modal === 'network' && !s && !m.paper && m.network) return <MetabolicNetwork />
  if (modal === 'mapkey') return <MapKey />
  if (modal === 'overview') return <Overview />
  if (modal === 'settings') return <Settings />
  if (modal === 'start') return <Start />
  if (modal === 'challenge') return <Challenge />
  if (modal === 'language')
    return (
      <ModalBox title="术语语言">
        <div className="choices">
          {(
            [
              ['bi', '双语 · 中文与英文'],
              ['zh', '中文回忆'],
              ['en', '英文识别'],
            ] as const
          ).map(([v, title]) => (
            <button
              key={v}
              aria-pressed={m.lang === v}
              onClick={() => {
                revise((d) => {
                  d.lang = v
                })
                show(null)
              }}
            >
              <Languages size={16} />
              <b>{title}</b>
              {m.lang === v && <Check size={17} />}
            </button>
          ))}
        </div>
        <p className="fine">切换图中术语与酶名，解析保留中文。中英文名和常用缩写均可作答。</p>
      </ModalBox>
    )
  if (modal === 'resume') {
    const parked = pending(m, m.path)
    if (!parked) return null
    return (
      <ModalBox title="续练选项">
        <p>
          上次练习已完成 {parked.keys.filter((k) => parked.cards[k].success).length} / {parked.keys.length}{' '}
          项。
        </p>
        <button
          className="primary wide"
          onClick={() => {
            revise((d) => resume(d, d.path))
            show(null)
          }}
        >
          继续原练习
        </button>
        <button className="ghost wide" onClick={() => show('start')}>
          重新选择难度
        </button>
      </ModalBox>
    )
  }
  if (!s) return null
  if (modal === 'handin' || examActive(s)) {
    const missing = s.keys.filter((k) => !s.cards[k].spent).length
    return (
      <ModalBox title="确认交卷">
        <p>还剩 {missing} 项未标记完成。交卷会统一判题，漏填的项目可以在交卷后纠正。</p>
        <button
          className="primary wide"
          onClick={() => {
            revise((d) => {
              handIn(d)
              enter(d, d.session!)
            })
            show(null)
          }}
        >
          确认交卷
        </button>
        <button className="wide ghost" onClick={() => show(null)}>
          继续作答
        </button>
      </ModalBox>
    )
  }
  const reviewing = modal === 'pauseReview'
  return (
    <ModalBox title={reviewing ? '前往今日复习' : '返回探索'}>
      <p>
        {s.finished
          ? '这一轮已经完成，作答历史已保留。'
          : '进度会保留。查看原图或复习解析后，这轮将按借助资料完成记录，独立重建需另开一轮。'}
      </p>
      <button
        className="primary wide"
        onClick={() => {
          revise((d) => {
            park(d, true)
            d.tab = reviewing ? 'review' : 'atlas'
          })
          show(null)
        }}
      >
        {reviewing ? '保存并复习' : '返回地图'}
      </button>
      {!s.finished && (
        <button className="ghost wide" onClick={() => show(null)}>
          留在练习
        </button>
      )}
      {s.finished && !m.parked[s.path] && (
        <button
          className="ghost wide"
          onClick={() =>
            launch({
              ...start(
                s.path,
                s.mode,
                s.keys[0],
                s.scope,
                false,
                s.mode === 'review' || s.mode === 'drill' ? s.keys : undefined,
              ),
              singleTarget: s.singleTarget,
            })
          }
        >
          <RotateCcw size={15} />
          再练一轮{modeName(s, pathsFor(s.path))}
        </button>
      )}
    </ModalBox>
  )
}
function pathsFor(id: string) {
  return data.pathways.find((p) => p.id === id)!
}
