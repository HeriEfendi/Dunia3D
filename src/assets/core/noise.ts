/** Deterministic pseudo-random generator (Mulberry32-like LCG) for reproducible procedural assets. */
export function seededNoise(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}
