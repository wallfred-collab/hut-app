'use client';

import type { AvailabilityResult } from '@/lib/types';
import HutCard from './HutCard';

interface HutResultsProps {
  results: AvailabilityResult[];
  progress: { checked: number; total: number } | null;
  isSearching: boolean;
  filterStatus: string;
  filterName: string;
  onFilterStatus: (v: string) => void;
  onFilterName: (v: string) => void;
}

const STATUS_ORDER: Record<string, number> = {
  available: 0,
  limited: 1,
  full: 2,
  closed: 3,
  out_of_range: 4,
  unknown: 5,
  error: 6,
};

export default function HutResults({
  results,
  progress,
  isSearching,
  filterStatus,
  filterName,
  onFilterStatus,
  onFilterName,
}: HutResultsProps) {
  if (results.length === 0 && !isSearching) return null;

  const filtered = results
    .filter((r) => {
      if (filterStatus && filterStatus !== 'all' && r.status !== filterStatus) return false;
      if (filterName && !r.hutName.toLowerCase().includes(filterName.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9));

  const availableCount = results.filter((r) => r.status === 'available').length;
  const limitedCount = results.filter((r) => r.status === 'limited').length;

  return (
    <div className="flex flex-col gap-4">
      {/* Progress bar */}
      {progress && (
        <div className="bg-white rounded-xl shadow-sm p-4">
          <div className="flex justify-between text-sm text-slate-600 mb-2">
            <span>
              {isSearching ? 'Checking huts…' : 'Done'} — {progress.checked} / {progress.total}
            </span>
            <span>
              {availableCount} available &nbsp;·&nbsp; {limitedCount} limited
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="h-2 bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${(progress.checked / Math.max(progress.total, 1)) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Filters */}
      {results.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Filter by name…"
            value={filterName}
            onChange={(e) => onFilterName(e.target.value)}
            className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <select
            value={filterStatus}
            onChange={(e) => onFilterStatus(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white"
          >
            <option value="all">All statuses</option>
            <option value="available">Available</option>
            <option value="limited">Limited</option>
            <option value="full">Full</option>
            <option value="closed">Closed</option>
            <option value="out_of_range">Too far ahead</option>
            <option value="unknown">Unknown</option>
            <option value="error">Error</option>
          </select>
        </div>
      )}

      {/* Result count */}
      {filtered.length > 0 && (
        <p className="text-sm text-slate-500">
          Showing {filtered.length} of {results.length} huts
        </p>
      )}

      {/* Cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 results-scroll">
        {filtered.map((r) => (
          <HutCard key={r.hutId} result={r} />
        ))}
      </div>

      {filtered.length === 0 && results.length > 0 && (
        <p className="text-center text-slate-400 py-8">No huts match your filter.</p>
      )}
    </div>
  );
}
