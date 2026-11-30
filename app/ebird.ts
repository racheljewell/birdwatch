import 'server-only';
import { z } from 'zod';

export class EBirdServiceError extends Error {}

export type EBirdTaxon = {
  speciesCode: string;
  comName: string;
  sciName: string;
  familyComName?: string;
  familySciName?: string;
};

const taxonomySchema = z.array(z.object({
  speciesCode: z.string(),
  comName: z.string(),
  sciName: z.string(),
  familyComName: z.string().optional(),
  familySciName: z.string().optional(),
}));
const observationSchema = z.array(z.object({ speciesCode: z.string() }));

let taxonomyPromise: Promise<EBirdTaxon[]> | undefined;
let localSpeciesPromise: Promise<Set<string>> | undefined;

function loadTaxonomy(): Promise<EBirdTaxon[]> {
  if (!taxonomyPromise) {
    const request = fetch(
      'https://api.ebird.org/v2/ref/taxonomy/ebird?fmt=json',
      {
        headers: {
          'X-eBirdApiToken': process.env.EBIRD_API_KEY ?? '',
        },
        next: { revalidate: 86_400 },
      },
    ).then(async (response) => {
      if (!response.ok) {
        throw new EBirdServiceError('eBird taxonomy request failed.');
      }
      const parsed = taxonomySchema.safeParse(await response.json());
      if (!parsed.success) throw new EBirdServiceError('Invalid eBird taxonomy response.');
      return parsed.data;
    });
    taxonomyPromise = request.catch((error) => {
      taxonomyPromise = undefined;
      throw error;
    });
  }

  return taxonomyPromise;
}

function getLocalSearchSetting(
  name: 'WEATHER_LATITUDE' | 'WEATHER_LONGITUDE',
): number {
  const value = Number(process.env[name]);

  if (!Number.isFinite(value)) {
    throw new EBirdServiceError(name + ' must be set to a valid number.');
  }

  return value;
}

function getPositiveSearchSetting(
  name: 'EBIRD_RADIUS_KM' | 'EBIRD_LOOKBACK_DAYS',
  fallback: number,
): number {
  const value = Number(process.env[name] ?? fallback);

  if (!Number.isFinite(value) || value <= 0) {
    throw new EBirdServiceError(name + ' must be set to a positive number.');
  }

  return value;
}

function loadLocalSpecies(): Promise<Set<string>> {
  if (!localSpeciesPromise) {
    const latitude = getLocalSearchSetting('WEATHER_LATITUDE');
    const longitude = getLocalSearchSetting('WEATHER_LONGITUDE');
    const radius = getPositiveSearchSetting('EBIRD_RADIUS_KM', 50);
    const lookback = getPositiveSearchSetting('EBIRD_LOOKBACK_DAYS', 30);
    const url = new URL('https://api.ebird.org/v2/data/obs/geo/recent');

    url.searchParams.set('lat', String(latitude));
    url.searchParams.set('lng', String(longitude));
    url.searchParams.set('dist', String(Math.min(radius, 50)));
    url.searchParams.set('back', String(Math.min(lookback, 30)));
    url.searchParams.set('maxResults', '1000');

    const request = fetch(url, {
      headers: {
        'X-eBirdApiToken': process.env.EBIRD_API_KEY ?? '',
      },
      next: { revalidate: 86_400 },
    }).then(async (response) => {
      if (!response.ok) {
        throw new EBirdServiceError('eBird local observations request failed.');
      }
      const parsed = observationSchema.safeParse(await response.json());
      if (!parsed.success) throw new EBirdServiceError('Invalid eBird observations response.');
      return new Set(parsed.data.map((observation) => observation.speciesCode));
    });
    localSpeciesPromise = request.catch((error) => {
      localSpeciesPromise = undefined;
      throw error;
    });
  }

  return localSpeciesPromise;
}

export async function findEBirdTaxon(commonName: string): Promise<EBirdTaxon | null> {
  if (!process.env.EBIRD_API_KEY) {
    throw new EBirdServiceError('EBIRD_API_KEY is not configured.');
  }

  const taxonomy = await loadTaxonomy();
  const normalizedName = commonName.trim().toLocaleLowerCase();

  return (
    taxonomy.find(
      (taxon) => taxon.comName.trim().toLocaleLowerCase() === normalizedName,
    ) ?? null
  );
}

export async function searchEBirdTaxa(query: string): Promise<EBirdTaxon[]> {
  if (!process.env.EBIRD_API_KEY || query.trim().length < 2) {
    return [];
  }

  const taxonomy = await loadTaxonomy();
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const queryWords = normalizedQuery.split(/\s+/).filter(Boolean);
  let localSpecies = new Set<string>();

  try {
    localSpecies = await loadLocalSpecies();
  } catch (error) {
    console.error('Unable to load local eBird observations:', error);
  }

  return taxonomy
    .filter((taxon) => taxon.comName.toLocaleLowerCase().includes(normalizedQuery))
    .sort(
      (first, second) => {
        const getMatchRank = (taxon: EBirdTaxon) => {
          const name = taxon.comName.toLocaleLowerCase();
          if (name === normalizedQuery) return 0;
          if (name.startsWith(normalizedQuery)) return 1;
          if (queryWords.some((word) => name.split(/\s+/).some((nameWord) => nameWord.startsWith(word)))) return 2;
          return 3;
        };
        const matchRankDifference = getMatchRank(first) - getMatchRank(second);
        if (matchRankDifference !== 0) return matchRankDifference;

        const localRankDifference = Number(localSpecies.has(second.speciesCode)) - Number(localSpecies.has(first.speciesCode));
        if (localRankDifference !== 0) return localRankDifference;

        return first.comName.localeCompare(second.comName);
      },
    )
    .slice(0, 10);
}
