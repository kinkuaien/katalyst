import fs from 'node:fs'
import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
const version = JSON.parse(fs.readFileSync('package.json')).version
const program = 'katalyst v' + version
const build = version
  .split('.')
  .map(Number)
  .reduce((value, n) => value * 100 + n, 0)
const dir = 'artifacts/' + program + '.swiftpm'
fs.mkdirSync(dir + '/Web', { recursive: true })
fs.copyFileSync('artifacts/' + program + '.html', dir + '/Web/index.html')
fs.copyFileSync('ipad/KatalystApp.swift', dir + '/KatalystApp.swift')
fs.writeFileSync(
  dir + '/Package.swift',
  fs
    .readFileSync('ipad/Package.swift.in', 'utf8')
    .replace('__VERSION__', version)
    .replace('__BUILD__', String(build)),
)
const icon = dir + '/Assets.xcassets/AppIcon.appiconset'
fs.mkdirSync(icon, { recursive: true })
const info = { author: 'xcode', version: 1 }
fs.writeFileSync(dir + '/Assets.xcassets/Contents.json', JSON.stringify({ info }))
fs.writeFileSync(
  icon + '/Contents.json',
  JSON.stringify({
    info,
    images: [{ filename: 'Katalyst.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }],
  }),
)
await sharp('scripts/icon.svg')
  .resize(1024)
  .removeAlpha()
  .png()
  .toFile(icon + '/Katalyst.png')
const out = program + '.swiftpm.zip'
fs.rmSync('artifacts/' + out, { force: true })
execFileSync(
  'zip',
  [
    '-q',
    '-X',
    '-r',
    out,
    program + '.swiftpm/Assets.xcassets',
    program + '.swiftpm/Package.swift',
    program + '.swiftpm/KatalystApp.swift',
    program + '.swiftpm/Web/index.html',
  ],
  { cwd: 'artifacts' },
)
console.log('Created', out)
