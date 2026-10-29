'use client';

import { useMemo, useState } from 'react';
import type { Sighting } from '../../lib/schemas';

type DashboardProps = { sightings: Sighting[] };
const ALL_SPECIES = '__all__';

const cardClass = 'rounded-2xl border border-[#ded5c5] bg-[#fffdf8] p-6 shadow-[0_12px_35px_rgba(93,72,43,0.07)]';

function dateKey(sighting: Sighting) {
  return sighting.timestamp.slice(0, 10);
}

function displayDate(sighting: Sighting) {
  const [year, month, day] = dateKey(sighting).split('-').map(Number);
  const [hour, minute] = sighting.timestamp.slice(11, 16).split(':').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(Date.UTC(year, month - 1, day, hour, minute)));
}

function monthName(month: number) {
  return new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, month, 1)),
  );
}

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function windDirectionLabel(degrees?: number) {
  if (degrees == null) return 'Direction unavailable';
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return directions[Math.round(degrees / 45) % directions.length] + ' (' + Math.round(degrees) + '°)';
}

function weatherIcon(code?: number) {
  if (code == null) return { icon: '—', label: 'Weather unavailable' };
  if (code === 0) return { icon: '☀️', label: 'Clear sky' };
  if (code <= 2) return { icon: '🌤️', label: 'Mainly clear or partly cloudy' };
  if (code === 3) return { icon: '☁️', label: 'Overcast' };
  if (code === 45 || code === 48) return { icon: '🌫️', label: 'Fog' };
  if (code >= 51 && code <= 57) return { icon: '🌦️', label: 'Drizzle' };
  if (code >= 61 && code <= 67) return { icon: '🌧️', label: 'Rain' };
  if (code >= 71 && code <= 86) return { icon: '🌨️', label: 'Snow' };
  if (code >= 95) return { icon: '⛈️', label: 'Thunderstorm' };
  return { icon: '🌦️', label: 'Mixed weather' };
}

function speciesNames(sightings: Sighting[]) {
  return [...new Set(sightings.map((sighting) => sighting.commonName))].sort();
}

export default function Dashboard({ sightings }: DashboardProps) {
  const [speciesQuery, setSpeciesQuery] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState('');
  const [filterMode, setFilterMode] = useState<'day' | 'month'>('month');
  const [filterValue, setFilterValue] = useState(new Date().toISOString().slice(0, 7));
  const names = useMemo(() => speciesNames(sightings), [sightings]);
  const recent = useMemo(
    () => [...sightings].sort((a, b) => dateKey(b).localeCompare(dateKey(a))).slice(0, 20),
    [sightings],
  );
  const matchingNames = names.filter((name) =>
    name.toLocaleLowerCase().includes(speciesQuery.trim().toLocaleLowerCase()),
  );
  const selectedSightings = useMemo(
    () => selectedSpecies === ALL_SPECIES
      ? sightings
      : selectedSpecies
        ? sightings.filter((sighting) => sighting.commonName === selectedSpecies)
        : [],
    [selectedSpecies, sightings],
  );
  const filteredSightings = useMemo(
    () => sightings.filter((sighting) =>
      filterMode === 'day'
        ? dateKey(sighting) === filterValue
        : dateKey(sighting).startsWith(filterValue),
    ),
    [filterMode, filterValue, sightings],
  );
  const filteredSpecies = useMemo(() => {
    const grouped = new Map<string, { scientificName: string; count: number }>();
    filteredSightings.forEach((sighting) => {
      const current = grouped.get(sighting.commonName);
      grouped.set(sighting.commonName, {
        scientificName: sighting.scientificName,
        count: (current?.count ?? 0) + sighting.count,
      });
    });
    return [...grouped.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [filteredSightings]);
  const totalBirds = sightings.reduce((sum, sighting) => sum + sighting.count, 0);

  return (
    <>
      <section className="grid gap-4 md:grid-cols-4">
        {[
          ['Total sightings', sightings.length],
          ['Species recorded', names.length],
          ['Birds observed', totalBirds],
          ['Recent observations', recent.length],
        ].map(([label, value]) => (
          <div key={label} className={cardClass}>
            <p className="text-sm text-[#718077]">{label}</p>
            <p className="mt-2 font-display text-4xl text-[#203c2d]">{value}</p>
          </div>
        ))}
      </section>

      <section className={cardClass}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl text-[#203c2d]">Recent sightings</h2>
            <p className="mt-1 text-sm text-[#718077]">Latest entries, most recent first.</p>
          </div>
        </div>
        {recent.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-[#e4e8df] text-xs uppercase tracking-wider text-[#718077]">
                <tr><th className="pb-3 pr-4">Bird</th><th className="pb-3 pr-4">Observed</th><th className="pb-3 pr-4">Count</th><th className="pb-3">Weather</th></tr>
              </thead>
              <tbody className="divide-y divide-[#eef0ea]">
                {recent.map((sighting) => (
                  <tr key={String(sighting.id)}>
                    <td className="py-3 pr-4 font-medium text-[#315b47]">{sighting.commonName}</td>
                    <td className="py-3 pr-4">{displayDate(sighting)}</td>
                    <td className="py-3 pr-4">{sighting.count}</td>
                    <td className="py-3">
                      <span role="img" className="mr-2" title={weatherIcon(sighting.weather.weatherCode).label} aria-label={weatherIcon(sighting.weather.weatherCode).label}>
                        {weatherIcon(sighting.weather.weatherCode).icon}
                      </span>
                      {formatNumber(sighting.weather.temp)}°F · {formatNumber(sighting.weather.windSpeed)} mph {windDirectionLabel(sighting.weather.windDirection)} wind
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-[#718077]">No sightings have been recorded yet.</p>}
      </section>

      <section className={cardClass}>
        <h2 className="font-display text-3xl text-[#203c2d]">Browse by day or month</h2>
        <p className="mt-1 text-sm text-[#718077]">Species totals across a selected day or month.</p>
        <div className="mt-5 flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Range
            <select value={filterMode} onChange={(event) => setFilterMode(event.target.value as 'day' | 'month')}
              className="rounded-lg border border-[#cfd9cf] bg-white px-3 py-2">
              <option value="month">Month</option><option value="day">Day</option>
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            {filterMode === 'month' ? 'Month' : 'Day'}
            <input type={filterMode === 'month' ? 'month' : 'date'} value={filterValue}
              onChange={(event) => setFilterValue(event.target.value)}
              className="rounded-lg border border-[#cfd9cf] bg-white px-3 py-2" />
          </label>
        </div>
        <div className="mt-6 overflow-x-auto">
          {filteredSpecies.length ? (
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-[#e4e8df] text-xs uppercase tracking-wider text-[#718077]">
                <tr><th className="pb-3 pr-4">Species</th><th className="pb-3 pr-4">Scientific name</th><th className="pb-3">Birds observed</th></tr>
              </thead>
              <tbody className="divide-y divide-[#eef0ea]">
                {filteredSpecies.map(([name, details]) => (
                  <tr key={name}><td className="py-3 pr-4 font-medium text-[#315b47]">{name}</td><td className="py-3 pr-4 italic">{details.scientificName}</td><td className="py-3">{details.count}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="text-sm text-[#718077]">No birds were recorded in this range.</p>}
        </div>
      </section>

      <section className={cardClass}>
        <div className="grid gap-6 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,2fr)]">
          <div>
            <h2 className="font-display text-3xl text-[#203c2d]">Explore a species</h2>
            <p className="mt-1 text-sm text-[#718077]">Annual patterns and conditions by species.</p>
            <input value={speciesQuery} onChange={(event) => setSpeciesQuery(event.target.value)}
              placeholder="Search species" className="mt-5 w-full rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 outline-none focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]" />
            <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border border-[#e4e8df] bg-white">
              <button type="button" onClick={() => setSelectedSpecies(ALL_SPECIES)}
                className={'block w-full border-b border-[#eef0ea] px-3 py-2 text-left text-sm hover:bg-[#eef4ed] ' + (selectedSpecies === ALL_SPECIES ? 'bg-[#eef4ed] font-medium text-[#315b47]' : '')}>
                All species
              </button>
              {matchingNames.map((name) => (
                <button key={name} type="button" onClick={() => setSelectedSpecies(name)}
                  className={'block w-full border-b border-[#eef0ea] px-3 py-2 text-left text-sm last:border-0 hover:bg-[#eef4ed] ' + (name === selectedSpecies ? 'bg-[#eef4ed] font-medium text-[#315b47]' : '')}>
                  {name}
                </button>
              ))}
              {!matchingNames.length && <p className="px-3 py-3 text-sm text-[#718077]">No matching species.</p>}
            </div>
          </div>
          {selectedSpecies ? <SpeciesDetail species={selectedSpecies} sightings={selectedSightings} /> : (
            <div className="flex min-h-48 items-center justify-center rounded-xl bg-[#f5f7f1] p-6 text-center text-sm text-[#718077]">
              Select a species to see its year-long pattern and trends.
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function SpeciesDetail({ species, sightings }: { species: string; sightings: Sighting[] }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const calendar = new Map<string, number>();
  sightings
    .filter((sighting) => dateKey(sighting).startsWith(String(year)))
    .forEach((sighting) => {
      calendar.set(dateKey(sighting), (calendar.get(dateKey(sighting)) ?? 0) + sighting.count);
    });
  const total = sightings.reduce((sum, sighting) => sum + sighting.count, 0);
  const temperatures = sightings.map((sighting) => sighting.weather.temp);
  const timeBuckets = [0, 0, 0, 0];
  sightings.forEach((sighting) => {
    const hour = Number(sighting.timestamp.slice(11, 13));
    timeBuckets[hour < 10 ? 0 : hour < 13 ? 1 : hour < 17 ? 2 : 3] += sighting.count;
  });
  const monthlyCounts = Array.from({ length: 12 }, (_, month) =>
    sightings.filter((sighting) => Number(sighting.timestamp.slice(5, 7)) === month + 1)
      .reduce((sum, sighting) => sum + sighting.count, 0),
  );
  const years = [...new Set([new Date().getFullYear(), ...sightings.map((sighting) => Number(sighting.timestamp.slice(0, 4)))])].sort((a, b) => b - a);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-sm text-[#718077]">Selected view</p><h3 className="font-display text-3xl text-[#203c2d]">{species === ALL_SPECIES ? 'All species' : species}</h3></div>
        <label className="flex items-center gap-2 text-sm">Year
          <select value={year} onChange={(event) => setYear(Number(event.target.value))} className="rounded-lg border border-[#cfd9cf] bg-white px-2 py-1">
            {years.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Stat label="Birds observed" value={String(total)} />
        <Stat label="Sightings" value={String(sightings.length)} />
        <Stat label="Average temperature" value={formatNumber(average(temperatures)) + '°F'} />
      </div>
      <div className="mt-6">
        <p className="mb-2 text-sm font-medium">Observation calendar</p>
        <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
          {Array.from({ length: 12 }, (_, month) => (
            <div key={month} className="space-y-1">
              <p className="text-center text-[10px] text-[#718077]">{monthName(month).slice(0, 3)}</p>
              <div className="grid grid-cols-4 gap-0.5">
                {Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, day) => {
                  const count = calendar.get(year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day + 1).padStart(2, '0')) ?? 0;
                  return <div key={day} title={count ? (day + 1) + ' ' + monthName(month) + ': ' + count + ' birds' : undefined} className={'aspect-square rounded-sm ' + (count ? count > 3 ? 'bg-[#315b47]' : 'bg-[#9fbea5]' : 'bg-[#e8eee7]')} />;
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <TrendBars title="Birds observed by month" labels={Array.from({ length: 12 }, (_, month) => monthName(month).slice(0, 3))} values={monthlyCounts} />
        <TrendBars title="Birds observed by time" labels={['Morning', 'Late morning', 'Afternoon', 'Evening']} values={timeBuckets} />
      </div>
      <div className="mt-6 rounded-xl bg-[#f5f7f1] p-4 text-sm text-[#53635a]">
        Observations were recorded between {formatNumber(Math.min(...temperatures))}°F and {formatNumber(Math.max(...temperatures))}°F. These are observed conditions, not causal conclusions.
      </div>
      <h4 className="mt-6 font-medium text-[#203c2d]">
        {species === ALL_SPECIES ? 'All sightings' : 'All sightings of ' + species}
      </h4>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <tbody className="divide-y divide-[#eef0ea]">
            {[...sightings].sort((a, b) => dateKey(b).localeCompare(dateKey(a))).map((sighting) => (
              <tr key={String(sighting.id)}><td className="py-2 pr-4">{displayDate(sighting)}</td><td className="py-2 pr-4">{sighting.count} birds</td><td className="py-2">{formatNumber(sighting.weather.temp)}°F · {sighting.notes || 'No notes'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-[#e4e8df] bg-white p-3"><p className="text-xs text-[#718077]">{label}</p><p className="mt-1 font-medium text-[#315b47]">{value}</p></div>;
}

function TrendBars({ title, labels, values }: { title: string; labels: string[]; values: number[] }) {
  const maximum = Math.max(...values, 1);
  return <div><p className="mb-2 text-sm font-medium">{title}</p><div className="flex h-28 items-end gap-1">{values.map((value, index) => <div key={labels[index]} className="group flex h-full flex-1 flex-col justify-end"><div title={labels[index] + ': ' + value} className="w-full rounded-t bg-[#7fa287] transition group-hover:bg-[#315b47]" style={{ height: (value / maximum) * 100 + '%' }} /><span className="mt-1 truncate text-center text-[9px] text-[#718077]">{labels[index]}</span></div>)}</div></div>;
}
