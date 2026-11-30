'use client';

import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { deleteBirdEntry, updateBirdEntry } from '../actions';
import { tagOptions, type Sighting } from '../../lib/schemas';

type DashboardProps = { sightings: Sighting[]; initialMonth?: string; today?: string; editable?: boolean };
const ALL_SPECIES = '__all__';

const cardClass = 'rounded-2xl border border-[#cfc4b2] bg-[#fffdf8] p-6 shadow-[0_12px_35px_rgba(93,72,43,0.07)]';
const selectClass = 'rounded-lg border border-[#cfd9cf] bg-white px-2.5 py-1.5 text-sm';

function dateKey(sighting: Sighting) {
  return sighting.timestamp.slice(0, 10);
}

function displayDate(sighting: Sighting) {
  const [year, month, day] = dateKey(sighting).split('-').map(Number);
  const [hour, minute] = sighting.timestamp.slice(11, 16).split(':').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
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

function formatMonthOption(value: string) {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

function seasonForMonth(month: number) {
  if (seasonMonths.spring.includes(month)) return 'spring';
  if (seasonMonths.summer.includes(month)) return 'summer';
  if (seasonMonths.fall.includes(month)) return 'fall';
  return 'winter';
}

const seasonMonths: Record<string, number[]> = {
  spring: [2, 3, 4],
  summer: [5, 6, 7],
  fall: [8, 9, 10],
  winter: [11, 0, 1],
};

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function calendarCellColor(count: number, maximum: number) {
  if (!count) return '#e8eee7';
  const ratio = maximum <= 1 ? 0 : Math.min((count - 1) / (maximum - 1), 1);
  const start = [207, 196, 178];
  const end = [49, 91, 71];
  const color = start.map((channel, index) => Math.round(channel + (end[index] - channel) * ratio));
  return 'rgb(' + color.join(', ') + ')';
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

export default function Dashboard({ sightings, initialMonth, today, editable = true }: DashboardProps) {
  const [speciesQuery, setSpeciesQuery] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState('');
  const [browseSpecies, setBrowseSpecies] = useState('');
  const [filterMode, setFilterMode] = useState<'day' | 'month'>('month');
  const [filterValue, setFilterValue] = useState(initialMonth ?? new Date().toISOString().slice(0, 7));
  const [browseSort, setBrowseSort] = useState<'common' | 'scientific' | 'count'>('count');
  const [browseSortDirection, setBrowseSortDirection] = useState<'ascending' | 'descending'>('descending');
  const [dateScope, setDateScope] = useState<'all' | '30-days' | 'year'>('all');
  const [summaryFamilyFilter, setSummaryFamilyFilter] = useState('all');
  const [summaryTagFilter, setSummaryTagFilter] = useState('all');
  const [recentFamilyFilter, setRecentFamilyFilter] = useState('all');
  const [recentTagFilter, setRecentTagFilter] = useState('all');
  const [recentLimit, setRecentLimit] = useState<10 | 20 | 50 | 'all'>(10);
  const currentDate = today ?? new Date().toISOString().slice(0, 10);
  const recentCutoff = useMemo(() => {
    const currentDate = today ?? new Date().toISOString().slice(0, 10);
    const [year, month, day] = currentDate.split('-').map(Number);
    const cutoff = new Date(Date.UTC(year, month - 1, day));
    cutoff.setUTCDate(cutoff.getUTCDate() - 29);
    return cutoff.toISOString().slice(0, 10);
  }, [today]);
  const families = useMemo(
    () => [...new Set(sightings.map((sighting) => sighting.family))].sort(),
    [sightings],
  );
  const scopedSightings = useMemo(() => sightings.filter((sighting) => {
    const matchesFamily = summaryFamilyFilter === 'all' || sighting.family === summaryFamilyFilter;
    const matchesTag = summaryTagFilter === 'all' || sighting.tags.includes(summaryTagFilter);
    return matchesFamily && matchesTag;
  }), [sightings, summaryFamilyFilter, summaryTagFilter]);
  const statsSightings = useMemo(() => {
    const startDate = dateScope === '30-days'
      ? recentCutoff
      : dateScope === 'year'
        ? currentDate.slice(0, 4) + '-01-01'
        : '';
    return scopedSightings.filter((sighting) => {
      const matchesDate = !startDate || (dateKey(sighting) >= startDate && dateKey(sighting) <= currentDate);
      return matchesDate;
    });
  }, [currentDate, dateScope, recentCutoff, scopedSightings]);
  const names = useMemo(() => speciesNames(scopedSightings), [scopedSightings]);
  const statsNames = useMemo(() => speciesNames(statsSightings), [statsSightings]);
  const recent = useMemo(
    () => [...sightings]
      .filter((sighting) => {
        const date = dateKey(sighting);
        const matchesFamily = recentFamilyFilter === 'all' || sighting.family === recentFamilyFilter;
        const matchesTag = recentTagFilter === 'all' || sighting.tags.includes(recentTagFilter);
        return date === currentDate && matchesFamily && matchesTag;
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [currentDate, recentFamilyFilter, recentTagFilter, sightings],
  );
  const recentLimitOptions = ([10, 20, 50] as const).filter((limit) => recent.length >= limit);
  const effectiveRecentLimit = recentLimit === 'all' || recentLimitOptions.includes(recentLimit) ? recentLimit : 'all';
  const visibleRecent = effectiveRecentLimit === 'all' ? recent : recent.slice(0, effectiveRecentLimit);
  const matchingNames = names.filter((name) =>
    name.toLocaleLowerCase().includes(speciesQuery.trim().toLocaleLowerCase()),
  );
  const selectedSightings = useMemo(
    () => selectedSpecies === ALL_SPECIES
      ? scopedSightings
      : selectedSpecies
        ? scopedSightings.filter((sighting) => sighting.commonName === selectedSpecies)
        : [],
    [selectedSpecies, scopedSightings],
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
    return [...grouped.entries()].sort(([nameA, detailsA], [nameB, detailsB]) => {
      const comparison = browseSort === 'common'
        ? nameA.localeCompare(nameB)
        : browseSort === 'scientific'
          ? detailsA.scientificName.localeCompare(detailsB.scientificName)
            : detailsA.count - detailsB.count || nameA.localeCompare(nameB);
      return browseSortDirection === 'ascending' ? comparison : -comparison;
    });
  }, [browseSort, browseSortDirection, filteredSightings]);
  const browseSpeciesSightings = browseSpecies
    ? filteredSightings.filter((sighting) => sighting.commonName === browseSpecies)
    : [];
  const monthOptions = useMemo(() => [...new Set([
    filterValue,
    ...sightings.map((sighting) => dateKey(sighting).slice(0, 7)),
  ])].sort().reverse(), [filterValue, sightings]);
  const selectBrowseSort = (sort: 'common' | 'scientific' | 'count') => {
    if (sort === browseSort) {
      setBrowseSortDirection((direction) => direction === 'ascending' ? 'descending' : 'ascending');
      return;
    }
    setBrowseSort(sort);
    setBrowseSortDirection(sort === 'count' ? 'descending' : 'ascending');
  };
  const sortIndicator = (sort: 'common' | 'scientific' | 'count') =>
    sort === browseSort ? (browseSortDirection === 'ascending' ? ' ↑' : ' ↓') : '';

  return (
    <>
      <section className={cardClass}>
        <div className="flex flex-wrap items-end gap-4">
          <div className="mr-auto">
            <h2 className="font-display text-2xl text-[#203c2d]">Summary</h2>
          </div>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Date range
            <select value={dateScope} onChange={(event) => setDateScope(event.target.value as 'all' | '30-days' | 'year')} className={selectClass}>
              <option value="all">All time</option>
              <option value="30-days">Last 30 days</option>
              <option value="year">This year</option>
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Family
            <select value={summaryFamilyFilter} onChange={(event) => setSummaryFamilyFilter(event.target.value)} className={selectClass}>
              <option value="all">All families</option>
              {families.map((family) => <option key={family}>{family}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Tag
            <select value={summaryTagFilter} onChange={(event) => setSummaryTagFilter(event.target.value)} className={selectClass}>
              <option value="all">All tags</option>
              {tagOptions.map((tag) => <option key={tag}>{tag}</option>)}
            </select>
          </label>
          {(dateScope !== 'all' || summaryFamilyFilter !== 'all' || summaryTagFilter !== 'all') && (
            <button type="button" onClick={() => {
              setDateScope('all');
              setSummaryFamilyFilter('all');
              setSummaryTagFilter('all');
            }} className="rounded-full border border-[#cfd9cf] px-4 py-2 text-sm font-medium text-[#315b47] hover:bg-[#eef4ed]">
              Clear summary filters
            </button>
          )}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-4">
          {[
            ['Total sightings', statsSightings.length],
            ['Species recorded', statsNames.length],
            ['Birds observed', statsSightings.reduce((sum, sighting) => sum + sighting.count, 0)],
            ['Recent entries shown', visibleRecent.length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-[#f5f7f1] p-4">
              <p className="text-sm text-[#718077]">{label}</p>
              <p className="mt-2 font-display text-4xl text-[#203c2d]">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={cardClass}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl text-[#203c2d]">Recent sightings</h2>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Number of sightings
              <select value={effectiveRecentLimit} onChange={(event) => {
                const value = event.target.value;
                setRecentLimit(value === 'all' ? 'all' : Number(value) as 10 | 20 | 50);
              }} className={selectClass}>
                {recentLimitOptions.map((limit) => <option key={limit} value={limit}>{limit} sightings</option>)}
                <option value="all">All sightings</option>
              </select>
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Family
            <select value={recentFamilyFilter} onChange={(event) => setRecentFamilyFilter(event.target.value)} className={selectClass}>
                <option value="all">All families</option>
                {families.map((family) => <option key={family}>{family}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Tag
            <select value={recentTagFilter} onChange={(event) => setRecentTagFilter(event.target.value)} className={selectClass}>
                <option value="all">All tags</option>
                {tagOptions.map((tag) => <option key={tag}>{tag}</option>)}
              </select>
            </label>
          </div>
        </div>
        {visibleRecent.length ? (
          <div className={(recent.length > 10 ? 'max-h-[32rem] overflow-y-auto ' : '') + 'overflow-x-auto'}>
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-[#e4e8df] bg-[#fffdf8] text-xs uppercase tracking-wider text-[#718077]">
                <tr><th scope="col" className="pb-3 pr-4">Bird</th><th scope="col" className="pb-3 pr-4">Observed</th><th scope="col" className="pb-3 pr-4">Count</th><th scope="col" className="pb-3 pr-4">Weather</th>{editable && <th scope="col" className="pb-3">Actions</th>}</tr>
              </thead>
              <tbody className="divide-y divide-[#eef0ea]">
                {visibleRecent.map((sighting) => (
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
                    <td className="py-3">{editable && <SightingActions sighting={sighting} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-[#718077]">No sightings match the current filters.</p>}
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-3xl text-[#203c2d]">Browse by day or month</h2>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Range
              <select value={filterMode} onChange={(event) => {
                const nextMode = event.target.value as 'day' | 'month';
                setFilterMode(nextMode);
                setFilterValue(nextMode === 'day' ? currentDate : currentDate.slice(0, 7));
              }}
                className={selectClass}>
                <option value="month">Month</option><option value="day">Day</option>
              </select>
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              {filterMode === 'month' ? 'Month' : 'Day'}
              {filterMode === 'month' ? (
                <select value={filterValue} onChange={(event) => setFilterValue(event.target.value)}
                  className={selectClass}>
                  {monthOptions.map((month) => <option key={month} value={month}>{formatMonthOption(month)}</option>)}
                </select>
              ) : (
                <input type="date" value={filterValue}
                  onChange={(event) => setFilterValue(event.target.value)}
                  className={selectClass} />
              )}
            </label>
          </div>
        </div>
        <div className={(filteredSpecies.length > 10 ? 'max-h-[32rem] overflow-y-auto ' : '') + 'mt-6 overflow-x-auto'}>
          {filteredSpecies.length ? (
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-[#e4e8df] text-xs uppercase tracking-wider text-[#718077]">
                <tr>
                  <th scope="col" aria-sort={browseSort === 'common' ? browseSortDirection : 'none'} className="sticky top-0 z-10 bg-[#fffdf8] pb-3 pr-4 text-xs uppercase tracking-wider">
                    <button type="button" onClick={() => selectBrowseSort('common')} className="font-semibold text-[#718077] hover:text-[#315b47]">
                      Bird{sortIndicator('common')}
                    </button>
                  </th>
                  <th scope="col" aria-sort={browseSort === 'scientific' ? browseSortDirection : 'none'} className="sticky top-0 z-10 bg-[#fffdf8] pb-3 pr-4 text-xs uppercase tracking-wider">
                    <button type="button" onClick={() => selectBrowseSort('scientific')} className="font-semibold text-[#718077] hover:text-[#315b47]">
                      Scientific name{sortIndicator('scientific')}
                    </button>
                  </th>
                  <th scope="col" aria-sort={browseSort === 'count' ? browseSortDirection : 'none'} className="sticky top-0 z-10 bg-[#fffdf8] pb-3 text-xs uppercase tracking-wider">
                    <button type="button" onClick={() => selectBrowseSort('count')} className="font-semibold text-[#718077] hover:text-[#315b47]">
                      Count{sortIndicator('count')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef0ea]">
                {filteredSpecies.map(([name, details]) => (
                  <Fragment key={name}>
                    <tr key={name} className={browseSpecies === name ? 'bg-[#eef4ed]' : ''}>
                      <td className="py-3 pr-4 font-medium text-[#315b47]"><button type="button" onClick={() => setBrowseSpecies(browseSpecies === name ? '' : name)} aria-expanded={browseSpecies === name} className="text-left underline-offset-2 hover:underline">{name}</button></td>
                      <td className="py-3 pr-4 italic">{details.scientificName}</td>
                      <td className="py-3">{details.count}</td>
                    </tr>
                    {browseSpecies === name && <tr><td colSpan={editable ? 4 : 3} className="bg-[#f5f7f1] p-4">
                      <p className="mb-3 text-sm font-medium text-[#203c2d]">Individual sightings</p>
                      {browseSpeciesSightings.length ? (
                        <div className="max-h-60 overflow-auto">
                          <table className="w-full min-w-[520px] text-left text-sm">
                            <thead className="border-b border-[#e4e8df] text-xs uppercase tracking-wider text-[#718077]"><tr><th scope="col" className="pb-2 pr-4">Observed</th><th scope="col" className="pb-2 pr-4">Count</th><th scope="col" className="pb-2 pr-4">Weather</th>{editable && <th scope="col" className="pb-2">Actions</th>}</tr></thead>
                            <tbody className="divide-y divide-[#eef0ea]">{[...browseSpeciesSightings].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).map((sighting) => <tr key={String(sighting.id)}><td className="py-2 pr-4">{displayDate(sighting)}</td><td className="py-2 pr-4">{sighting.count}</td><td className="py-2 pr-4">{formatNumber(sighting.weather.temp)}°F · {sighting.notes || 'No notes'}</td>{editable && <td className="py-2"><SightingActions sighting={sighting} /></td>}</tr>)}</tbody>
                          </table>
                        </div>
                      ) : <p className="text-sm text-[#718077]">No individual sightings were recorded in this range.</p>}
                    </td></tr>}
                  </Fragment>
                ))}
              </tbody>
            </table>
          ) : <p className="text-sm text-[#718077]">No birds were recorded in this range.</p>}
        </div>
        {filterMode === 'day' && <DailyOverview sightings={filteredSightings} />}
      </section>

      <section className={cardClass}>
        <div className="grid gap-6 lg:grid-cols-[minmax(180px,0.6fr)_minmax(0,2.4fr)]">
          <div>
            <h2 className="font-display text-3xl text-[#203c2d]">Explore a species</h2>
            <label htmlFor="species-search" className="sr-only">Search saved species</label>
            <input id="species-search" value={speciesQuery} onChange={(event) => setSpeciesQuery(event.target.value)}
              placeholder="Search species" className="mt-5 w-full rounded-lg border border-[#cfd9cf] bg-white px-3 py-2 outline-none focus:border-[#315b47] focus:ring-2 focus:ring-[#dce8dd]" />
            <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border border-[#e4e8df] bg-white">
              <button type="button" onClick={() => setSelectedSpecies(ALL_SPECIES)}
                aria-pressed={selectedSpecies === ALL_SPECIES}
                className={'block w-full border-b border-[#eef0ea] px-3 py-2 text-left text-sm hover:bg-[#eef4ed] ' + (selectedSpecies === ALL_SPECIES ? 'bg-[#eef4ed] font-medium text-[#315b47]' : '')}>
                All species
              </button>
              {matchingNames.map((name) => (
                <div key={name} className="border-b border-[#eef0ea] last:border-0">
                  <button type="button" onClick={() => setSelectedSpecies(name)}
                    aria-pressed={name === selectedSpecies}
                    className={'block w-full px-3 py-2 text-left text-sm hover:bg-[#eef4ed] ' + (name === selectedSpecies ? 'bg-[#eef4ed] font-medium text-[#315b47]' : '')}>
                    {name}
                  </button>
                </div>
              ))}
              {!matchingNames.length && <p className="px-3 py-3 text-sm text-[#718077]">No matching species.</p>}
            </div>
          </div>
          {selectedSpecies ? <SpeciesDetail species={selectedSpecies} sightings={selectedSightings} editable={editable} currentDate={currentDate} /> : (
            <div className="flex min-h-48 items-center justify-center rounded-xl bg-[#f5f7f1] p-6 text-center text-sm text-[#718077]">
              Select a species to see its year-long pattern and trends.
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function SpeciesDetail({ species, sightings, editable, currentDate }: { species: string; sightings: Sighting[]; editable: boolean; currentDate: string }) {
  const currentMonth = Number(currentDate.slice(5, 7)) - 1;
  const currentSeason = seasonForMonth(currentMonth);
  const [year, setYear] = useState(Number(currentDate.slice(0, 4)));
  const [calendarView, setCalendarView] = useState<'year' | 'season' | 'month'>('year');
  const [calendarPeriod, setCalendarPeriod] = useState(currentSeason);
  const calendar = new Map<string, number>();
  sightings
    .filter((sighting) => dateKey(sighting).startsWith(String(year)))
    .forEach((sighting) => {
      calendar.set(dateKey(sighting), (calendar.get(dateKey(sighting)) ?? 0) + sighting.count);
    });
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
  const calendarMonths =
    calendarView === 'year'
      ? Array.from({ length: 12 }, (_, month) => month)
      : calendarView === 'season'
        ? seasonMonths[calendarPeriod]
        : [Number(calendarPeriod)];
  const calendarGridClass = calendarView === 'year'
    ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4'
    : calendarMonths.length === 1
      ? 'grid-cols-1 sm:grid-cols-1'
      : 'grid-cols-1 sm:grid-cols-3';
  const dayGridClass = 'grid-cols-7';
  const rangeSightings = sightings.filter((sighting) => {
    const sightingDate = dateKey(sighting);
    const sightingMonth = Number(sightingDate.slice(5, 7)) - 1;
    return sightingDate.startsWith(String(year)) && calendarMonths.includes(sightingMonth);
  });
  const rangeCalendar = new Map<string, number>();
  rangeSightings.forEach((sighting) => {
    rangeCalendar.set(dateKey(sighting), (rangeCalendar.get(dateKey(sighting)) ?? 0) + sighting.count);
  });
  const calendarCounts = [...rangeCalendar.values()];
  const calendarMaximum = Math.max(...calendarCounts, 1);
  const calendarAverage = average(calendarCounts);
  const calendarAveragePosition = calendarMaximum <= 1
    ? 0
    : ((calendarAverage - 1) / (calendarMaximum - 1)) * 100;
  const rangeBirdCount = rangeSightings.reduce((sum, sighting) => sum + sighting.count, 0);
  const rangeTemperatures = rangeSightings.map((sighting) => sighting.weather.temp);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-sm text-[#718077]">Selected view</p><h3 className="font-display text-3xl text-[#203c2d]">{species === ALL_SPECIES ? 'All species' : species}</h3></div>
        <label className="flex items-center gap-2 text-sm">Year
          <select value={year} onChange={(event) => setYear(Number(event.target.value))} className={selectClass}>
            {years.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-5 text-xs text-[#718077]">Stats reflect the selected calendar range.</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        <Stat label="Birds observed" value={String(rangeBirdCount)} />
        <Stat label="Sightings" value={String(rangeSightings.length)} />
        <Stat label="Average temperature" value={rangeTemperatures.length ? formatNumber(average(rangeTemperatures)) + '°F' : '—'} />
      </div>
      <div className="mt-6">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <p className="text-sm font-medium">Observation calendar</p>
          <div className="flex flex-wrap gap-2 text-sm">
            <label className="flex items-center gap-2">
              Range
              <select value={calendarView} onChange={(event) => {
                const nextView = event.target.value as 'year' | 'season' | 'month';
                setCalendarView(nextView);
                if (nextView === 'season') setCalendarPeriod(currentSeason);
                if (nextView === 'month') setCalendarPeriod(String(currentMonth));
              }} className={selectClass}>
                <option value="year">Full year</option>
                <option value="season">Season</option>
                <option value="month">Month</option>
              </select>
            </label>
            {calendarView === 'season' && (
              <label className="flex items-center gap-2">
                Season
                <select value={calendarPeriod} onChange={(event) => setCalendarPeriod(event.target.value)} className={selectClass}>
                  <option value="spring">Spring</option>
                  <option value="summer">Summer</option>
                  <option value="fall">Fall</option>
                  <option value="winter">Winter</option>
                </select>
              </label>
            )}
            {calendarView === 'month' && (
              <label className="flex items-center gap-2">
                Month
                <select value={calendarPeriod} onChange={(event) => setCalendarPeriod(event.target.value)} className={selectClass}>
                  {Array.from({ length: 12 }, (_, month) => <option key={month} value={String(month)}>{monthName(month)}</option>)}
                </select>
              </label>
            )}
          </div>
        </div>
        <div className={'grid gap-3 ' + calendarGridClass}>
          {calendarMonths.map((month) => (
            <div key={month} className="space-y-1">
              <p className="text-center text-[10px] text-[#718077]">{monthName(month).slice(0, 3)}</p>
              <div className="grid grid-cols-7 gap-0.5 text-center text-[8px] text-[#9aa69d]" aria-hidden="true">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((weekday, index) => <span key={weekday + index}>{weekday}</span>)}
              </div>
              <div className={'grid gap-0.5 ' + dayGridClass}>
                {Array.from({ length: new Date(Date.UTC(year, month, 1)).getUTCDay() }, (_, index) => <span key={'leading-' + index} aria-hidden="true" className="aspect-square" />)}
                {Array.from({ length: new Date(Date.UTC(year, month + 1, 0)).getUTCDate() }, (_, day) => {
                    const count = calendar.get(year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day + 1).padStart(2, '0')) ?? 0;
                    const label = count
                      ? (day + 1) + ' ' + monthName(month) + ': ' + count + ' birds'
                      : 'No observations on ' + (day + 1) + ' ' + monthName(month);
                    return <div key={day} role="img" aria-label={label} title={count ? label : undefined} style={{ backgroundColor: calendarCellColor(count, calendarMaximum) }} className="aspect-square rounded-sm" />;
                  })}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 text-xs text-[#718077]" aria-label={'Observation count legend. Empty cells indicate no observations. Average on observation days: ' + formatNumber(calendarAverage) + ' birds.'}>
          <div className="flex items-center gap-3">
            <span>{calendarCounts.length ? '1' : '0'}</span>
            <div className="relative h-3 min-w-40 flex-1 rounded-full" style={{ background: 'linear-gradient(90deg, #cfc4b2 0%, #315b47 100%)' }}>
              <span aria-hidden="true" className="absolute -top-1 h-5 w-0.5 bg-[#203c2d]" style={{ left: calendarAveragePosition + '%' }} />
            </div>
            <span>{calendarCounts.length ? formatNumber(calendarMaximum) : '0'}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span>Empty cells: no observations</span>
            <span>Average: {formatNumber(calendarAverage)} birds per observation day</span>
          </div>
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
      <div className="mt-2 max-h-72 overflow-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="sr-only">
            <tr><th scope="col">Observed</th><th scope="col">Count</th>{species === ALL_SPECIES && <th scope="col">Species</th>}<th scope="col">Details</th>{editable && <th scope="col">Actions</th>}</tr>
          </thead>
          <tbody className="divide-y divide-[#eef0ea]">
            {[...sightings].sort((a, b) => dateKey(b).localeCompare(dateKey(a))).map((sighting) => (
              <tr key={String(sighting.id)}><td className="py-2 pr-4">{displayDate(sighting)}</td><td className="py-2 pr-4">{sighting.count} birds</td>{species === ALL_SPECIES && <td className="py-2 pr-4 font-medium text-[#315b47]">{sighting.commonName}</td>}<td className="py-2 pr-4">{formatNumber(sighting.weather.temp)}°F · {sighting.notes || 'No notes'}</td><td className="py-2">{editable && <SightingActions sighting={sighting} />}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DailyOverview({ sightings }: { sightings: Sighting[] }) {
  const species = [...new Set(sightings.map((sighting) => sighting.commonName))].sort();
  const counts = new Map<string, number>();
  sightings.forEach((sighting) => {
    const hour = Number(sighting.timestamp.slice(11, 13));
    const key = sighting.commonName + ':' + hour;
    counts.set(key, (counts.get(key) ?? 0) + sighting.count);
  });
  const maximum = Math.max(...counts.values(), 1);

  return (
    <div className="mt-8 border-t border-[#e4e8df] pt-6">
      <h3 className="font-display text-2xl text-[#203c2d]">Daily overview</h3>
      <p className="mt-1 text-sm text-[#718077]">Birds observed by species and hour.</p>
      {species.length ? (
        <div className="mt-4 overflow-x-auto rounded-xl border border-[#e4e8df] bg-[#f5f7f1] p-4">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[minmax(140px,1.5fr)_repeat(24,minmax(22px,1fr))] items-end gap-1 text-[10px] text-[#718077]">
              <span aria-hidden="true" />
              {Array.from({ length: 24 }, (_, hour) => <span key={hour} className="text-center">{hour % 3 === 0 ? formatHour(hour) : ''}</span>)}
            </div>
            <div className="mt-2 space-y-2">
              {species.map((name) => (
                <div key={name} className="grid grid-cols-[minmax(140px,1.5fr)_repeat(24,minmax(22px,1fr))] items-center gap-1">
                  <span className="truncate pr-2 text-xs font-medium text-[#315b47]">{name}</span>
                  {Array.from({ length: 24 }, (_, hour) => {
                    const count = counts.get(name + ':' + hour) ?? 0;
                    const label = count
                      ? name + ': ' + count + ' birds at ' + formatHour(hour)
                      : name + ': no birds recorded at ' + formatHour(hour);
                    return <span key={hour} role="img" aria-label={label} title={count ? label : undefined} tabIndex={count > 0 ? 0 : undefined} className="group relative flex h-7 items-center justify-center rounded-sm bg-white">{count > 0 && <><span aria-hidden="true" className="block rounded-full bg-[#315b47]" style={{ width: Math.max(8, (count / maximum) * 22) + 'px', height: Math.max(8, (count / maximum) * 22) + 'px' }} /><span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 rounded bg-[#203c2d] px-2 py-1 text-[10px] whitespace-nowrap text-white opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">{count} birds</span></>}</span>;
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : <p className="mt-4 text-sm text-[#718077]">No sightings were recorded on this day.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#718077]" aria-label="Daily overview point size legend">
        <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#315b47]" />Fewer birds</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-3.5 w-3.5 rounded-full bg-[#315b47]" />More birds</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-5 w-5 rounded-full bg-[#315b47]" />Most birds</span>
      </div>
    </div>
  );
}

function formatHour(hour: number) {
  const suffix = hour < 12 ? 'AM' : 'PM';
  const displayHour = hour % 12 || 12;
  return displayHour + ' ' + suffix;
}

function SightingActions({ sighting }: { sighting: Sighting }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');

  return (
    <div>
      <button type="button" aria-label={'View information for ' + sighting.commonName} aria-expanded={open} onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-full border border-[#cfd9cf] px-3 py-1 text-xs font-medium text-[#315b47] hover:bg-[#eef4ed]">
        <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] font-bold">i</span>
        Info
      </button>
      {open && (
        <div className="fixed inset-0 z-40" role="presentation">
          <button type="button" aria-label="Close sighting information" onClick={() => setOpen(false)} className="absolute inset-0 bg-[#203c2d]/30" />
          <aside role="dialog" aria-modal="true" aria-labelledby={'sighting-title-' + sighting.id} className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col overflow-y-auto border-l border-[#cfc4b2] bg-[#fffdf8] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#6f8b77]">Sighting information</p>
                <h2 id={'sighting-title-' + sighting.id} className="mt-2 font-display text-3xl text-[#203c2d]">{sighting.commonName}</h2>
                <p className="mt-1 italic text-sm text-[#718077]">{sighting.scientificName}</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="rounded-full px-2 py-1 text-2xl leading-none text-[#718077] hover:bg-[#eef4ed] hover:text-[#315b47]">×</button>
            </div>

            <dl className="mt-6 space-y-4 text-sm">
              <InfoField label="Taxonomy"><p>Family: {sighting.family}</p><p>eBird common name: {sighting.commonName}</p></InfoField>
              <InfoField label="Observation"><p>{displayDate(sighting)}</p><p className="text-xs text-[#718077]">Timezone: {sighting.timezone ?? 'Not recorded'}</p><p className="text-xs text-[#718077]">Stored UTC time: {sighting.observedAt ?? 'Not recorded'}</p><p className="text-xs text-[#718077]">Birds observed: {sighting.count}</p></InfoField>
              <InfoField label="Photo">{sighting.photoUrl ? <a href={sighting.photoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#315b47] underline underline-offset-2 hover:text-[#203c2d]">Open photo link<span aria-hidden="true">↗</span></a> : <p>No photo link provided.</p>}</InfoField>
              <InfoField label="Notes"><p>{sighting.notes || 'No notes recorded.'}</p></InfoField>
              <InfoField label="Tags"><div className="flex flex-wrap gap-2">{sighting.tags.length ? sighting.tags.map((tag) => <span key={tag} className="rounded-full bg-[#eef4ed] px-2.5 py-1 text-xs text-[#315b47]">{tag}</span>) : <span>No tags recorded.</span>}</div></InfoField>
              <InfoField label="Weather"><p><span role="img" aria-label={weatherIcon(sighting.weather.weatherCode).label}>{weatherIcon(sighting.weather.weatherCode).icon}</span> {formatNumber(sighting.weather.temp)}°F · {weatherIcon(sighting.weather.weatherCode).label}</p><p>Humidity: {formatNumber(sighting.weather.humidity)}% · Wind: {formatNumber(sighting.weather.windSpeed)} mph {windDirectionLabel(sighting.weather.windDirection)}</p><p>Cloud cover: {formatNumber(sighting.weather.cloudCover)}%</p></InfoField>
              <InfoField label="Location and source"><p>{sighting.weather.latitude.toFixed(4)}, {sighting.weather.longitude.toFixed(4)}</p><p>Weather source: {sighting.weather.source}</p><p className="break-all text-xs text-[#718077]">Record ID: {String(sighting.id)}</p></InfoField>
            </dl>

            <details className="mt-6 border-t border-[#e4e8df] pt-5">
              <summary className="cursor-pointer text-sm font-semibold text-[#315b47]">Edit sighting</summary>
              <form action={async (formData) => {
                const result = await updateBirdEntry(formData);
                setMessage(result.success ? 'Saved' : 'Could not save');
                if (result.success) {
                  router.refresh();
                }
              }} className="mt-4 rounded-xl bg-[#f5f7f1] p-4">
                <input type="hidden" name="id" value={String(sighting.id)} />
                <label className="block text-xs font-medium">Birds observed<input name="count" type="number" min="1" defaultValue={sighting.count} className="mt-1 w-full rounded-lg border border-[#cfd9cf] bg-white px-2 py-1 text-sm" /></label>
                <label className="mt-3 block text-xs font-medium">Field notes<textarea name="notes" defaultValue={sighting.notes ?? ''} rows={2} className="mt-1 w-full rounded-lg border border-[#cfd9cf] bg-white px-2 py-1 text-sm" /></label>
                <label className="mt-3 block text-xs font-medium">Photo URL<span className="ml-1 font-normal text-[#718077]">(optional)</span><input name="photoUrl" type="url" defaultValue={sighting.photoUrl ?? ''} placeholder="https://…" className="mt-1 w-full rounded-lg border border-[#cfd9cf] bg-white px-2 py-1 text-sm" /></label>
                <fieldset className="mt-3"><legend className="text-xs font-medium">Tags</legend><div className="mt-1 grid grid-cols-2 gap-1">{tagOptions.map((tag) => <label key={tag} className="flex items-center gap-1 text-xs"><input type="checkbox" name="tags" value={tag} defaultChecked={sighting.tags.includes(tag)} />{tag}</label>)}</div></fieldset>
                <button type="submit" className="mt-4 rounded-full bg-[#315b47] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#203c2d]">Save changes</button>
                {message && <p className="mt-2 text-xs text-[#53635a]" aria-live="polite">{message}</p>}
              </form>
            </details>
            <form action={deleteBirdEntry} onSubmit={(event) => { if (!window.confirm('Delete this sighting?')) event.preventDefault(); }} className="mt-4">
              <input type="hidden" name="id" value={String(sighting.id)} />
              <button type="submit" className="rounded-full border border-[#d9b8ae] px-4 py-2 text-sm font-medium text-[#914f43] hover:bg-[#fff0ed]">Delete sighting</button>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}

function InfoField({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="text-xs font-bold uppercase tracking-wider text-[#718077]">{label}</dt><dd className="mt-1 text-[#26352e]">{children}</dd></div>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-[#e4e8df] bg-white p-3"><p className="text-xs text-[#718077]">{label}</p><p className="mt-1 font-medium text-[#315b47]">{value}</p></div>;
}

function TrendBars({ title, labels, values }: { title: string; labels: string[]; values: number[] }) {
  const maximum = Math.max(...values, 1);
  return <div><p className="mb-2 text-sm font-medium">{title}</p><div className="flex h-28 items-end gap-1">{values.map((value, index) => <div key={labels[index]} className="group relative flex h-full flex-1 flex-col justify-end"><div role="img" aria-label={labels[index] + ': ' + value + ' birds'} title={labels[index] + ': ' + value} className="w-full rounded-t bg-[#7fa287] transition group-hover:bg-[#315b47] group-focus-within:bg-[#315b47]" style={{ height: (value / maximum) * 100 + '%' }} /><span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 rounded bg-[#203c2d] px-2 py-1 text-[10px] whitespace-nowrap text-white opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">{value} birds</span><span className="mt-1 truncate text-center text-[9px] text-[#718077]">{labels[index]}</span></div>)}</div></div>;
}
