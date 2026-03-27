'use client';

import { useState } from 'react';

interface SearchFormProps {
  onSearch: (date: string, nights: number, persons: number) => void;
  isSearching: boolean;
  onStop: () => void;
}

export default function SearchForm({ onSearch, isSearching, onStop }: SearchFormProps) {
  const defaultDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];

  const [date, setDate] = useState(defaultDate);
  const [nights, setNights] = useState(1);
  const [persons, setPersons] = useState(2);

  const today = new Date().toISOString().split('T')[0];

  // Compute end date for display
  const endDate = (() => {
    const d = new Date(date + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + nights);
    return d.toISOString().split('T')[0];
  })();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSearch(date, nights, persons);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl shadow-md p-6 flex flex-col gap-4"
    >
      <div className="flex flex-col sm:flex-row gap-4 items-end">
        {/* Arrival date */}
        <div className="flex-1 flex flex-col gap-1">
          <label htmlFor="date" className="text-sm font-semibold text-slate-600">
            Arrival date
          </label>
          <input
            id="date"
            type="date"
            required
            min={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Number of nights */}
        <div className="w-36 flex flex-col gap-1">
          <label htmlFor="nights" className="text-sm font-semibold text-slate-600">
            Nights
          </label>
          <input
            id="nights"
            type="number"
            required
            min={1}
            max={14}
            value={nights}
            onChange={(e) => setNights(Math.max(1, Math.min(14, Number(e.target.value))))}
            className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Group size */}
        <div className="w-36 flex flex-col gap-1">
          <label htmlFor="persons" className="text-sm font-semibold text-slate-600">
            Group size
          </label>
          <input
            id="persons"
            type="number"
            required
            min={1}
            max={50}
            value={persons}
            onChange={(e) => setPersons(Number(e.target.value))}
            className="border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Action button */}
        {isSearching ? (
          <button
            type="button"
            onClick={onStop}
            className="h-10 px-6 rounded-lg bg-red-500 hover:bg-red-600 text-white font-semibold transition-colors"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            className="h-10 px-6 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors"
          >
            Search
          </button>
        )}
      </div>

      {/* Date range summary */}
      <p className="text-xs text-slate-400">
        Checking{' '}
        <span className="font-medium text-slate-600">
          {nights} night{nights !== 1 ? 's' : ''}
        </span>{' '}
        ·{' '}
        <span className="font-medium text-slate-600">
          {new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', {
            day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
          })}
        </span>
        {' '}→{' '}
        <span className="font-medium text-slate-600">
          {new Date(endDate + 'T12:00:00Z').toLocaleDateString('en-GB', {
            day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
          })}
        </span>
        {' '}for{' '}
        <span className="font-medium text-slate-600">
          {persons} person{persons !== 1 ? 's' : ''}
        </span>
      </p>
    </form>
  );
}
