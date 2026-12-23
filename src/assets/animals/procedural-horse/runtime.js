import { Animal } from './animal.js';
import { buildAnimalData } from './build.js';
import horseSpecies from './species/horse/index.js';
import dogSpecies from './species/dog/index.js';

export async function createHorse(options = {}) {
  const data = await buildAnimalData(horseSpecies, options);
  return new Animal(horseSpecies, data, options);
}

export async function createDog(options = {}) {
  const data = await buildAnimalData(dogSpecies, options);
  return new Animal(dogSpecies, data, options);
}
