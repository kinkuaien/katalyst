import { createRoot } from 'react-dom/client'
import { loadTheme } from './ui/appearance'
import { App } from './App'
import { load } from './storage'
import '@xyflow/react/dist/base.css'
import './palette.css'
import './style.css'
import './ui/shell.css'
import './map/dedicated.css'
import './map/print.css'
import './map/network.css'
import './map/reading.css'
import './map/atlas.css'
import './map/choices.css'
import './map/flow.css'
import './map/feedback.css'
import './map/fullscreen.css'

const root = createRoot(document.getElementById('root')!)
Promise.all([load(), loadTheme()])
  .then(([memory, night]) => root.render(<App initial={memory} initialNight={night} />))
  .catch((e) => {
    root.render(
      <main className="failed">
        <h1>未能读取本地进度</h1>
        <p>原记录已保留。请检查浏览器是否允许本地存储，或用保存记录时的版本打开。</p>
        <p>{String(e)}</p>
        <button className="primary" onClick={() => location.reload()}>
          重新读取
        </button>
      </main>,
    )
  })
