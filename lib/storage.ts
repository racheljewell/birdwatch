import 'server-only';

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { sightingsSchema, type Sighting } from './schemas';

const dataFilePath = path.join(process.cwd(), 'data.json');
const temporaryFilePath = dataFilePath + '.tmp';
let writeQueue = Promise.resolve();

export async function getData() {
  try {
    const contents = await fs.readFile(dataFilePath, 'utf8');
    const parsed = JSON.parse(contents);
    return sightingsSchema.parse(Array.isArray(parsed) ? parsed : []);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    if (error instanceof SyntaxError) return [];
    throw error;
  }
}

export async function getReportedBirdNames() {
  const sightings = await getData();
  return [...new Set(sightings.map((sighting) => sighting.commonName))].sort();
}

export async function saveSighting(sighting: Sighting) {
  const validated = sightingsSchema.element.parse(sighting);
  const operation = writeQueue.then(async () => {
    const sightings = await getData();
    const next = [...sightings, validated];
    await fs.writeFile(temporaryFilePath, JSON.stringify(next, null, 2) + '\n', 'utf8');
    await fs.rename(temporaryFilePath, dataFilePath);
  });
  writeQueue = operation.catch(() => undefined);
  return operation;
}
