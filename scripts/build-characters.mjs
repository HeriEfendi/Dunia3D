import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const WORLDS_DIR = join(ROOT, 'src', 'worlds')
const ARA_ASSETS_DIR = join(ROOT, 'public', 'ara3d-assets')
const ARA_CLI = join(ROOT, 'node_modules', 'ara3d', 'dist', 'cli.js')
const OUT_DIR = join(ROOT, 'public', 'models', 'characters')
const DEFAULT_ANIMATIONS = 'idle,walk,run'

function findCharacterSpecs(dir, found = []) {
  if (!existsSync(dir)) return found
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) findCharacterSpecs(full, found)
    else if (entry.name === 'ara-character.json') found.push(full)
  }
  return found
}

function ensureAraAssets() {
  const ready = ['base.pack', 'catalog.json', 'targets.pack', 'textures'].every((item) =>
    existsSync(join(ARA_ASSETS_DIR, item)),
  )
  if (!ready) {
    execFileSync(process.execPath, [join(ROOT, 'scripts', 'setup-ara-assets.mjs'), '--force'], {
      stdio: 'inherit',
      cwd: ROOT,
    })
  }
}

function main() {
  const filterIds = new Set(process.argv.slice(2).filter((arg) => !arg.startsWith('-')))
  const allSpecs = findCharacterSpecs(WORLDS_DIR)
  const specs = filterIds.size
    ? allSpecs.filter((specPath) => filterIds.has(basename(dirname(specPath))))
    : allSpecs

  if (!specs.length) {
    console.error(
      filterIds.size
        ? `[build-characters] No ara-character.json found matching: ${[...filterIds].join(', ')}`
        : '[build-characters] No ara-character.json files found under src/worlds/.',
    )
    process.exit(1)
  }

  ensureAraAssets()
  mkdirSync(OUT_DIR, { recursive: true })

  for (const specPath of specs) {
    const id = basename(dirname(specPath))
    const tempOut = join(tmpdir(), `dunia3d-char-${id}-${Date.now()}`)
    mkdirSync(tempOut, { recursive: true })
    console.log(`[build-characters] Exporting '${id}' from ${specPath}...`)
    try {
      execFileSync(
        process.execPath,
        [
          ARA_CLI,
          'export',
          '--params', specPath,
          '--detail', 'low',
          '--animations', DEFAULT_ANIMATIONS,
          '--formats', 'glb',
          '--out', tempOut,
        ],
        {
          stdio: 'inherit',
          cwd: ROOT,
          env: {
            ...process.env,
            ARA3D_TELEMETRY: '0',
            ARA3D_DATA: ARA_ASSETS_DIR,
          },
        },
      )

      const glbFiles = readdirSync(tempOut).filter((f) => f.endsWith('.glb'))
      if (!glbFiles.length) {
        throw new Error(`No .glb emitted by ara3d CLI for '${id}' in ${tempOut}`)
      }
      const target = join(OUT_DIR, `${id}.glb`)
      copyFileSync(join(tempOut, glbFiles[0]), target)
      console.log(`[build-characters] Saved ${target}`)
    } finally {
      rmSync(tempOut, { recursive: true, force: true })
    }
  }
}

main()
