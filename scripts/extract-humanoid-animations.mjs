import fs from 'node:fs'
import path from 'node:path'

const [input, output] = process.argv.slice(2)
if (!input || !output) throw new Error('Usage: node scripts/extract-humanoid-animations.mjs input.glb output.ts')
const bytes = fs.readFileSync(input)
if (bytes.toString('ascii', 0, 4) !== 'glTF') throw new Error('Input is not a binary glTF file.')
const jsonLength = bytes.readUInt32LE(12)
const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'))
const binaryStart = 20 + jsonLength + 8
const binary = bytes.subarray(binaryStart)
const componentTypes = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] }
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 }

function accessorValues(index) {
  const accessor = gltf.accessors[index]
  const view = gltf.bufferViews[accessor.bufferView]
  const [size, read] = componentTypes[accessor.componentType]
  const width = widths[accessor.type]
  const stride = view.byteStride ?? size * width
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
  const result = []
  for (let item = 0; item < accessor.count; item++) {
    for (let component = 0; component < width; component++) result.push(binary[read](start + item * stride + component * size))
  }
  return result
}

function numbers(values) { return values.map((value) => Number(value.toPrecision(8))).join(',') }
function literal(value) { return JSON.stringify(value) }
const clips = []
for (const animation of gltf.animations ?? []) {
  const tracks = []
  let duration = 0
  for (const channel of animation.channels) {
    const sampler = animation.samplers[channel.sampler]
    const times = accessorValues(sampler.input)
    const values = accessorValues(sampler.output)
    duration = Math.max(duration, times.at(-1) ?? 0)
    const nodeName = gltf.nodes[channel.target.node].name
    const Track = channel.target.path === 'rotation' ? 'QuaternionKeyframeTrack' : channel.target.path === 'translation' ? 'VectorKeyframeTrack' : 'NumberKeyframeTrack'
    tracks.push(`new THREE.${Track}(${literal(`${nodeName}.${channel.target.path === 'rotation' ? 'quaternion' : channel.target.path === 'translation' ? 'position' : channel.target.path}`)},new Float32Array([${numbers(times)}]),new Float32Array([${numbers(values)}]))`)
  }
  clips.push(`export const ${animation.name.toUpperCase()}_CLIP = new THREE.AnimationClip(${literal(animation.name)},${Number(duration.toFixed(6))},[${tracks.join(',')}])`)
}
const source = `/** Generated from ${path.basename(input)} by scripts/extract-humanoid-animations.mjs. */\nimport * as THREE from 'three'\n\n${clips.join('\n\n')}\n\nexport const FARMHAND_LOCOMOTION_CLIPS = [${(gltf.animations ?? []).map((animation) => `${animation.name.toUpperCase()}_CLIP`).join(',')}]\n`
fs.mkdirSync(path.dirname(output), { recursive: true })
fs.writeFileSync(output, source)
console.log(`Wrote ${gltf.animations?.length ?? 0} clips to ${output} (${source.length} bytes).`)
