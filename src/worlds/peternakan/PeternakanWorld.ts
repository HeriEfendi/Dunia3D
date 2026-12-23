import * as THREE from 'three'
import { createBarn } from './buildings/Barn'
import { createSilo } from './buildings/Silo'
import { createFarmhouse } from './buildings/Farmhouse'
import { createChickenCoop } from './buildings/ChickenCoop'
import { createWindmill } from './buildings/Windmill'
import { createCow } from './animals/Cow'
import { createSheep } from './animals/Sheep'
import { createChicken } from './animals/Chicken'
import { createDuck } from './animals/Duck'
import { createGoose } from './animals/Goose'
import { createHorse } from './animals/Horse'
import { createGuardDog, createGuardDogPlaceholder } from './animals/GuardDog'
import { createBarnCat } from './animals/BarnCat'
import { createFarmer } from './characters/Farmer'
import { createFemaleVillager } from './characters/female-villager'
import { createTree } from './plants/Tree'
import { addPeternakanEnvironment } from './environment'
import { registerAnimal } from '../../engine/systems/AnimalSystem'

/** Master peternakan scene, decomposed from the procedural source HTML into reusable asset builders. */
export function buildPeternakanWorld(scene: THREE.Scene, player: THREE.Group): void {
  scene.background = new THREE.Color('#8ec9f0')
  scene.fog = new THREE.Fog('#8ec9f0', 60, 170)
  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x6b5a3c, 1.15))
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(35, 58, 30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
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
  for (let i = 0; i < 4; i++) {
    const cow = createCow(i); cow.position.set([7, 13, 18, 10][i]!, 0, [-2, 4, -5, 7][i]!)
    cow.userData.species = 'cow'
    registerAnimal(cow, [5, 21, -8, 8], 0.8, false, i + 1); scene.add(cow); animals.push(cow)
  }
  for (let i = 0; i < 6; i++) {
    const sheep = createSheep(); sheep.position.set([8, 15, 19, 6, 12, 20][i]!, 0, [1, -3, 3, -6, 8, -8][i]!)
    sheep.userData.species = 'sheep'; registerAnimal(sheep, [5, 21, -8, 8], 1, false, i + 12); scene.add(sheep); animals.push(sheep)
  }
  for (let i = 0; i < 7; i++) {
    const chicken = createChicken(i); chicken.position.set(-11 + (i * 37 % 80) / 10, 0, 5 + Math.floor(i / 4) * 1.4)
    chicken.userData.species = 'chicken'
    registerAnimal(chicken, [-12, -2, 4, 13], 1.5, true, i + 30); scene.add(chicken); animals.push(chicken)
  }
  for (let i = 0; i < 3; i++) {
    const duck = createDuck(i)
    duck.position.set(11 + (i - 1) * 1.2, 0.05, -20 + (i % 2) * 1.1)
    duck.userData.species = 'duck'
    registerAnimal(duck, [8, 18, -25, -15], 0.65, false, i + 50)
    scene.add(duck)
    animals.push(duck)
  }
  for (let i = 0; i < 2; i++) {
    const goose = createGoose(i)
    goose.position.set(16 + i * 1.3, 0.05, -19 + i * 1.2)
    goose.userData.species = 'goose'
    registerAnimal(goose, [9, 20, -25, -15], 0.55, false, i + 60)
    scene.add(goose)
    animals.push(goose)
  }
  const horseSeed = Math.floor(Math.random() * 1_000_000)
  void createHorse(horseSeed).then((horse) => {
    if (scene.userData.disposed) {
      (horse.userData.dispose as (() => void) | undefined)?.()
      return
    }
    horse.position.set(27, 0, 0)
    horse.userData.species = 'horse'
    registerAnimal(horse, [25, 33, -6, 6], 0.72, false, horseSeed)
    scene.add(horse)
    animals.push(horse)
  }).catch((error: unknown) => console.error('Could not build procedural horse.', error))
  const dogPlaceholder = createGuardDogPlaceholder()
  dogPlaceholder.position.set(-5, 0, 6)
  dogPlaceholder.userData.species = 'dog'
  registerAnimal(dogPlaceholder, [-9, 0, 2, 10], 1.15, false, 71)
  scene.add(dogPlaceholder)
  animals.push(dogPlaceholder)
  void createGuardDog(71).then((dog) => {
    if (scene.userData.disposed) {
      (dog.userData.dispose as (() => void) | undefined)?.()
      return
    }
    dog.position.copy(dogPlaceholder.position)
    dog.userData.species = 'dog'
    registerAnimal(dog, [-9, 0, 2, 10], 1.15, false, 71)
    const placeholderIndex = animals.indexOf(dogPlaceholder)
    if (placeholderIndex >= 0) animals[placeholderIndex] = dog
    scene.remove(dogPlaceholder)
    scene.add(dog)
    dogPlaceholder.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach((material) => material.dispose())
      }
    })
  }).catch((error: unknown) => console.error('Could not build procedural Shepherd dog.', error))
  const cat = createBarnCat()
  cat.position.set(-15, 0, -2)
  cat.userData.species = 'cat'
  registerAnimal(cat, [-19, -10, -7, 2], 0.55, false, 72)
  scene.add(cat); animals.push(cat)
  scene.userData.animals = animals
  const villager = createFemaleVillager()
  villager.position.set(-7, 0, 13)
  villager.rotation.y = Math.PI
  scene.add(villager)
  scene.userData.npcs = [villager]
  scene.userData.characterFactories = {
    farmer: () => createFarmer(),
    villager: () => createFemaleVillager(),
  }
  if (player.children[0]) player.children[0].name = 'farmer'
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
  player.add(createFarmer())
}
