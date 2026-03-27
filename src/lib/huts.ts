import type { Hut, HutIndex } from './types';

const COMMUNITY_API_URL = 'https://sedlatschek.github.io/dav-hut-extractor/huts/index.json';

let cachedHuts: Hut[] | null = null;
let cacheTime: number = 0;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Fetches the list of all huts from the community DAV hut extractor.
 * Results are cached for 24 hours.
 */
export async function fetchHuts(): Promise<Hut[]> {
  const now = Date.now();
  if (cachedHuts && now - cacheTime < CACHE_TTL_MS) {
    return cachedHuts;
  }

  const response = await fetch(COMMUNITY_API_URL, {
    next: { revalidate: 86400 }, // Next.js cache: 24h
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch hut list: ${response.status}`);
  }

  const data: HutIndex = await response.json();
  cachedHuts = data.huts;
  cacheTime = now;
  return data.huts;
}

/**
 * Returns only the active huts.
 */
export async function fetchActiveHuts(): Promise<Hut[]> {
  const huts = await fetchHuts();
  return huts.filter((h) => h.active);
}

/**
 * Formats a YYYY-MM-DD date string to the DD.MM.YYYY format expected by
 * the alpsonline / hut-reservation.org selectDate API.
 */
export function formatDateForApi(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${day}.${month}.${year}`;
}

/**
 * Returns the public booking URL for a specific hut.
 */
export function getBookingUrl(hutId: number): string {
  return `https://www.hut-reservation.org/reservation/book-hut/${hutId}/wizard`;
}
