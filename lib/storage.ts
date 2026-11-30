import 'server-only';

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { sightingsSchema, type Sighting } from './schemas';

const dataFilePath = path.resolve(process.cwd(), process.env.DATA_FILE_PATH ?? 'data.json');
const temporaryFilePath = dataFilePath + '.tmp';
let writeQueue: Promise<unknown> = Promise.resolve();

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
    await writeSightings([...sightings, validated]);
  });
  writeQueue = operation.catch(() => undefined);
  return operation;
}

export async function updateSighting(
  id: Sighting['id'],
  updates: Pick<Sighting, 'count' | 'notes' | 'photoUrl' | 'tags'>,
) {
  const operation = writeQueue.then(async () => {
    const sightings = await getData();
    const index = sightings.findIndex((sighting) => String(sighting.id) === String(id));
    if (index < 0) return false;
    const updated = sightingsSchema.element.parse({ ...sightings[index], ...updates });
    sightings[index] = updated;
    await writeSightings(sightings);
    return true;
  });
  writeQueue = operation.catch(() => undefined);
  return operation;
}

export async function deleteSighting(id: Sighting['id']) {
  const operation = writeQueue.then(async () => {
    const sightings = await getData();
    const remaining = sightings.filter((sighting) => String(sighting.id) !== String(id));
    if (remaining.length !== sightings.length) await writeSightings(remaining);
  });
  writeQueue = operation.catch(() => undefined);
  return operation;
}

async function writeSightings(sightings: Sighting[]) {
  await fs.writeFile(temporaryFilePath, JSON.stringify(sightings, null, 2) + '\n', 'utf8');
  await fs.rename(temporaryFilePath, dataFilePath);
}
