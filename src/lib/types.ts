export interface Hut {
  id: number;
  name: string;
  active: boolean;
}

export interface HutIndex {
  ts: string;
  huts: Hut[];
}

/** Per-day entry returned by /api/v1/reservation/getHutAvailability */
export interface DayAvailability {
  /** null when hut is CLOSED */
  freeBeds: number | null;
  totalSleepingPlaces: number;
  hutStatus: 'SERVICED' | 'UNSERVICED' | string;
  /** ISO date string, e.g. "2026-07-15T00:00:00Z" */
  date: string;
  /** DD.MM.YYYY formatted date */
  dateFormatted: string;
  /** Availability bucket from the API */
  percentage: 'AVAILABLE' | 'NEARLY FULL' | 'FULL' | 'CLOSED';
  /** beds free per internal category ID */
  freeBedsPerCategory: Record<string, number>;
}

export type AvailabilityStatus =
  | 'available'
  | 'limited'
  | 'full'
  | 'closed'
  | 'out_of_range'
  | 'error'
  | 'unknown';

export interface AvailabilityResult {
  hutId: number;
  hutName: string;
  status: AvailabilityStatus;
  /** Minimum free beds across all requested nights */
  freeBeds: number;
  /** Total sleeping places in the hut */
  totalBeds: number;
  /** Per-night breakdown (empty on error/unknown) */
  nights: DayAvailability[];
  bookingUrl: string;
  error?: string;
}

export interface SearchParams {
  /** ISO date string YYYY-MM-DD (arrival night) */
  date: string;
  /** Number of nights to stay (≥ 1) */
  nights: number;
  persons: number;
}
