'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { birdFormSchema, sightingSchema } from '../lib/schemas';
import { localDateTimeToUtc, getConfiguredTimezone } from '../lib/time';
import { deleteSighting, saveSighting, updateSighting } from '../lib/storage';
import { findEBirdTaxon, EBirdServiceError } from './ebird';
import { getWeatherForTimestamp, WeatherServiceError } from './weather';

export type FormState = {
  status: 'idle' | 'success' | 'error';
  message: string;
  errors?: Partial<Record<keyof typeof birdFormSchema.shape, string[]>>;
};

export async function createBirdEntry(
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const result = birdFormSchema.safeParse({
    commonName: formData.get('commonName'),
    count: formData.get('count'),
    timestamp: formData.get('timestamp'),
    notes: formData.get('notes') || undefined,
    photoUrl: formData.get('photoUrl') || undefined,
    tags: formData.getAll('tags'),
  });

  if (!result.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      errors: result.error.flatten().fieldErrors,
    };
  }

  try {
    const taxon = await findEBirdTaxon(result.data.commonName);

    if (!taxon || !taxon.familySciName) {
      return {
        status: 'error',
        message: 'That bird could not be verified by eBird.',
        errors: { commonName: ['Choose a bird recognized by eBird.'] },
      };
    }

    const timezone = getConfiguredTimezone();
    const weather = await getWeatherForTimestamp(result.data.timestamp);
    await saveSighting({
      id: crypto.randomUUID(),
      commonName: taxon.comName,
      scientificName: taxon.sciName,
      family: taxon.familySciName,
      count: result.data.count,
      timestamp: result.data.timestamp,
      observedAt: localDateTimeToUtc(result.data.timestamp, timezone),
      timezone,
      weather,
      notes: result.data.notes,
      photoUrl: result.data.photoUrl,
      tags: result.data.tags,
    });
    revalidatePath('/');
    revalidatePath('/dashboard');

    return { status: 'success', message: 'Bird entry saved.' };
  } catch (error) {
    console.error('Unable to save bird entry:', error);
    if (error instanceof EBirdServiceError) {
      return { status: 'error', message: 'Bird lookup is temporarily unavailable. Please try again.' };
    }
    if (error instanceof WeatherServiceError) {
      return { status: 'error', message: 'Weather data is temporarily unavailable. Please try again.' };
    }
    return { status: 'error', message: 'The entry could not be saved. Please try again.' };
  }
}

export async function updateBirdEntry(formData: FormData) {
  const result = z.object({
    id: sightingSchema.shape.id,
    count: z.coerce.number().int().positive(),
    notes: z.string().trim().optional(),
    photoUrl: sightingSchema.shape.photoUrl,
    tags: z.array(z.string().trim().min(1)).max(10),
  }).safeParse({
    id: formData.get('id'),
    count: formData.get('count'),
    notes: formData.get('notes') || undefined,
    photoUrl: formData.get('photoUrl') || undefined,
    tags: formData.getAll('tags'),
  });

  if (!result.success) return { success: false };
  const updated = await updateSighting(result.data.id, {
    count: result.data.count,
    notes: result.data.notes,
    photoUrl: result.data.photoUrl,
    tags: result.data.tags,
  });
  revalidatePath('/');
  revalidatePath('/dashboard');
  return { success: updated };
}

export async function deleteBirdEntry(formData: FormData) {
  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;
  await deleteSighting(id);
  revalidatePath('/');
  revalidatePath('/dashboard');
}
