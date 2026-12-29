import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const read = (file) => fs.readFileSync(file, 'utf8')
const config = JSON.parse(read('package.json'))
const program = config.name + ' v' + config.version
const dir = 'dist'
fs.mkdirSync(dir, { recursive: true })
const write = (file, value) => fs.writeFileSync(path.join(dir, file), value)
const dg = (v) => createHash('sha256').update(v).digest('hex')
const options = {
  entryPoints: ['src/main.tsx'],
  bundle: true,
  metafile: true,
  write: false,
  outdir: 'bundle',
  minify: true,
  charset: 'utf8',
  target: 'safari16',
  format: 'iife',
  loader: { '.woff2': 'dataurl' },
  define: {
    'import.meta.env.DEV': 'false',
    'process.env.NODE_ENV': '"production"',
    __NOTICES__: 'window.katalystNotices',
  },
  legalComments: 'inline',
}
const result = await build(options)
const packages = new Set()
for (const file of Object.keys(result.metafile.inputs)) {
  if (!file.includes('node_modules/')) continue
  const name = file.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]
  if (name) packages.add(name)
}
const notices = []
for (const p of [...packages].sort()) {
  const base = 'node_modules/' + p
  const pkg = JSON.parse(read(base + '/package.json'))
  const license =
    p === 'react-compiler-runtime'
      ? '../react/LICENSE'
      : fs.readdirSync(base).find((k) => /^(license|licence|ofl|copying)(\..+)?$/i.test(k))
  if (!license) throw Error(p + ' license missing')
  notices.push(p + ' ' + pkg.version + ' · ' + pkg.license + '\n' + read(base + '/' + license))
}
const credit = notices.join('\n\n')
const css = result.outputFiles.find((f) => f.path.endsWith('.css')).text
const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text
const template = read('index.html')
  .replace('katalyst · 代谢地图', program + ' · 代谢地图')
  .replace(
    /<script type="module".*?<\/script>/,
    () =>
      '<style>' +
      css +
      '</style>\n<script>window.katalystNotices=' +
      JSON.stringify(credit).replaceAll('<', '\\u003c') +
      ';\n' +
      js.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
  .replace(
    'data:,',
    'data:image/svg+xml;base64,' + Buffer.from(read('scripts/icon.svg')).toString('base64'),
  )
const standalone = template.replace('<!-- offline -->', '')
fs.mkdirSync('artifacts', { recursive: true })
fs.writeFileSync('artifacts/' + program + '.html', standalone)
fs.writeFileSync('artifacts/THIRD_PARTY_NOTICES.txt', credit)
write(
  'index.html',
  template.replace(
    '<!-- offline -->',
    '<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./apple-touch-icon.png">',
  ),
)
for (const [name, dimension] of [
  ['apple-touch-icon', 180],
  ['icon-192', 192],
  ['icon-512', 512],
]) {
  const icon = await sharp('scripts/icon.svg').resize(dimension).removeAlpha().png().toBuffer()
  write(name + '.png', icon)
}
write(
  'manifest.webmanifest',
  JSON.stringify({
    name: program,
    short_name: 'katalyst',
    id: './',
    start_url: './',
    scope: './',
    lang: 'zh-Hans',
    display: 'standalone',
    theme_color: '#ffffff',
    background_color: '#eef3f6',
    description: '双语生物化学通路重建与复习',
    icons: [192, 512].map((n) => ({
      src: './icon-' + n + '.png',
      sizes: n + 'x' + n,
      type: 'image/png',
      purpose: 'any maskable',
    })),
  }),
)
const assets = Object.fromEntries(
  ['index.html', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'].map(
    (k) => [k, dg(fs.readFileSync(dir + '/' + k))],
  ),
)
const cache = dg(JSON.stringify(assets)).slice(0, 18)
write(
  'sw.js',
  'const RELEASE=' +
    JSON.stringify(program) +
    ',STORE="katalyst@"+self.registration.scope+"#' +
    cache +
    '",ASSETS=' +
    JSON.stringify(assets) +
    ';\n' +
    read('scripts/worker.js'),
)
console.log(
  program,
  '· ' +
    packages.size +
    ' 份依赖许可 · 单文件 ' +
    Math.round(Buffer.byteLength(standalone) / 1024) +
    ' KiB · 离线缓存 ' +
    cache,
)
