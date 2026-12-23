import { Animal } from './animal.js';
import { buildAnimalData } from './build.js';
import catSpecies from './species/cat/index.js';
import chickenSpecies from './species/chicken/index.js';
import cowSpecies from './species/cow/index.js';
import dogSpecies from './species/dog/index.js';
import goatSpecies from './species/goat/index.js';
import horseSpecies from './species/horse/index.js';
import sheepSpecies from './species/sheep/index.js';

const speciesModules = {
  cat: catSpecies,
  chicken: chickenSpecies,
  cow: cowSpecies,
  dog: dogSpecies,
  goat: goatSpecies,
  horse: horseSpecies,
  sheep: sheepSpecies,
};

export async function createProceduralAnimal(speciesId, options = {}) {
  const species = speciesModules[speciesId];
  if (!species) throw new Error(`Unsupported procedural farm animal: ${speciesId}`);
  const data = await buildAnimalData(species, options);
  return new Animal(species, data, options);
}

export async function createHorse(options = {}) {
  return createProceduralAnimal('horse', options);
}

export async function createDog(options = {}) {
  return createProceduralAnimal('dog', options);
}
