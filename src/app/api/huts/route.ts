import { NextResponse } from 'next/server';
import { fetchActiveHuts } from '@/lib/huts';

/**
 * GET /api/huts
 * Returns the list of all active huts from the community extractor.
 */
export async function GET() {
  try {
    const huts = await fetchActiveHuts();
    return NextResponse.json({ huts });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
