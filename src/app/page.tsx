'use client';

import { useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import SearchForm from '@/components/SearchForm';
import HutResults from '@/components/HutResults';
import type { AvailabilityResult } from '@/lib/types';

interface SSEMessage {
  type: 'result' | 'progress' | 'done' | 'error';
  payload?: AvailabilityResult;
  checked?: number;
  total?: number;
  message?: string;
}

export default function HomePage() {
  const router = useRouter();
  const [results, setResults] = useState<AvailabilityResult[]>([]);
  const [progress, setProgress] = useState<{ checked: number; total: number } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterName, setFilterName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const handleSearch = useCallback((date: string, nights: number, persons: number) => {
    // Abort any in-progress search
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setResults([]);
    setProgress(null);
    setIsSearching(true);
    setErrorMsg(null);
    setFilterName('');
    setFilterStatus('all');

    const url = `/api/availability?date=${date}&nights=${nights}&persons=${persons}`;

    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok || !res.body) throw new Error(`Server error: ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        function processChunk({ done, value }: ReadableStreamReadResult<Uint8Array>): Promise<void> {
          if (done) {
            setIsSearching(false);
            return Promise.resolve();
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            try {
              const msg: SSEMessage = JSON.parse(trimmed.slice(5).trim());
              if (msg.type === 'result' && msg.payload) {
                setResults((prev) => [...prev, msg.payload!]);
              } else if (msg.type === 'progress') {
                setProgress({ checked: msg.checked!, total: msg.total! });
              } else if (msg.type === 'done') {
                setIsSearching(false);
              } else if (msg.type === 'error') {
                setErrorMsg(msg.message ?? 'Unknown error');
                setIsSearching(false);
              }
            } catch {
              // ignore malformed SSE lines
            }
          }
          return reader.read().then(processChunk);
        }

        return reader.read().then(processChunk);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setErrorMsg(err.message);
        }
        setIsSearching(false);
      });
  }, []);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    setIsSearching(false);
  }, []);

  const handleLogout = useCallback(async () => {
    await fetch('/api/auth', { method: 'DELETE' });
    router.push('/login');
  }, [router]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 flex flex-col gap-8">
      {/* Header */}
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-3xl">⛰️</span>
            <h1 className="text-2xl font-bold text-slate-800">DAV Hut Finder</h1>
          </div>
          <button
            onClick={handleLogout}
            className="text-xs text-slate-400 hover:text-slate-600 transition-colors px-2 py-1 rounded hover:bg-slate-100"
          >
            Sign out
          </button>
        </div>
        <p className="text-slate-500 text-sm">
          Check availability across all Alpine Club huts (DAV / ÖAV / SAC / AVS) for a specific
          date and group size. Results link directly to{' '}
          <a
            href="https://www.hut-reservation.org"
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-600 hover:underline"
          >
            hut-reservation.org
          </a>{' '}
          for booking.
        </p>
      </header>

      {/* Search form */}
      <SearchForm onSearch={handleSearch} isSearching={isSearching} onStop={handleStop} />

      {/* Info banner */}
      {!isSearching && results.length === 0 && !errorMsg && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
          <strong>How it works:</strong> The app contacts each hut&apos;s booking page on
          hut-reservation.org and attempts to read the availability calendar. Because the
          official API is login-protected, some huts may show <em>Unknown</em> status — click
          &ldquo;Book on hut-reservation.org&rdquo; to check those manually. Huts with a{' '}
          <span className="font-semibold text-emerald-700">green</span> badge have enough free
          beds for your group.
        </div>
      )}

      {/* Error */}
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      {/* Results */}
      <HutResults
        results={results}
        progress={progress}
        isSearching={isSearching}
        filterStatus={filterStatus}
        filterName={filterName}
        onFilterStatus={setFilterStatus}
        onFilterName={setFilterName}
      />

      {/* Footer */}
      <footer className="text-xs text-slate-400 text-center pt-4 border-t border-slate-100">
        Hut data from{' '}
        <a
          href="https://sedlatschek.github.io/dav-hut-extractor/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          dav-hut-extractor
        </a>
        . Booking powered by{' '}
        <a
          href="https://www.hut-reservation.org"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          hut-reservation.org
        </a>
        .{' '}
        <a href="/docs.html" className="underline">
          Documentation
        </a>
      </footer>
    </div>
  );
}
