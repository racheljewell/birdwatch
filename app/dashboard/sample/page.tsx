import Link from 'next/link';
import { sightingsSchema } from '../../../lib/schemas';
import sampleData from '../../../sample.json';
import Dashboard from '../dashboard';

export default function SampleDashboardPage() {
  const sightings = sightingsSchema.parse(sampleData);
  const latestSampleDate = sightings.reduce(
    (latest, sighting) => sighting.timestamp > latest ? sighting.timestamp : latest,
    sightings[0]?.timestamp ?? new Date().toISOString(),
  );

  return (
    <main className="min-h-screen bg-[#f3eee4] px-8 py-10 font-sans text-[#26352e] lg:px-12">
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#6f8b77]">
              Sample data
            </p>
            <h1 className="font-display text-5xl tracking-tight text-[#203c2d]">
              Sample dashboard
            </h1>
            <p className="mt-3 max-w-2xl text-[#718077]">
              An illustrative full-year view using sample sightings.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[#315b47] bg-[#eef4ed] px-5 py-3 text-sm font-semibold text-[#315b47] transition hover:bg-[#dce8dd] focus:outline-none focus:ring-2 focus:ring-[#9fbea5] focus:ring-offset-2"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <path d="M3 3v18h18" />
                <path d="m7 16 4-5 3 3 5-7" />
              </svg>
              Your dashboard
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl bg-[#315b47] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#264936] focus:outline-none focus:ring-2 focus:ring-[#9fbea5] focus:ring-offset-2"
            >
              <span aria-hidden="true">+</span>
              Log a sighting
            </Link>
          </div>
        </header>
        <Dashboard
          sightings={sightings}
          today={latestSampleDate.slice(0, 10)}
          initialMonth={latestSampleDate.slice(0, 7)}
          editable={false}
        />
      </div>
    </main>
  );
}
