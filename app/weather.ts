import 'server-only';

import { z } from 'zod';
import { weatherDataSchema, type WeatherData } from '../lib/schemas';
import { getConfiguredTimezone } from '../lib/time';

export class WeatherServiceError extends Error {}
export type { WeatherData } from '../lib/schemas';

const hourlyWeatherSchema = z.object({
  time: z.array(z.string()),
  temperature_2m: z.array(z.number().nullable()),
  relative_humidity_2m: z.array(z.number().nullable()),
  wind_speed_10m: z.array(z.number().nullable()),
  wind_direction_10m: z.array(z.number().nullable()),
  weather_code: z.array(z.number().nullable()),
  cloud_cover: z.array(z.number().nullable()),
});

const weatherResponseSchema = z.object({
  hourly: hourlyWeatherSchema,
});

function getCoordinate(name: 'WEATHER_LATITUDE' | 'WEATHER_LONGITUDE'): number {
  const value = Number(process.env[name]);

  if (!Number.isFinite(value)) {
    throw new WeatherServiceError(name + ' must be set to a valid number.');
  }
  if (name === 'WEATHER_LATITUDE' && (value < -90 || value > 90)) {
    throw new WeatherServiceError(name + ' is outside the valid range.');
  }
  if (name === 'WEATHER_LONGITUDE' && (value < -180 || value > 180)) {
    throw new WeatherServiceError(name + ' is outside the valid range.');
  }
  return value;
}

export async function getWeatherForTimestamp(timestamp: string): Promise<WeatherData> {
  const latitude = getCoordinate('WEATHER_LATITUDE');
  const longitude = getCoordinate('WEATHER_LONGITUDE');
  const timezone = getConfiguredTimezone();
  const requestedDate = timestamp.slice(0, 10);
  const requestedHour = timestamp.slice(0, 13) + ':00';
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone === 'auto' ? 'UTC' : timezone,
  }).format(new Date());
  const endpoint =
    requestedDate < today
      ? 'https://archive-api.open-meteo.com/v1/archive'
      : 'https://api.open-meteo.com/v1/forecast';
  const url = new URL(endpoint);

  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set(
    'hourly',
    'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code,cloud_cover',
  );
  url.searchParams.set('temperature_unit', 'fahrenheit');
  url.searchParams.set('wind_speed_unit', 'mph');
  url.searchParams.set('timezone', timezone);
  url.searchParams.set('start_date', requestedDate);
  url.searchParams.set('end_date', requestedDate);

  const response = await fetch(url, { next: { revalidate: 900 } });

  if (!response.ok) {
    throw new WeatherServiceError('Open-Meteo request failed.');
  }

  const result = weatherResponseSchema.safeParse(await response.json());

  if (!result.success) {
    throw new WeatherServiceError('Open-Meteo returned an unexpected response.');
  }

  const index = result.data.hourly.time.findIndex((time) =>
    time.startsWith(requestedHour),
  );
  if (index < 0) {
    throw new WeatherServiceError('Weather is unavailable for the selected timestamp.');
  }
  const temperature = result.data.hourly.temperature_2m[index];
  const humidity = result.data.hourly.relative_humidity_2m[index];
  const windSpeed = result.data.hourly.wind_speed_10m[index];
  const windDirection = result.data.hourly.wind_direction_10m[index];
  const weatherCode = result.data.hourly.weather_code[index];
  const cloudCover = result.data.hourly.cloud_cover[index];

  if (
    temperature == null ||
    humidity == null ||
    windSpeed == null ||
    cloudCover == null
  ) {
    throw new WeatherServiceError('Weather is unavailable for the selected timestamp.');
  }

  return weatherDataSchema.parse({
    temp: temperature,
    humidity,
    windSpeed,
    windDirection: windDirection ?? undefined,
    weatherCode: weatherCode ?? undefined,
    cloudCover,
    latitude,
    longitude,
    source: 'open-meteo',
  });
}
