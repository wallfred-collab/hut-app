import { NextRequest } from 'next/server';
import { fetchActiveHuts } from '@/lib/huts';
import { checkHutAvailability } from '@/lib/availability';
import type { AvailabilityResult } from '@/lib/types';

/**
 * GET /api/availability?date=YYYY-MM-DD&nights=N&persons=N&hutIds=1,2,3
 *
 * Streams availability results as Server-Sent Events (SSE).
 *
 * Event shapes:
 *   { type: "result",   payload: AvailabilityResult }
 *   { type: "progress", checked: number, total: number }
 *   { type: "done" }
 *   { type: "error",    message: string }
 */
export const dynamic = 'force-dynamic';

// Concurrent hut requests
const CONCURRENCY = 10;

/** Returns an array of YYYY-MM-DD strings for each night of the stay. */
function buildDateRange(startDate: string, nights: number): string[] {
  const dates: string[] = [];
  const base = new Date(startDate + 'T12:00:00Z'); // noon UTC to avoid DST edge cases
  for (let i = 0; i < nights; i++) {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + i);
    dates.push(d.toISOString().split('T')[0]);
  }
  return dates;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date');
  const personsStr = searchParams.get('persons');
  const nightsStr = searchParams.get('nights') ?? '1';
  const hutIdsStr = searchParams.get('hutIds');

  if (!date || !personsStr) {
    return new Response('Missing required params: date, persons', { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return new Response('Invalid date format, expected YYYY-MM-DD', { status: 400 });
  }

  const persons = parseInt(personsStr, 10);
  const nights = Math.max(1, Math.min(14, parseInt(nightsStr, 10) || 1));

  if (isNaN(persons) || persons < 1) {
    return new Response('Invalid persons value', { status: 400 });
  }

  const dates = buildDateRange(date, nights);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      function send(obj: object) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      }

      try {
        let huts = await fetchActiveHuts();

        if (hutIdsStr) {
          const ids = new Set(hutIdsStr.split(',').map(Number).filter(Boolean));
          huts = huts.filter((h) => ids.has(h.id));
        }

        const total = huts.length;
        let checked = 0;

        for (let i = 0; i < huts.length; i += CONCURRENCY) {
          const batch = huts.slice(i, i + CONCURRENCY);

          const results: AvailabilityResult[] = await Promise.all(
            batch.map((hut) => checkHutAvailability(hut.id, hut.name, dates, persons)),
          );

          for (const result of results) {
            send({ type: 'result', payload: result });
            checked++;
          }

          send({ type: 'progress', checked, total });
        }

        send({ type: 'done' });
      } catch (err) {
        send({ type: 'error', message: err instanceof Error ? err.message : String(err) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
