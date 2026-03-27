/**
 * Availability checker using the official hut-reservation.org REST API.
 *
 * Auth flow (no user login required for reading availability):
 *  1. GET /api/v1/csrf  → CSRF token (JSON) + XSRF-TOKEN cookie (Set-Cookie)
 *  2. GET /api/v1/reservation/getHutAvailability?hutId={id}&step=WIZARD
 *     with headers:
 *       Cookie: XSRF-TOKEN=<uuid from Set-Cookie>
 *       X-XSRF-TOKEN: <token from JSON>
 *     → Array of DayAvailability for the next ~30 days
 */

import type { AvailabilityResult, AvailabilityStatus, DayAvailability } from './types';
import { getBookingUrl } from './huts';

const BASE_URL = 'https://www.hut-reservation.org';
const CSRF_ENDPOINT = `${BASE_URL}/api/v1/csrf`;
const AVAIL_ENDPOINT = `${BASE_URL}/api/v1/reservation/getHutAvailability`;

const REQUEST_TIMEOUT_MS = 15_000;

// ---------------------------------------------------------------------------
// CSRF session — cached per process, refreshed every 25 minutes
// ---------------------------------------------------------------------------

interface CsrfSession {
  /** Value for X-XSRF-TOKEN request header */
  headerToken: string;
  /** Value for Cookie request header (XSRF-TOKEN=<uuid>) */
  cookieValue: string;
  expiresAt: number;
}

// Use global to survive Next.js hot-module-replacement in dev
declare global {
  // eslint-disable-next-line no-var
  var __hutCsrfSession: CsrfSession | undefined;
}

async function getCsrfSession(): Promise<CsrfSession> {
  const now = Date.now();
  if (global.__hutCsrfSession && now < global.__hutCsrfSession.expiresAt) {
    return global.__hutCsrfSession;
  }
  return refreshCsrfSession();
}

async function refreshCsrfSession(): Promise<CsrfSession> {
  const response = await fetchWithTimeout(CSRF_ENDPOINT, {}, REQUEST_TIMEOUT_MS);
  if (!response.ok) throw new Error(`CSRF fetch failed: ${response.status}`);

  const data = (await response.json()) as { token: string };

  // Extract the XSRF-TOKEN UUID from Set-Cookie
  const setCookies = response.headers.getSetCookie?.() ?? [];
  let cookieValue = '';
  for (const raw of setCookies) {
    const match = raw.match(/XSRF-TOKEN=([^;]+)/);
    if (match) {
      cookieValue = `XSRF-TOKEN=${match[1]}`;
      break;
    }
  }

  const session: CsrfSession = {
    headerToken: data.token,
    cookieValue,
    expiresAt: Date.now() + 25 * 60 * 1000, // 25 min
  };
  global.__hutCsrfSession = session;
  return session;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Checks a single hut's availability across all requested nights.
 *
 * @param hutId   - Numeric hut ID
 * @param hutName - Display name (from hut index)
 * @param dates   - Array of YYYY-MM-DD strings (one per night)
 * @param persons - Minimum free beds required on each night
 */
export async function checkHutAvailability(
  hutId: number,
  hutName: string,
  dates: string[],
  persons: number,
): Promise<AvailabilityResult> {
  const bookingUrl = getBookingUrl(hutId);
  try {
    return await doCheck(hutId, hutName, bookingUrl, dates, persons, false);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { hutId, hutName, status: 'error', freeBeds: 0, totalBeds: 0, nights: [], bookingUrl, error: msg };
  }
}

async function doCheck(
  hutId: number,
  hutName: string,
  bookingUrl: string,
  dates: string[],
  persons: number,
  isRetry: boolean,
): Promise<AvailabilityResult> {
  const session = await getCsrfSession();

  const url = `${AVAIL_ENDPOINT}?hutId=${hutId}&step=WIZARD`;
  const response = await fetchWithTimeout(
    url,
    {
      headers: {
        'X-XSRF-TOKEN': session.headerToken,
        Cookie: session.cookieValue,
        Accept: 'application/json',
        'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
      },
    },
    REQUEST_TIMEOUT_MS,
  );

  // If CSRF session expired, refresh once and retry
  if ((response.status === 401 || response.status === 403) && !isRetry) {
    global.__hutCsrfSession = undefined;
    return doCheck(hutId, hutName, bookingUrl, dates, persons, true);
  }

  if (!response.ok) {
    return {
      hutId, hutName, status: 'error', freeBeds: 0, totalBeds: 0, nights: [], bookingUrl,
      error: `API returned ${response.status}`,
    };
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return { hutId, hutName, status: 'unknown', freeBeds: 0, totalBeds: 0, nights: [], bookingUrl };
  }

  const data = (await response.json()) as DayAvailability[];
  return parseResponse(hutId, hutName, bookingUrl, dates, persons, data);
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

function parseResponse(
  hutId: number,
  hutName: string,
  bookingUrl: string,
  dates: string[],
  persons: number,
  data: DayAvailability[],
): AvailabilityResult {
  if (!Array.isArray(data) || data.length === 0) {
    return { hutId, hutName, status: 'unknown', freeBeds: 0, totalBeds: 0, nights: [], bookingUrl };
  }

  const totalBeds = data[0]?.totalSleepingPlaces ?? 0;

  // Match each requested date to a response entry.
  // The API date field is like "2026-07-15T00:00:00Z"; strip to date part.
  const dayMap = new Map<string, DayAvailability>();
  for (const entry of data) {
    const dateKey = entry.date?.split('T')[0] ?? '';
    if (dateKey) dayMap.set(dateKey, entry);
  }

  const requestedNights: DayAvailability[] = [];
  let hasOutOfRange = false;

  for (const date of dates) {
    const entry = dayMap.get(date);
    if (entry) {
      requestedNights.push(entry);
    } else {
      hasOutOfRange = true;
    }
  }

  // If none of the requested dates are in the API response window (~30 days)
  if (requestedNights.length === 0) {
    return { hutId, hutName, status: 'out_of_range', freeBeds: 0, totalBeds, nights: [], bookingUrl };
  }

  // Determine overall status (worst across all available nights)
  const status = deriveStatus(requestedNights, persons, hasOutOfRange);
  // freeBeds is null for CLOSED huts — treat as 0
  const freeBeds = Math.min(...requestedNights.map((d) => d.freeBeds ?? 0));

  return { hutId, hutName, status, freeBeds, totalBeds, nights: requestedNights, bookingUrl };
}

function deriveStatus(
  nights: DayAvailability[],
  persons: number,
  someOutOfRange: boolean,
): AvailabilityStatus {
  if (nights.some((d) => d.percentage === 'CLOSED')) return 'closed';
  if (nights.some((d) => d.percentage === 'FULL' || (d.freeBeds ?? 0) < persons)) return 'full';

  if (someOutOfRange) {
    // We couldn't verify all nights — downgrade to limited
    return 'limited';
  }

  if (nights.some((d) => d.percentage === 'NEARLY FULL')) return 'limited';
  return 'available';
}

// ---------------------------------------------------------------------------
// Util
// ---------------------------------------------------------------------------

function fetchWithTimeout(url: string, options: RequestInit, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}
