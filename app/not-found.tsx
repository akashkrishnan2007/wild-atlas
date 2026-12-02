import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#fcf9f5] text-[#1c1c1a] flex items-center justify-center p-6">
      <div className="max-w-[460px] w-full bg-white border border-[#e5e2de] rounded-[8px] p-8 space-y-4 shadow-sm">
        <p className="font-mono text-[11px] uppercase tracking-[0.8px] text-[#5c5f5a]">
          ARCHIVAL INDEX // 404
        </p>
        <h1 className="text-[22px] font-semibold text-[#1c1c1a]">
          Page not found
        </h1>
        <p className="text-[14px] text-[#5c5f5a]">
          The dossier or route you requested could not be found in the Coimbatore perimeter index.
        </p>
        <Link
          href="/"
          className="inline-flex h-[40px] px-4 rounded-[4px] bg-[#003729] hover:bg-[#1e4e3f] text-[#fcf9f5] text-[12px] font-semibold uppercase tracking-[0.6px] items-center no-underline"
        >
          Return to Atlas Map
        </Link>
      </div>
    </main>
  );
}
