import EntryForm from './entryForm';
import { connection } from 'next/server';
import { formatDateTimeLocal, getConfiguredTimezone } from '../lib/time';
import Link from 'next/link';
import { getData } from '../lib/storage';

export const instant = false;

export default async function Home() {
  await connection();
  const timezone = getConfiguredTimezone();
  const today = formatDateTimeLocal(new Date(), timezone).slice(0, 10);
  const todaySightings = await getData();
  const todayBirds = [...todaySightings
    .filter((sighting) => sighting.timestamp.startsWith(today))
    .reduce((birds, sighting) => {
      birds.set(sighting.commonName, (birds.get(sighting.commonName) ?? 0) + sighting.count);
      return birds;
    }, new Map<string, number>())]
    .map(([commonName, count]) => ({ commonName, count }))
    .sort((first, second) => first.commonName.localeCompare(second.commonName));

  return (
    <main className="min-h-screen bg-[#f3eee4] px-5 py-10 font-sans text-[#26352e] sm:px-8 sm:py-16">
      <div className="mx-auto flex max-w-xl flex-col gap-8 rounded-[2rem] border border-[#cfc4b2] bg-[#fffdf8] p-6 shadow-[0_20px_60px_rgba(93,72,43,0.1)] sm:p-10">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#315b47] text-white shadow-sm">
            <svg
              aria-hidden="true"
              className="h-8 w-8"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M7 18L24 7L41 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M12 17V40H36V17" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
              <circle cx="24" cy="27" r="5" fill="#315B47" />
              <path d="M18 35H30" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              <path d="M20 40V44M28 40V44" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#6f8b77]">
              Field notes
            </p>
            <h1 className="font-display text-4xl leading-none tracking-tight text-[#203c2d] sm:text-5xl">
              Log a bird sighting
            </h1>
          </div>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex self-start items-center gap-2 rounded-xl border-2 border-[#315b47] bg-[#eef4ed] px-4 py-2.5 text-sm font-semibold text-[#315b47] shadow-sm transition hover:bg-[#dce8dd] focus:outline-none focus:ring-2 focus:ring-[#9fbea5] focus:ring-offset-2"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
            <path d="M3 3v18h18" />
            <path d="m7 16 4-5 3 3 5-7" />
          </svg>
          View dashboard
        </Link>
        <EntryForm
          initialTimestamp={formatDateTimeLocal(new Date(), timezone)}
          timezone={timezone}
          todayBirds={todayBirds}
        />
        <p className="border-t border-[#e4e8df] pt-5 text-xs leading-5 text-[#718077]">
          Bird taxonomy by{' '}
          <a
            href="https://www.birds.cornell.edu/home/"
            className="underline underline-offset-2 hover:text-zinc-700"
            target="_blank"
            rel="noreferrer"
          >
            the Cornell Lab of Ornithology
          </a>{' '}
          via eBird. Weather data by{' '}
          <a
            href="https://open-meteo.com/"
            className="underline underline-offset-2 hover:text-zinc-700"
            target="_blank"
            rel="noreferrer"
          >
            Open-Meteo.com
          </a>
          .
        </p>
        <Link
          href="/dashboard/sample"
          className="self-center text-xs text-[#718077] underline underline-offset-2 transition hover:text-[#315b47]"
        >
          View sample dashboard
        </Link>
      </div>
    </main>
  );
}
