import * as THREE from 'three'

export interface SkinnedHumanoidPart {
  name: 'head' | 'torso' | 'left-arm' | 'right-arm' | 'left-leg' | 'right-leg'
  mesh: THREE.SkinnedMesh
}

/** Split indexed skinned geometry into named body-region meshes while preserving its shared rig. */
export function segmentSkinnedMesh(source: THREE.SkinnedMesh, prefix = 'Humanoid'): SkinnedHumanoidPart[] {
  const geometry = source.geometry
  const index = geometry.getIndex()
  const joints = geometry.getAttribute('skinIndex') as THREE.BufferAttribute | undefined
  const weights = geometry.getAttribute('skinWeight') as THREE.BufferAttribute | undefined
  if (!index || !joints || !weights) return [{ name: 'torso', mesh: source }]

  const regions: SkinnedHumanoidPart['name'][] = ['head', 'torso', 'left-arm', 'right-arm', 'left-leg', 'right-leg']
  const triangles = new Map(regions.map((region) => [region, [] as number[]]))
  const bones = source.skeleton.bones
  const vertexRegion = (vertex: number): SkinnedHumanoidPart['name'] => {
    let bestJoint = 0, bestWeight = -1
    for (let lane = 0; lane < 4; lane++) {
      const weight = weights.getComponent(vertex, lane)
      if (weight > bestWeight) { bestWeight = weight; bestJoint = joints.getComponent(vertex, lane) }
    }
    const boneName = bones[bestJoint]?.name.toLowerCase() ?? ''
    if (/head|neck/.test(boneName)) return 'head'
    if (/arm|hand|shoulder|forearm/.test(boneName)) return boneName.startsWith('left') ? 'left-arm' : 'right-arm'
    if (/upleg|leg|foot|toe/.test(boneName)) return boneName.startsWith('left') ? 'left-leg' : 'right-leg'
    return 'torso'
  }

  for (let i = 0; i < index.count; i += 3) {
    const vertices = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    const scores = new Map<SkinnedHumanoidPart['name'], number>()
    for (const vertex of vertices) {
      const region = vertexRegion(vertex)
      scores.set(region, (scores.get(region) ?? 0) + 1)
    }
    let target: SkinnedHumanoidPart['name'] = 'torso', score = -1
    for (const [region, count] of scores) if (count > score) { target = region; score = count }
    triangles.get(target)!.push(...vertices)
  }

  return regions.flatMap((name) => {
    const partIndex = triangles.get(name)!
    if (!partIndex.length) return []
    const partGeometry = geometry.clone()
    partGeometry.setIndex(new THREE.Uint32BufferAttribute(partIndex, 1))
    const part = new THREE.SkinnedMesh(partGeometry, source.material)
    part.name = `${prefix}_${name.replace('-', '_')}`
    part.bind(source.skeleton, source.bindMatrix)
    part.bindMode = source.bindMode
    part.castShadow = source.castShadow
    part.receiveShadow = source.receiveShadow
    part.frustumCulled = source.frustumCulled
    part.matrix.copy(source.matrix)
    part.matrixAutoUpdate = source.matrixAutoUpdate
    part.position.copy(source.position)
    part.quaternion.copy(source.quaternion)
    part.scale.copy(source.scale)
    part.updateMatrix()
    return [{ name, mesh: part }]
  })
}
