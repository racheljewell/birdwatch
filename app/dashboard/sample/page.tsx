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
              className="rounded-full border border-[#cfd9cf] px-5 py-3 text-sm font-medium text-[#315b47] transition hover:bg-[#eef4ed]"
            >
              Your dashboard
            </Link>
            <Link
              href="/"
              className="rounded-full bg-[#315b47] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#264936]"
            >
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
