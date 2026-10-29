import { z } from 'zod';

export const tagOptions = ['Feeder', 'Yard', 'Canopy', 'Nesting', 'Migration', 'Juvenile'] as const;

export const weatherDataSchema = z.object({
  temp: z.number(),
  humidity: z.number(),
  windSpeed: z.number(),
  windDirection: z.number().min(0).max(360).optional(),
  weatherCode: z.number().int().min(0).max(99).optional(),
  cloudCover: z.number(),
  latitude: z.number(),
  longitude: z.number(),
  source: z.literal('open-meteo'),
});

export const birdFormSchema = z.object({
  commonName: z.string().trim().min(1, 'Common name is required.'),
  count: z.coerce.number().int().positive('Enter at least 1 bird.'),
  timestamp: z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Enter a valid timestamp.',
  }),
  notes: z.string().trim().optional(),
  tags: z.array(z.string().trim().min(1)).max(10).default([]),
});

export const sightingSchema = z.object({
  id: z.union([z.string(), z.number().int().nonnegative()]),
  commonName: z.string().min(1),
  scientificName: z.string().min(1),
  family: z.string().min(1),
  count: z.number().int().positive().default(1),
  timestamp: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
  observedAt: z.string().datetime({ offset: true }).optional(),
  timezone: z.string().min(1).optional(),
  weather: weatherDataSchema,
  notes: z.string().optional(),
  tags: z.array(z.string().trim().min(1)).max(10).default([]),
});

export const sightingsSchema = z.array(sightingSchema);

export type BirdFormData = z.infer<typeof birdFormSchema>;
export type Sighting = z.infer<typeof sightingSchema>;
export type WeatherData = z.infer<typeof weatherDataSchema>;
