import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const TARGET_DIR = join(ROOT, 'public', 'ara3d-assets')
const SENTINELS = ['base.pack', 'catalog.json', 'targets.pack', 'textures', join('web', 'index.json')]

const args = new Set(process.argv.slice(2))
const force = args.has('--force')
const soft = args.has('--soft')

function isReady() {
  return SENTINELS.every((file) => existsSync(join(TARGET_DIR, file)))
}

function detectDataVersion() {
  const embedPath = join(ROOT, 'node_modules', 'ara3d', 'dist', 'embed.js')
  if (existsSync(embedPath)) {
    const content = readFileSync(embedPath, 'utf8')
    const match = content.match(/ara3d-data@\$\{\{\s*version:\s*"([^"]+)"/)
    if (match?.[1]) return match[1]
  }
  return '1.4.0'
}

async function main() {
  if (!force && isReady()) {
    console.log('[ara3d-assets] Already present locally at public/ara3d-assets/ (offline ready).')
    return
  }

  const version = detectDataVersion()
  const tarballUrl = `https://registry.npmjs.org/ara3d-data/-/ara3d-data-${version}.tgz`
  const tempFile = join(tmpdir(), `ara3d-data-${version}-${Date.now()}.tgz`)

  console.log(`[ara3d-assets] Downloading ara3d-data@${version}...`)

  try {
    const response = await fetch(tarballUrl)
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText} from ${tarballUrl}`)
    }
    const buffer = Buffer.from(await response.arrayBuffer())
    writeFileSync(tempFile, buffer)

    if (force && existsSync(TARGET_DIR)) {
      rmSync(TARGET_DIR, { recursive: true, force: true })
    }
    mkdirSync(TARGET_DIR, { recursive: true })

    execFileSync('tar', ['-xzf', tempFile, '-C', TARGET_DIR, '--strip-components=2', 'package/assets'])
    console.log(`[ara3d-assets] Extracted to public/ara3d-assets/.`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (soft) {
      console.warn(`[ara3d-assets] Warning: could not download assets (${message}). App will fall back to local humanoid profiles until assets are available.`)
      return
    }
    console.error(`[ara3d-assets] Failed: ${message}`)
    process.exit(1)
  } finally {
    if (existsSync(tempFile)) rmSync(tempFile, { force: true })
  }
}

void main()
