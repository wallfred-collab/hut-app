import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'DAV Hut Finder',
  description: 'Find available DAV / Alpine Club huts for your chosen date and group size.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 min-h-screen">{children}</body>
    </html>
  );
}
