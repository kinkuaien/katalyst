import fs from 'node:fs'
import { build } from 'esbuild'
import path from 'node:path'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
const read = (k) => fs.readFileSync(k, 'utf8')
const { name, version } = JSON.parse(read('package.json'))
const program = name + ' v' + version
const lock = JSON.parse(read('package-lock.json'))
const release = 'releases/' + program
const zip = program + '.swiftpm.zip'
const single = program + '.html'
const log = read('CHANGELOG.md')
  .split('\n')
  .filter((s) => s.startsWith('## '))
assert.equal(lock.version, version)
assert.equal(lock.packages[''].version, version)
assert.ok(log[0].startsWith('## ' + program + ' '))
assert.equal(log.filter((l) => l.startsWith('## ' + program + ' ')).length, 1)
assert.ok(!fs.existsSync(release), '同名发行包已存在。为新版本递增版本号。')
assert.equal(JSON.parse(read('dist/manifest.webmanifest')).name, program)
assert.ok(read('dist/sw.js').includes(program))
assert.ok(read('dist/index.html').includes('<title>' + program))
assert.ok(read('artifacts/' + single).includes('<title>' + program))
assert.ok(
  read('artifacts/' + program + '.swiftpm/Package.swift').includes('displayVersion: "' + version + '"'),
)
assert.ok(read('artifacts/' + program + '.swiftpm/Web/index.html') === read('artifacts/' + single))
const unpack = (key) =>
  execFileSync('unzip', ['-p', 'artifacts/' + zip, program + '.swiftpm/' + key], { maxBuffer: 8e6 })
assert.ok(unpack('Web/index.html').equals(fs.readFileSync('artifacts/' + single)))
assert.ok(unpack('KatalystApp.swift').equals(fs.readFileSync('ipad/KatalystApp.swift')))
const root = fs.mkdtempSync('artifacts/staging-')
const maps = []
function copy(from, to) {
  fs.mkdirSync(path.dirname(root + '/' + to), { recursive: true })
  fs.copyFileSync(from, root + '/' + to)
  maps.push(to)
}
for (const ext of ['apk', 'ipa']) {
  const k = program + '.' + ext
  const inner = ext === 'apk' ? 'assets/index.html' : 'Payload/katalyst.app/index.html'
  const bytes = execFileSync('unzip', ['-p', 'artifacts/' + k, inner], { maxBuffer: 8e6 })
  assert.ok(bytes.equals(fs.readFileSync('artifacts/' + single)))
  copy('artifacts/' + k, k)
}
const sheets = fs.readdirSync('artifacts/maps/' + program).filter((k) => k.endsWith('.svg'))
assert.equal(sheets.length, 55)
for (const file of sheets) copy('artifacts/maps/' + program + '/' + file, 'maps/' + file)
for (const k of [single, zip, program + '.svg', 'THIRD_PARTY_NOTICES.txt']) copy('artifacts/' + k, k)
for (const k of [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
])
  copy('dist/' + k, 'web/' + k)
const server = await build({
  entryPoints: ['scripts/serve.mjs'],
  platform: 'node',
  format: 'esm',
  target: 'node22',
  bundle: true,
  preserveSymlinks: true,
  write: false,
  metafile: true,
  charset: 'utf8',
  legalComments: 'inline',
})
const included = new Set(
  Object.keys(server.metafile.inputs)
    .filter((file) => file.includes('node_modules/'))
    .map((file) => file.split('node_modules/').at(-1).split('/')[0]),
)
const notices = []
for (const name of [...included].sort()) {
  const base = 'node_modules/' + name + '/'
  const license = fs.readdirSync(base).find((file) => /^licen[cs]e(\..*)?$/i.test(file))
  assert.ok(license, '缺少本地启动器许可 ' + name)
  const pkg = JSON.parse(read(base + 'package.json'))
  notices.push(name + ' ' + pkg.version + ' · ' + pkg.license + '\n' + read(base + license))
}
fs.appendFileSync(root + '/THIRD_PARTY_NOTICES.txt', '\n\n启动器\n' + notices.join('\n\n'))
fs.mkdirSync(root + '/scripts', { recursive: true })
fs.writeFileSync(root + '/scripts/serve.mjs', server.outputFiles[0].text)
maps.push('scripts/serve.mjs')
copy('README.md', 'README.md')
copy('CHANGELOG.md', 'CHANGELOG.md')
// Only the two versioned illustrations referenced by the offline README.
// Other simulator evidence and local study data stay out of the packages.
const previews = ['日间', '夜间']
  .map((mode) => 'docs/验收/' + program + '/' + mode + '/' + program + '.png')
  .filter((file) => read('README.md').includes(file.replaceAll(' ', '%20')))
for (const file of previews) copy(file, file)
const launcher = program + '.command'
fs.writeFileSync(
  root + '/' + launcher,
  `#!/bin/zsh
set -eu
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")"
export KATALYST_SITE="$PWD/web"
export KATALYST_IPAD="$PWD/${zip}"
if ! command -v node >/dev/null;then echo "需要 Node.js 22.18 或以上版本。";exit 1;fi
exec node scripts/serve.mjs --lan
`,
  { mode: 0o755 },
)
maps.push(launcher)
const source = 'source/' + program + '.zip'
fs.mkdirSync(root + '/source')
execFileSync('zip', [
  '-q',
  '-X',
  '-r',
  root + '/' + source,
  'src',
  'tests',
  'scripts',
  'ipad',
  'android',
  '.gitignore',
  '.prettierignore',
  '.prettierrc.json',
  'index.html',
  'tsconfig.json',
  'package.json',
  'package-lock.json',
  'CHANGELOG.md',
  'README.md',
  ...previews,
  '-x',
  '*/xcuserdata/*',
  '*/project.xcworkspace/*',
  '*/.DS_Store',
])
maps.push(source)
const privateText =
  /\/Users\/[^/\s]+\/|chatgpt\.com\/library|libfile_[0-9a-f]+|account_id[=]personal|\/var\/folders\/|file:\/\/\/private\//
for (const k of maps.filter((k) => !k.endsWith('.zip') && !k.endsWith('.png') && !/\.(apk|ipa)$/.test(k)))
  assert.ok(!privateText.test(read(root + '/' + k)), '存在私人路径 ' + k)
const hasSecret = (s) => /启动提示词|\/\.env|\.serena|study-test\.json|\.pdf|\.docx/.test(s)
for (const k of [source, zip]) {
  execFileSync('unzip', ['-tq', root + '/' + k])
  assert.ok(!hasSecret(execFileSync('unzip', ['-Z1', root + '/' + k]).toString()))
  assert.ok(
    !privateText.test(execFileSync('unzip', ['-p', root + '/' + k], { maxBuffer: 12e6 }).toString()),
  )
}
const sums = maps.sort().map(
  (k) =>
    createHash('sha256')
      .update(fs.readFileSync(root + '/' + k))
      .digest('hex') +
    '  ' +
    k,
)
fs.writeFileSync(root + '/SHA256SUMS', sums.join('\n') + '\n')
fs.mkdirSync('releases', { recursive: true })
execFileSync('python3', ['scripts/archives.py', root, program])
fs.renameSync(root, release)
console.log(program, '校验通过，生成 ' + release)
