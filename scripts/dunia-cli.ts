import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  parseWorldProjectJson,
  type WorldEntity,
  type WorldProject,
} from '../src/domain/project.ts'

function readProject(filePath: string): WorldProject {
  const abs = resolve(process.cwd(), filePath)
  const raw = readFileSync(abs, 'utf8')
  const { project, errors } = parseWorldProjectJson(raw)
  if (!project) {
    console.error(`INVALID: ${filePath}`)
    for (const err of errors) console.error(`  - ${err}`)
    process.exit(1)
  }
  return project
}

function summarize(project: WorldProject): void {
  const counts = new Map<string, number>()
  for (const e of project.entities) {
    counts.set(e.type, (counts.get(e.type) ?? 0) + 1)
  }
  console.log(`Project   : ${project.name} (${project.id})`)
  console.log(`Schema    : ${project.format} v${project.version}`)
  console.log(`Locations : ${project.locations.length} (aktif: ${project.activeLocationId})`)
  console.log(`Chunks    : ${project.chunks.length}`)
  console.log(`Entities  : ${project.entities.length}`)
  for (const [kind, total] of [...counts.entries()].sort()) {
    console.log(`  - ${kind}: ${total}`)
  }
  const customCount = project.characters?.custom?.length ?? 0
  const overrideCount = Object.keys(project.characters?.overrides ?? {}).length
  console.log(`Characters: ${customCount} kustom, ${overrideCount} override`)
}

function diffProjects(before: WorldProject, after: WorldProject): void {
  const beforeMap = new Map<string, WorldEntity>(before.entities.map((e) => [e.id, e]))
  const afterMap = new Map<string, WorldEntity>(after.entities.map((e) => [e.id, e]))

  const added: WorldEntity[] = []
  const removed: WorldEntity[] = []
  const moved: Array<{ id: string; from: [number, number, number]; to: [number, number, number] }> = []

  for (const [id, ent] of afterMap) {
    const prev = beforeMap.get(id)
    if (!prev) {
      added.push(ent)
    } else if (
      prev.position[0] !== ent.position[0] ||
      prev.position[1] !== ent.position[1] ||
      prev.position[2] !== ent.position[2] ||
      (prev.rotationY ?? 0) !== (ent.rotationY ?? 0)
    ) {
      moved.push({ id, from: prev.position, to: ent.position })
    }
  }
  for (const [id, ent] of beforeMap) {
    if (!afterMap.has(id)) removed.push(ent)
  }

  console.log(`Diff: ${before.id} -> ${after.id}`)
  console.log(`  + Ditambah : ${added.length}`)
  console.log(`  - Dihapus  : ${removed.length}`)
  console.log(`  ~ Diubah   : ${moved.length}`)
  for (const e of added.slice(0, 12)) console.log(`    + ${e.id} (${e.asset}) @ [${e.position.join(', ')}]`)
  for (const e of removed.slice(0, 12)) console.log(`    - ${e.id} (${e.asset})`)
  for (const m of moved.slice(0, 12)) console.log(`    ~ ${m.id} [${m.from.join(', ')}] -> [${m.to.join(', ')}]`)
}

function printHelp(): void {
  console.log('Dunia3D CLI (Tahap 4)')
  console.log('Pemakaian:')
  console.log('  npm run cli -- validate <file.dunia3d.json>')
  console.log('  npm run cli -- inspect <file.dunia3d.json>')
  console.log('  npm run cli -- diff <lama.json> <baru.json>')
}

const [, , command, arg1, arg2] = process.argv

if (command === 'validate' && arg1) {
  const project = readProject(arg1)
  console.log(`VALID: ${project.id} (${project.entities.length} entitas, ${project.chunks.length} chunk, v${project.version})`)
} else if (command === 'inspect' && arg1) {
  summarize(readProject(arg1))
} else if (command === 'diff' && arg1 && arg2) {
  diffProjects(readProject(arg1), readProject(arg2))
} else {
  printHelp()
  process.exit(command ? 1 : 0)
}
