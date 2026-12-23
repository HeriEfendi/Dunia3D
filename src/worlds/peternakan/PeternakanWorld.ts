import * as THREE from 'three'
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

/** Master peternakan scene, decomposed from the procedural source HTML into reusable asset builders. */
export function buildPeternakanWorld(scene: THREE.Scene, player: THREE.Group): void {
  scene.background = new THREE.Color('#7ec8f8')
  scene.fog = new THREE.Fog('#9fd7fa', 65, 185)
  scene.add(new THREE.HemisphereLight(0xdff2ff, 0x7cb369, 1.3))
  const sun = new THREE.DirectionalLight(0xfff8e7, 2.35)
  sun.position.set(35, 58, 30); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 200 }); scene.add(sun)
  const hemisphere = scene.children.find((item) => item instanceof THREE.HemisphereLight) as THREE.HemisphereLight
  const lamp = new THREE.PointLight(0xffb35c, 0, 28); lamp.position.set(-5, 4, -9); scene.add(lamp)
  addPeternakanEnvironment(scene)

  const place = (object: THREE.Object3D, x: number, z: number, rotation = 0) => { object.position.set(x, 0, z); object.rotation.y = rotation; scene.add(object) }
  place(createBarn(), -12, -9, Math.PI / 2)
  place(createSilo(), -19, -13)
  place(createFarmhouse(), -22, 6, Math.PI / 2)
  place(createChickenCoop(), -13, 10, Math.PI / 2)
  const windmill = createWindmill(); place(windmill, -3, -22)
  scene.userData.windmillBlades = windmill.userData.animation.blades
  for (let i = 0; i < 46; i++) { const angle = i * 2.399, radius = 40 + (i % 7) * 8; place(createTree(0.9 + (i % 4) * 0.13, i), Math.cos(angle) * radius, Math.sin(angle) * radius) }
  for (const [idx, [x, z]] of ([[-28, -4], [-16, 16], [27, 17], [29, -15], [5, -18], [-30, -19], [-30, 18]] as const).entries()) place(createTree(1.2, idx + 1), x, z)
  const animals: THREE.Group[] = []
  const assetTotal = 2
  const reportAssetProgress = scene.userData.reportAssetProgress as ((progress: { loaded: number; total: number; label: string; failed?: number }) => void) | undefined
  let assetsLoaded = 0
  let assetsFailed = 0
  const assetCompleted = (label: string, failed = false) => {
    assetsLoaded++
    if (failed) assetsFailed++
    reportAssetProgress?.({ loaded: assetsLoaded, total: assetTotal, label, failed: assetsFailed })
  }
  reportAssetProgress?.({ loaded: 0, total: assetTotal, label: 'Menyiapkan karakter' })
  const humanProgress = (label: string) => reportAssetProgress?.({ loaded: assetsLoaded, total: assetTotal, label })
  const cowStarts: [number, number, number][] = [[7, 0, -2], [13, 0, 4], [18, 0, -5], [10, 0, 7]]
  for (let i = 0; i < 4; i++) {
    const cow = createCartoonCow(i + 1)
    cow.position.set(...cowStarts[i]!)
    registerAnimal(cow, [5, 21, -8, 8], 0.85, false, i + 1)
    scene.add(cow)
    animals.push(cow)
  }
  const buffaloStarts: [number, number, number][] = [[16, 0, -1], [11, 0, -6]]
  for (let i = 0; i < buffaloStarts.length; i++) {
    const buffalo = createCartoonBuffalo(i + 1)
    buffalo.position.set(...buffaloStarts[i]!)
    registerAnimal(buffalo, [5, 21, -8, 8], 0.65, false, i + 100)
    scene.add(buffalo)
    animals.push(buffalo)
  }
  const sheepStarts: [number, number, number][] = [[8, 0, 1], [15, 0, -3], [19, 0, 3], [6, 0, -6], [12, 0, 8], [20, 0, -8]]
  for (let i = 0; i < 6; i++) {
    const sheep = createCartoonSheep(i + 12)
    sheep.position.set(...sheepStarts[i]!)
    registerAnimal(sheep, [5, 21, -8, 8], 1.0, true, i + 12)
    scene.add(sheep)
    animals.push(sheep)
  }
  for (let i = 0; i < 7; i++) {
    const chicken = createCartoonChicken(i + 30)
    chicken.position.set(-11 + (i * 37 % 80) / 10, 0, 5 + Math.floor(i / 4) * 1.4)
    registerAnimal(chicken, [-12, -2, 4, 13], 1.4, true, i + 30)
    scene.add(chicken)
    animals.push(chicken)
  }
  const rooster = createCartoonRooster(1)
  rooster.position.set(-7.5, 0, 8.2)
  registerAnimal(rooster, [-12, -2, 4, 13], 1.25, true, 41)
  scene.add(rooster)
  animals.push(rooster)
  const chickStarts: [number, number, number][] = [[-9.5, 0, 6.2], [-8.8, 0, 6.8], [-8.2, 0, 6.0], [-6.8, 0, 7.6]]
  for (let i = 0; i < chickStarts.length; i++) {
    const chick = createCartoonChick(i + 1)
    chick.position.set(...chickStarts[i]!)
    registerAnimal(chick, [-12, -2, 4, 13], 1.5, true, i + 45)
    scene.add(chick)
    animals.push(chick)
  }
  const pondArea = { x: 13, z: -20, radius: 4.5 }
  for (let i = 0; i < 3; i++) {
    const duck = createCartoonDuck(i)
    duck.position.set(11.4 + (i - 1) * 1.1, -0.06, -20.5 + (i % 2) * 1.1)
    duck.userData.waterArea = pondArea
    duck.userData.baseY = -0.06
    registerAnimal(duck, [8.5, 17.5, -24.5, -15.5], 0.65, false, i + 50)
    scene.add(duck)
    animals.push(duck)
  }
  for (let i = 0; i < 2; i++) {
    const goose = createCartoonGoose(i)
    goose.position.set(14.5 + i * 1.1, -0.06, -18.8 + i * 1.0)
    goose.userData.waterArea = pondArea
    goose.userData.baseY = -0.06
    registerAnimal(goose, [8.5, 17.5, -24.5, -15.5], 0.55, false, i + 60)
    scene.add(goose)
    animals.push(goose)
  }
  const horseSeed = Math.floor(Math.random() * 1_000_000)
  const horse = createCartoonHorse(horseSeed)
  horse.position.set(0, 0, -5)
  registerAnimal(horse, [-4, 1.8, -8, -2], 0.9, false, horseSeed)
  scene.add(horse)
  animals.push(horse)
  const dog = createCartoonDog(71)
  dog.position.set(-5, 0, 6)
  registerAnimal(dog, [-9, 0, 2, 10], 1.25, true, 71)
  scene.add(dog)
  animals.push(dog)
  const cat = createCartoonCat(72)
  cat.position.set(-15, 0, -2)
  registerAnimal(cat, [-19, -10, -7, 2], 0.72, false, 72)
  scene.add(cat)
  animals.push(cat)
  for (let i = 0; i < 3; i++) {
    const goat = createCartoonGoat(i + 80)
    goat.position.set(-33 + i * 1.8, 0, -4 + i * 4)
    registerAnimal(goat, [-39, -27, -9, 9], 0.95, true, i + 80)
    scene.add(goat)
    animals.push(goat)
  }
  const rabbitStarts: [number, number, number][] = [[-2.5, 0, 11.5], [-1.2, 0, 12.2], [5.8, 0, 12.5], [7.2, 0, 11.8]]
  for (let i = 0; i < rabbitStarts.length; i++) {
    const rabbit = createCartoonRabbit(i)
    rabbit.position.set(...rabbitStarts[i]!)
    registerAnimal(rabbit, [-5, 10, 10.6, 16], 1.35, true, i + 90)
    scene.add(rabbit)
    animals.push(rabbit)
  }
  scene.userData.animals = animals
  scene.userData.npcs = []
  void createFemaleVillager((label) => humanProgress(`Warga: ${label}`)).then((villager) => {
    if (scene.userData.disposed) {
      (villager.userData.dispose as (() => void) | undefined)?.()
      return
    }
    villager.position.set(-7, 0, 13)
    villager.rotation.y = Math.PI
    scene.add(villager)
    scene.userData.npcs = [villager]
    assetCompleted('Memuat warga perempuan')
  }).catch((error: unknown) => {
    console.error('Could not build Ara villager.', error)
    assetCompleted('Gagal memuat warga perempuan', true)
  })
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
    player.add(farmer)
    assetCompleted('Memuat petani')
  }).catch((error: unknown) => {
    console.error('Could not build Ara farmer.', error)
    assetCompleted('Gagal memuat petani', true)
  })
  scene.userData.obstacles = {
    boxes: [[-16, -14, -8, -4], [-25, 2.5, -19, 9.5], [-13.9, 8.8, -12.1, 11.2], [-7.1, -6.1, -5.9, -3.3], [18.5, -7.4, 21.5, -6.6], [3, -10.15, 23, -9.85], [3, 9.85, 23, 10.15], [22.85, -10, 23.15, 10], [2.85, -10, 3.15, 0], [2.85, 2, 3.15, 10]],
    circles: [[-19, -13, 1.9], [-3, -22, 1.5], [13, -20, 5.5], ...Array.from({ length: 53 }, (_, i) => {
      const a = i * 2.399, r = 40 + (i % 7) * 8
      return [Math.cos(a) * r, Math.sin(a) * r, 0.45 + (i % 4) * 0.07] as [number, number, number]
    }), [-28, -4, 0.65], [-16, 16, 0.65], [27, 17, 0.65], [29, -15, 0.65], [5, -18, 0.65], [-30, -19, 0.65], [-30, 18, 0.65]],
  }
  scene.userData.dayNight = { sun, hemisphere, lamp }
  const cloudMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
  const clouds: THREE.Group[] = []
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group()
    for (let j = 0; j < 5; j++) { const puff = new THREE.Mesh(new THREE.SphereGeometry(3 + (i * 13 + j * 7) % 25 / 10, 10, 8), cloudMaterial); puff.position.set(j * 3.2 - 6, (i * j % 15) / 10, (i + j * 3) % 3); puff.scale.y = 0.6; cloud.add(puff) }
    cloud.position.set(-90 + i * 23, 32 + (i * 7 % 12), -70 + (i * 19 % 140)); scene.add(cloud); clouds.push(cloud)
  }
  scene.userData.clouds = clouds; scene.userData.cloudMaterial = cloudMaterial
}
