import * as THREE from 'three'
import type { WorldEntity, WorldProject } from '../../domain/project'
import { createBarn } from './buildings/Barn'
import { createSilo } from './buildings/Silo'
import { createFarmhouse } from './buildings/Farmhouse'
import { createChickenCoop } from './buildings/ChickenCoop'
import { createWindmill } from './buildings/Windmill'
import {
  createCartoonBuffalo,
  createCartoonCat,
  createCartoonChick,
  createCartoonChicken,
  createCartoonCow,
  createCartoonDog,
  createCartoonDuck,
  createCartoonGoat,
  createCartoonGoose,
  createCartoonHorse,
  createCartoonRabbit,
  createCartoonRooster,
  createCartoonSheep,
} from '../../assets/animals'
import { createFarmer } from './characters/Farmer'
import { createFemaleVillager } from './characters/female-villager'
import { createTree } from './plants/Tree'
import { addPeternakanEnvironment } from './environment'
import { registerAnimal } from '../../engine/systems/AnimalSystem'
import { PETERNAKAN_ENTITIES, PETERNAKAN_STATIC_OBSTACLES } from './manifest'

const syncAssetBuilders: Record<string, (entity: WorldEntity) => THREE.Object3D> = {
  'building.barn': () => createBarn(),
  'building.silo': () => createSilo(),
  'building.farmhouse': () => createFarmhouse(),
  'building.chicken-coop': () => createChickenCoop(),
  'building.windmill': () => createWindmill(),
  'plant.tree.farm': (e) => createTree(e.scale ?? 1, e.variant ?? 0),
  'animal.cartoon.cow': (e) => createCartoonCow(e.seed ?? 1),
  'animal.cartoon.buffalo': (e) => createCartoonBuffalo(e.seed ?? 1),
  'animal.cartoon.sheep': (e) => createCartoonSheep(e.seed ?? 1),
  'animal.cartoon.chicken': (e) => createCartoonChicken(e.seed ?? 1),
  'animal.cartoon.rooster': (e) => createCartoonRooster(e.seed ?? 1),
  'animal.cartoon.chick': (e) => createCartoonChick(e.seed ?? 1),
  'animal.cartoon.duck': (e) => createCartoonDuck(e.seed ?? 0),
  'animal.cartoon.goose': (e) => createCartoonGoose(e.seed ?? 0),
  'animal.cartoon.horse': (e) => createCartoonHorse(e.seed ?? 42),
  'animal.cartoon.dog': (e) => createCartoonDog(e.seed ?? 71),
  'animal.cartoon.cat': (e) => createCartoonCat(e.seed ?? 72),
  'animal.cartoon.goat': (e) => createCartoonGoat(e.seed ?? 80),
  'animal.cartoon.rabbit': (e) => createCartoonRabbit(e.seed ?? 0),
}

function applyTransform(object: THREE.Object3D, entity: WorldEntity): void {
  object.position.set(...entity.position)
  if (entity.rotationY !== undefined) object.rotation.y = entity.rotationY
  object.userData.entityId = entity.id
  object.userData.assetId = entity.asset
  if (entity.chunkId) object.userData.chunkId = entity.chunkId
}

/**
 * Builds the Peternakan scene strictly from serializable WorldEntity records.
 * Derived obstacles stay in sync with actual entity coordinates.
 */
export function buildPeternakanWorld(scene: THREE.Scene, player: THREE.Group, project?: WorldProject): void {
  scene.background = new THREE.Color('#7ec8f8')
  scene.fog = new THREE.Fog('#9fd7fa', 65, 185)
  scene.add(new THREE.HemisphereLight(0xdff2ff, 0x7cb369, 1.3))
  const sun = new THREE.DirectionalLight(0xfff8e7, 2.35)
  sun.position.set(35, 58, 30)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 200 })
  scene.add(sun)
  const hemisphere = scene.children.find((item) => item instanceof THREE.HemisphereLight) as THREE.HemisphereLight
  const lamp = new THREE.PointLight(0xffb35c, 0, 28)
  lamp.position.set(-5, 4, -9)
  scene.add(lamp)
  addPeternakanEnvironment(scene)

  const entities = project?.entities.length ? project.entities : PETERNAKAN_ENTITIES
  const entityIndex = new Map<string, THREE.Object3D>()
  const animals: THREE.Group[] = []
  const npcs: THREE.Group[] = []
  const boxes = [...PETERNAKAN_STATIC_OBSTACLES.boxes]
  const circles = [...PETERNAKAN_STATIC_OBSTACLES.circles]

  const npcEntities = entities.filter((e) => e.type === 'npc')
  const assetTotal = npcEntities.length + 1
  const reportAssetProgress = scene.userData.reportAssetProgress as
    | ((progress: { loaded: number; total: number; label: string; failed?: number }) => void)
    | undefined
  let assetsLoaded = 0
  let assetsFailed = 0
  const assetCompleted = (label: string, failed = false) => {
    assetsLoaded++
    if (failed) assetsFailed++
    reportAssetProgress?.({ loaded: assetsLoaded, total: assetTotal, label, failed: assetsFailed })
  }
  reportAssetProgress?.({ loaded: 0, total: assetTotal, label: 'Menyiapkan karakter' })
  const humanProgress = (label: string) => reportAssetProgress?.({ loaded: assetsLoaded, total: assetTotal, label })

  for (const entity of entities) {
    if (entity.type === 'npc') continue
    const builder = syncAssetBuilders[entity.asset]
    if (!builder) continue
    const object = builder(entity)
    applyTransform(object, entity)

    if (entity.asset === 'building.windmill' && object.userData.animation?.blades) {
      scene.userData.windmillBlades = object.userData.animation.blades
    }
    if (entity.data?.collider?.kind === 'circle') {
      circles.push([entity.position[0], entity.position[2], entity.data.collider.radius])
    } else if (entity.data?.collider?.kind === 'box') {
      const { halfW, halfD } = entity.data.collider
      boxes.push([
        entity.position[0] - halfW,
        entity.position[2] - halfD,
        entity.position[0] + halfW,
        entity.position[2] + halfD,
      ])
    }

    if (entity.type === 'animal' && object instanceof THREE.Group) {
      if (entity.data?.waterArea) object.userData.waterArea = entity.data.waterArea
      if (entity.data?.baseY !== undefined) object.userData.baseY = entity.data.baseY
      const region = entity.data?.region ?? [-30, 30, -30, 30]
      registerAnimal(object, region, entity.data?.speed ?? 0.9, entity.data?.hop ?? false, entity.seed ?? 1)
      animals.push(object)
    }

    scene.add(object)
    entityIndex.set(entity.id, object)
  }

  for (const npcEntity of npcEntities) {
    void createFemaleVillager((label) => humanProgress(`Warga: ${label}`)).then((villager) => {
      if (scene.userData.disposed) {
        (villager.userData.dispose as (() => void) | undefined)?.()
        return
      }
      applyTransform(villager, npcEntity)
      scene.add(villager)
      npcs.push(villager)
      entityIndex.set(npcEntity.id, villager)
      assetCompleted('Memuat warga perempuan')
    }).catch((error: unknown) => {
      console.error(`Could not build NPC '${npcEntity.id}'.`, error)
      assetCompleted('Gagal memuat warga perempuan', true)
    })
  }

  scene.userData.characterFactories = {
    farmer: () => createFarmer(),
    villager: () => createFemaleVillager(),
  }
  void createFarmer((label) => humanProgress(`Petani: ${label}`)).then((farmer) => {
    if (scene.userData.disposed) {
      (farmer.userData.dispose as (() => void) | undefined)?.()
      return
    }
    farmer.name = 'farmer'
    farmer.userData.entityId = 'player.farmer'
    player.add(farmer)
    assetCompleted('Memuat petani')
  }).catch((error: unknown) => {
    console.error('Could not build farmer.', error)
    assetCompleted('Gagal memuat petani', true)
  })

  scene.userData.animals = animals
  scene.userData.npcs = npcs
  scene.userData.entities = entityIndex
  scene.userData.obstacles = { boxes, circles }
  scene.userData.dayNight = { sun, hemisphere, lamp }

  const cloudMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
  const clouds: THREE.Group[] = []
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group()
    for (let j = 0; j < 5; j++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(3 + ((i * 13 + j * 7) % 25) / 10, 10, 8),
        cloudMaterial,
      )
      puff.position.set(j * 3.2 - 6, ((i * j) % 15) / 10, (i + j * 3) % 3)
      puff.scale.y = 0.6
      cloud.add(puff)
    }
    cloud.position.set(-90 + i * 23, 32 + ((i * 7) % 12), -70 + ((i * 19) % 140))
    scene.add(cloud)
    clouds.push(cloud)
  }
  scene.userData.clouds = clouds
  scene.userData.cloudMaterial = cloudMaterial
}
