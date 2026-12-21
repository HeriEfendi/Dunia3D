import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

/** Load the supplied static Meshy farmhand and normalize its origin to the feet. */
export async function loadFarmhand(url = '/models/farmhand.glb'): Promise<THREE.Group> {
  const gltf = await new GLTFLoader().loadAsync(url)
  const model = gltf.scene
  model.name = 'FarmhandMeshy'
  const material = new THREE.MeshStandardMaterial({ color: 0xbda17c, roughness: 0.88 })
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.material = material
    object.castShadow = true
    object.receiveShadow = true
    if (!object.geometry.getAttribute('normal')) object.geometry.computeVertexNormals()
  })

  const bounds = new THREE.Box3().setFromObject(model)
  const center = bounds.getCenter(new THREE.Vector3())
  model.position.x -= center.x
  model.position.y -= bounds.min.y
  model.position.z -= center.z
  const group = new THREE.Group()
  group.name = 'Farmhand'
  group.userData.assetId = 'character.farmhand.meshy.v1'
  group.userData.source = 'Meshy GLB'
  group.add(model)
  return group
}
