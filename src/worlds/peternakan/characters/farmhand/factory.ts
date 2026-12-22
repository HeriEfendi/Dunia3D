import { FARMHAND_LOCOMOTION_CLIPS, loadRiggedHumanoid } from '../../../../assets/humanoid'

/** Farmhand-specific look; rig import, animation playback and mesh coloring are shared globally. */
export function createFarmhand() {
  return loadRiggedHumanoid({
    name: 'Farmhand',
    assetId: 'character.farmhand.meshy-animated.v1',
    url: '/models/farmhand-animated.glb',
    skinColor: 0xc58c69,
    hairColor: 0x3c2b22,
    shirtColor: 0x577346,
    shirtStripeColor: 0xd5c69a,
    pantsColor: 0x354f69,
    pantsSeamColor: 0x718195,
    bootsColor: 0x392b23,
    walkClipName: 'Walking',
    runClipName: 'Running',
    animationClips: FARMHAND_LOCOMOTION_CLIPS,
  })
}
