import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const version = process.argv[2]
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('Gunakan: npm run release -- 0.1.1')
  process.exit(1)
}

const run = (command, args) => execFileSync(command, args, { stdio: 'inherit' })
const capture = (command, args) => execFileSync(command, args, { encoding: 'utf8' }).trim()
const tag = `v${version}`

if (capture('git', ['branch', '--show-current']) !== 'main') {
  throw new Error('Rilis hanya boleh dijalankan dari branch main.')
}
if (capture('git', ['status', '--porcelain'])) {
  throw new Error('Working tree harus bersih. Commit perubahan terlebih dahulu.')
}
if (capture('git', ['tag', '--list', tag])) {
  throw new Error(`Tag ${tag} sudah ada.`)
}

const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))
packageJson.version = version
writeFileSync('package.json', `${JSON.stringify(packageJson, null, 2)}\n`)

const tauriConfig = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'))
tauriConfig.version = version
writeFileSync('src-tauri/tauri.conf.json', `${JSON.stringify(tauriConfig, null, 2)}\n`)

const cargoPath = 'src-tauri/Cargo.toml'
const cargo = readFileSync(cargoPath, 'utf8').replace(/^version = ".*"$/m, `version = "${version}"`)
writeFileSync(cargoPath, cargo)

run('npm', ['install', '--package-lock-only'])
run('git', ['add', 'package.json', 'package-lock.json', 'src-tauri/tauri.conf.json', 'src-tauri/Cargo.toml'])
run('git', ['commit', '-m', `release: ${tag}`])
run('git', ['tag', '-a', tag, '-m', `Dunia3D ${tag}`])
run('git', ['push', 'origin', 'main', tag])

console.log(`Rilis ${tag} didorong. GitHub Actions akan membangun target platform dan menerbitkan GitHub Release.`)
