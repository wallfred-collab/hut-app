'use client';

import type { AvailabilityResult, AvailabilityStatus } from '@/lib/types';

interface HutCardProps {
  result: AvailabilityResult;
}

const STATUS_CONFIG: Record<
  AvailabilityStatus,
  { bg: string; badge: string; dot: string; label: string }
> = {
  available: {
    bg: 'bg-emerald-50 border-emerald-200',
    badge: 'bg-emerald-100 text-emerald-700',
    dot: 'bg-emerald-500',
    label: 'Available',
  },
  limited: {
    bg: 'bg-amber-50 border-amber-200',
    badge: 'bg-amber-100 text-amber-700',
    dot: 'bg-amber-400',
    label: 'Limited',
  },
  full: {
    bg: 'bg-red-50 border-red-200',
    badge: 'bg-red-100 text-red-700',
    dot: 'bg-red-500',
    label: 'Full',
  },
  closed: {
    bg: 'bg-slate-100 border-slate-200',
    badge: 'bg-slate-200 text-slate-600',
    dot: 'bg-slate-400',
    label: 'Closed',
  },
  out_of_range: {
    bg: 'bg-blue-50 border-blue-200',
    badge: 'bg-blue-100 text-blue-600',
    dot: 'bg-blue-400',
    label: 'Too far ahead',
  },
  error: {
    bg: 'bg-slate-50 border-slate-200',
    badge: 'bg-slate-100 text-slate-500',
    dot: 'bg-slate-300',
    label: 'Error',
  },
  unknown: {
    bg: 'bg-slate-50 border-slate-200',
    badge: 'bg-slate-100 text-slate-500',
    dot: 'bg-slate-300',
    label: 'Unknown',
  },
};

function nightStatusDot(pct: string) {
  if (pct === 'AVAILABLE') return '🟢';
  if (pct === 'NEARLY FULL') return '🟡';
  if (pct === 'FULL') return '🔴';
  if (pct === 'CLOSED') return '⚫';
  return '⚪';
}

export default function HutCard({ result }: HutCardProps) {
  const cfg = STATUS_CONFIG[result.status];
  const multiNight = result.nights.length > 1;

  return (
    <div
      className={`border rounded-xl p-4 flex flex-col gap-2 transition-shadow hover:shadow-md ${cfg.bg}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`mt-1 w-2.5 h-2.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
          <h3 className="text-sm font-semibold text-slate-800 leading-snug">{result.hutName}</h3>
        </div>
        <span className={`flex-shrink-0 text-xs font-bold px-2 py-0.5 rounded-full ${cfg.badge}`}>
          {cfg.label}
        </span>
      </div>

      {/* Bed summary */}
      {result.status !== 'error' &&
        result.status !== 'unknown' &&
        result.status !== 'closed' &&
        result.status !== 'out_of_range' && (
          <p className="text-xs text-slate-600 pl-5">
            {result.freeBeds} / {result.totalBeds} beds free
            {multiNight && ' (minimum across all nights)'}
          </p>
        )}

      {/* Per-night breakdown (multi-night stays only) */}
      {multiNight && result.nights.length > 0 && (
        <ul className="pl-5 space-y-0.5">
          {result.nights.map((night) => (
            <li key={night.date} className="text-xs text-slate-500 flex justify-between gap-2">
              <span>
                {nightStatusDot(night.percentage)} {night.dateFormatted}
              </span>
              <span
                className={
                  (night.freeBeds ?? 0) === 0
                    ? 'text-red-500'
                    : night.percentage === 'NEARLY FULL'
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }
              >
                {night.percentage === 'CLOSED' ? 'closed' : `${night.freeBeds ?? 0} free`}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Out-of-range note */}
      {result.status === 'out_of_range' && (
        <p className="pl-5 text-xs text-blue-500 italic">
          Date is beyond the ~30-day booking window. Check the booking page directly.
        </p>
      )}

      {/* Error note */}
      {result.status === 'error' && result.error && (
        <p className="pl-5 text-xs text-slate-400 italic">{result.error}</p>
      )}

      {/* Unknown note */}
      {result.status === 'unknown' && (
        <p className="pl-5 text-xs text-slate-400 italic">
          Unexpected API response — check the booking page.
        </p>
      )}

      {/* Book link */}
      <div className="pl-5 pt-1">
        <a
          href={result.bookingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-xs font-semibold text-emerald-700 hover:text-emerald-900 underline underline-offset-2"
        >
          Book on hut-reservation.org →
        </a>
      </div>
    </div>
  );
}
