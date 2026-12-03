import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#faf8f4] text-[#181917] flex items-center justify-center p-6">
      <div className="max-w-[460px] w-full bg-white border border-[#e6e1d8] rounded-[16px] p-8 space-y-4 atlas-shadow-card">
        <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#7d8179]">
          ARCHIVAL INDEX // 404
        </p>
        <h1 className="font-display text-[24px] font-semibold text-[#181917]">
          Page not found
        </h1>
        <p className="text-[14px] leading-[1.6] text-[#525650]">
          The dossier or route you requested could not be found in the Coimbatore perimeter index.
        </p>
        <Link
          href="/"
          className="inline-flex h-[42px] px-5 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] text-[13px] font-semibold items-center no-underline transition-colors"
        >
          Return to Atlas Map
        </Link>
      </div>
    </main>
  );
}
