import { NextResponse } from 'next/server';
import { searchEBirdTaxa } from '../../ebird';

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('q') ?? '';
  if (query.trim().length > 80) {
    return NextResponse.json({ error: 'Search query is too long.' }, { status: 400 });
  }

  try {
    const taxa = await searchEBirdTaxa(query);

    return NextResponse.json(
      taxa.map((taxon) => ({
        commonName: taxon.comName,
        scientificName: taxon.sciName,
        family: taxon.familySciName ?? '',
      })),
    );
  } catch (error) {
    console.error('Unable to search eBird taxonomy:', error);
    return NextResponse.json(
      { error: 'Bird suggestions are temporarily unavailable.' },
      { status: 503 },
    );
  }
}
