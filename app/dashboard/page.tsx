import Link from 'next/link';
import { connection } from 'next/server';
import { getData } from '../../lib/storage';
import { formatDateTimeLocal, getConfiguredTimezone } from '../../lib/time';
import Dashboard from './dashboard';

export const instant = false;

export default async function DashboardPage() {
  await connection();
  const sightings = await getData();

  return (
    <main className="min-h-screen bg-[#f3eee4] px-8 py-10 font-sans text-[#26352e] lg:px-12">
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#6f8b77]">
              Field notes
            </p>
            <h1 className="font-display text-5xl tracking-tight text-[#203c2d]">
              Birdwatch dashboard
            </h1>
            <p className="mt-3 max-w-2xl text-[#718077]">
              Patterns across your sightings.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-full bg-[#315b47] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#264936]"
          >
            Log a sighting
          </Link>
        </header>
        <Dashboard
          sightings={sightings}
          today={formatDateTimeLocal(new Date(), getConfiguredTimezone()).slice(0, 10)}
          initialMonth={formatDateTimeLocal(new Date(), getConfiguredTimezone()).slice(0, 7)}
        />
        <footer className="border-t border-[#ded5c5] pt-5 text-xs leading-5 text-[#718077]">
          Bird taxonomy by the Cornell Lab of Ornithology via eBird. Weather data by Open-Meteo.com.
        </footer>
      </div>
    </main>
  );
}
