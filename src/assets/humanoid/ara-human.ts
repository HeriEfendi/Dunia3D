import * as THREE from 'three'
import { createCharacter, type CharacterInput } from 'ara3d'

export const ARA_HUMAN_ANIMATIONS = ['idle', 'walk', 'run'] as const

const ARA_ASSETS_URL = new URL('ara3d-assets/', document.baseURI).href

export interface AraHumanProfile {
  name: string
  seed: number
  gender: 'male' | 'female'
  height: number
  muscle: number
  weight: number
  hair: string
  hairColor: string
  facialHair?: string
  beardColor?: string
  shirt: string
  shirtColor: string
  shirtPattern?: string
  pants: string
  pantsColor: string
  pantsPattern?: string
  pantsColor2?: string
  shoes: string
  hat?: string
  accessories?: string[]
  garmentStyles?: Record<string, { pattern: string; color: string; color2?: string }>
  carry?: string
  animations?: readonly string[]
  faceShapes?: boolean
  speechShapes?: boolean
}

/** Creates a low-detail rigged Three.js human with the selected shared Ara movement pack. */
export async function createAraHuman(
  profile: AraHumanProfile,
  onProgress?: (label: string, fraction: number) => void,
): Promise<THREE.Group> {
  const input: CharacterInput = {
    kind: 'ara-character',
    version: 1,
    params: {
      name: profile.name,
      seed: profile.seed,
      gender: profile.gender === 'male' ? 1 : 0,
      ageYears: profile.gender === 'male' ? 38 : 32,
      height: profile.height,
      muscle: profile.muscle,
      weight: profile.weight,
      proportions: 0.5,
      hair: profile.hair,
      hairColor: profile.hairColor,
      facialHair: profile.facialHair ?? 'none',
      beardColor: profile.beardColor ?? profile.hairColor,
      outfit: 'none',
      top: profile.shirt,
      bottom: profile.pants,
      shoes: profile.shoes,
      hat: profile.hat ?? 'none',
      accessories: profile.accessories ?? (profile.gender === 'male' ? ['belt'] : []),
      garmentStyles: {
        [profile.shirt]: { pattern: profile.shirtPattern ?? 'solid', color: profile.shirtColor },
        [profile.pants]: {
          pattern: profile.pantsPattern ?? 'solid',
          color: profile.pantsColor,
          ...(profile.pantsColor2 ? { color2: profile.pantsColor2 } : {}),
        },
        ...profile.garmentStyles,
      },
      rig: 'game_lite',
      faceShapes: profile.faceShapes ?? false,
      speechShapes: profile.speechShapes ?? false,
    },
  }

  const character = await createCharacter(input, {
    detail: 'low',
    animations: [...(profile.animations ?? ARA_HUMAN_ANIMATIONS)],
    carry: (profile.carry ?? 'none') as never,
    assetsUrl: ARA_ASSETS_URL,
    onProgress,
  })
  const mixer = new THREE.AnimationMixer(character.scene)
  const locomotion = character.locomotion(mixer)
  character.scene.name = profile.name
  character.scene.userData.assetId = `character.ara.${profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.v1`
  character.scene.userData.araCharacter = character
  character.scene.userData.animation = {
    animator: { hasClipDriver: true },
    update: (delta: number, moving = false, running = false) => {
      locomotion.speed = moving ? (running ? Math.max(3.8, locomotion.runSpeed) : locomotion.walkSpeed) : 0
      mixer.update(delta)
      character.update(delta)
    },
    playAction: (clipName: string, loop = false): boolean => {
      const clip = character.clip(clipName)
      if (!clip) return false
      const action = mixer.clipAction(clip)
      action.reset()
      action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1)
      action.clampWhenFinished = !loop
      action.fadeIn(0.2).play()
      return true
    },
  }
  character.scene.userData.playAction = (clipName: string, loop = false) =>
    (character.scene.userData.animation as { playAction: (name: string, loop?: boolean) => boolean }).playAction(clipName, loop)
  character.scene.userData.dispose = () => character.dispose()
  return character.scene
}
