'use client';

import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { useAppStore } from '@/lib/store';

export default function MethodPage() {
  const { language } = useAppStore();

  return (
    <AppShell activeNav="method">
      <div className="atlas-container py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 4 Columns: Sticky Archival Sidebar */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-[76px]">
            <div className="bg-white border border-[#e5e2de] rounded-[6px] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase text-[#5c5f5a]">
                  DOSSIER PROTOCOL
                </span>
                <span className="bg-[#bbedd9] text-[#003729] px-2 py-0.5 rounded-[2px] font-mono text-[10px] font-bold">
                  AUDITED 2026
                </span>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-[#5c5f5a]">PERIMETER COVERAGE</p>
                <p className="text-[15px] font-semibold text-[#1c1c1a] mt-0.5">
                  Coimbatore &amp; Western Ghats (60 km)
                </p>
                <p className="font-tamil text-[13px] text-[#5c5f5a] mt-0.5">
                  கோயம்புத்தூர் &amp; மேற்குத் தொடர்ச்சி மலை
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#e5e2de] font-mono text-[11px]">
                <div>
                  <p className="text-[#5c5f5a]">SLA REVIEW</p>
                  <p className="font-bold text-[#1c1c1a]">48 HOURS</p>
                </div>
                <div>
                  <p className="text-[#5c5f5a]">TELEMETRY</p>
                  <p className="font-bold text-[#1e4e3f]">ZERO-TRACKING</p>
                </div>
              </div>
            </div>

            {/* FIG 1.0 Distance Honesty Diagram */}
            <div className="bg-white border border-[#e5e2de] rounded-[6px] p-5 space-y-3">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#5c5f5a]">
                <span>FIG 1.0 // DISTANCE HONESTY</span>
                <span>IN-TN-CBE</span>
              </div>
              <div className="bg-[#f6f3ef] rounded-[4px] p-4 space-y-2">
                <img
                  src="/assets/figma/v2/s19-imgVector.svg"
                  alt="Town centre to access point and separated last mile diagram"
                  className="w-full h-[54px] object-contain"
                />
                <div className="flex items-center justify-between font-mono text-[10px] text-[#5c5f5a]">
                  <span>TOWN CENTRE</span>
                  <span className="text-[#003729]">ACCESS PT</span>
                  <span className="text-[#93000a]">LAST MILE</span>
                </div>
              </div>
              <p className="text-[12px] text-[#5c5f5a] leading-[18px]">
                Ghat switchbacks and last-mile forest tracks are measured separately from town-centre
                approaches.
              </p>
            </div>

            {/* Index Links */}
            <div className="bg-white border border-[#e5e2de] rounded-[6px] p-5 space-y-2.5">
              <p className="font-mono text-[10px] uppercase text-[#5c5f5a]">INDEX</p>
              <nav className="space-y-2 text-[13px]">
                <a
                  href="#grading"
                  className="flex items-center justify-between text-[#1c1c1a] hover:text-[#003729] no-underline"
                >
                  <span>01. Source Grading Scale</span>
                  <span className="font-mono text-[10px] text-[#5c5f5a]">4 GRADES</span>
                </a>
                <a
                  href="#distance"
                  className="flex items-center justify-between text-[#1c1c1a] hover:text-[#003729] no-underline"
                >
                  <span>02. Drive Time &amp; Distance</span>
                  <span className="font-mono text-[10px] text-[#5c5f5a]">GHAT</span>
                </a>
                <a
                  href="#corrections"
                  className="flex items-center justify-between text-[#1c1c1a] hover:text-[#003729] no-underline"
                >
                  <span>03. 48-Hour Correction</span>
                  <span className="font-mono text-[10px] text-[#5c5f5a]">SLA</span>
                </a>
                <a
                  href="#privacy"
                  className="flex items-center justify-between text-[#1c1c1a] hover:text-[#003729] no-underline"
                >
                  <span>04. Zero-Tracking Privacy</span>
                  <span className="font-mono text-[10px] text-[#5c5f5a]">LOCAL</span>
                </a>
              </nav>
            </div>
          </aside>

          {/* Right 8 Columns: Editorial 68ch Reading Measure */}
          <div className="lg:col-span-8 max-w-[686px] space-y-12">
            <header className="border-b border-[#e5e2de] pb-6 space-y-3">
              <p className="font-mono text-[12px] tracking-[0.6px] uppercase text-[#1e4e3f]">
                ARCHIVAL METHODOLOGY // REF: WA-METH-01
              </p>
              <h1 className="text-[32px] font-semibold tracking-[-0.64px] text-[#1c1c1a] leading-[40px]">
                {language === 'ta'
                  ? 'வைல்ட் அட்லஸ் எப்படி சரிபார்க்கப்படுகிறது'
                  : 'Method & Verification'}
              </h1>
              <p className="font-tamil text-[16px] text-[#5c5f5a]">
                ஆய்வு முறை மற்றும் சரிபார்ப்பு · ஒவ்வொரு தகவலுக்கும் ஆதாரம். ஒவ்வொரு ஆதாரத்துக்கும் தரம்.
              </p>
              <p className="text-[16px] leading-[26px] text-[#404945]">
                How Wild Atlas audits places, grades archival sources, enforces the 180-day
                re-verification rule, computes honest drive times, and protects your location
                privacy. <strong>No AI-written descriptions.</strong>{' '}
                <span className="font-tamil text-[#5c5f5a]">AI எழுதிய விவரங்கள் இல்லை.</span>
              </p>
            </header>

            {/* 01. Source Grading Scale (A–D) */}
            <section id="grading" className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-[#e5e2de] pb-2">
                <h2 className="text-[22px] font-semibold text-[#1c1c1a]">
                  01. Source Grading Scale (A–D)
                </h2>
                <span className="font-mono text-[12px] text-[#5c5f5a]">PROVENANCE</span>
              </div>

              <div className="space-y-3">
                <div className="bg-white border border-[#e5e2de] rounded-[4px] p-5 flex gap-5 items-start">
                  <div className="size-[40px] rounded-[2px] bg-[#003729] text-white font-mono font-bold flex items-center justify-center shrink-0">
                    A
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[16px] font-semibold text-[#1c1c1a]">
                        Grade A — Primary Official Records
                      </h3>
                      <span className="bg-[#bbedd9] text-[#1e4e3f] px-2 py-0.5 rounded-[2px] font-mono text-[11px]">
                        VERIFIED
                      </span>
                    </div>
                    <p className="text-[14px] text-[#404945] leading-[22px]">
                      Primary government gazetteers, Forest Department working plans, and PWD
                      hydrological surveys.
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#e5e2de] rounded-[4px] p-5 flex gap-5 items-start">
                  <div className="size-[40px] rounded-[2px] bg-[#1e4e3f] text-white font-mono font-bold flex items-center justify-center shrink-0">
                    B
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[16px] font-semibold text-[#1c1c1a]">
                        Grade B — Peer-Reviewed &amp; Academic
                      </h3>
                      <span className="bg-[#f0edea] text-[#5c5f5a] px-2 py-0.5 rounded-[2px] font-mono text-[11px]">
                        PUBLISHED
                      </span>
                    </div>
                    <p className="text-[14px] text-[#404945] leading-[22px]">
                      Peer-reviewed ecological studies, regional biodiversity registers, and academic
                      monographs.
                    </p>
                  </div>
                </div>

                <div className="bg-[#e4eee9]/60 border border-[#bbedd9] rounded-[4px] p-5 flex gap-5 items-start">
                  <div className="size-[40px] rounded-[2px] bg-[#003729] text-white font-mono font-bold flex items-center justify-center shrink-0">
                    C
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[16px] font-semibold text-[#1c1c1a]">
                        Grade C — Oral Histories &amp; Lore
                      </h3>
                      <span className="bg-white text-[#1e4e3f] px-2 py-0.5 rounded-[2px] font-mono text-[11px]">
                        TINTED LORE BLOCK
                      </span>
                    </div>
                    <p className="text-[14px] text-[#404945] leading-[22px]">
                      Documented oral histories, community records, and attributed local testimonies.
                      Always separated into tinted lore blocks and never presented as settled fact.
                    </p>
                  </div>
                </div>

                <div className="bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] p-5 flex gap-5 items-start">
                  <div className="size-[40px] rounded-[2px] bg-[#ffdad6] text-[#93000a] font-mono font-bold flex items-center justify-center shrink-0">
                    D
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[16px] font-semibold text-[#1c1c1a]">
                        Grade D — Unverified Field Observations
                      </h3>
                      <span className="bg-[#ffdad6] text-[#93000a] px-2 py-0.5 rounded-[2px] font-mono text-[11px]">
                        QUARANTINED
                      </span>
                    </div>
                    <p className="text-[14px] text-[#404945] leading-[22px]">
                      Unverified field observations — quarantined for human auditor review and
                      excluded from public dossiers. A place disappears after 180 days without
                      re-verification.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* 02. Drive Time & Distance Honesty */}
            <section id="distance" className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-[#e5e2de] pb-2">
                <h2 className="text-[22px] font-semibold text-[#1c1c1a]">
                  02. Drive Time &amp; Distance Honesty
                </h2>
                <span className="font-mono text-[12px] text-[#5c5f5a]">ROUTING</span>
              </div>

              <div className="bg-white border border-[#e5e2de] rounded-[6px] p-6 space-y-5">
                <p className="text-[14px] leading-[22px] text-[#404945]">
                  Distances are measured from base town centre to the verified access point. Drive
                  times reflect realistic ghat road speeds, never straight-line crow-flies estimates.
                  Last-mile restrictions (jeep tracks, forest shuttles, footbridges) are always
                  separated.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-[#f6f3ef] rounded-[4px] p-3.5">
                    <p className="font-mono text-[10px] uppercase text-[#5c5f5a]">ORIGIN</p>
                    <p className="text-[15px] font-semibold text-[#1c1c1a] mt-0.5">Town Centre</p>
                    <p className="font-mono text-[11px] text-[#5c5f5a]">To verified gate</p>
                  </div>
                  <div className="bg-[#f6f3ef] rounded-[4px] p-3.5">
                    <p className="font-mono text-[10px] uppercase text-[#5c5f5a]">SPEED MODEL</p>
                    <p className="text-[15px] font-semibold text-[#1c1c1a] mt-0.5">Ghat Road</p>
                    <p className="font-mono text-[11px] text-[#5c5f5a]">Hairpin &amp; gradient</p>
                  </div>
                  <div className="bg-[#f6f3ef] rounded-[4px] p-3.5">
                    <p className="font-mono text-[10px] uppercase text-[#5c5f5a]">LAST MILE</p>
                    <p className="text-[15px] font-semibold text-[#1c1c1a] mt-0.5">Separated</p>
                    <p className="font-mono text-[11px] text-[#5c5f5a]">Jeep / Shuttle / Foot</p>
                  </div>
                </div>
              </div>
            </section>

            {/* 03. 48-Hour Correction Protocol */}
            <section id="corrections" className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-[#e5e2de] pb-2">
                <h2 className="text-[22px] font-semibold text-[#1c1c1a]">
                  03. 48-Hour Correction Protocol
                </h2>
                <span className="font-mono text-[12px] text-[#5c5f5a]">AUDIT SLA</span>
              </div>

              <div className="bg-white border border-[#e5e2de] rounded-[6px] p-6 space-y-4">
                <p className="text-[14px] leading-[22px] text-[#404945]">
                  Every dossier includes a{' '}
                  <code className="bg-[#f6f3ef] px-1.5 py-0.5 rounded font-mono text-[12px]">
                    This is wrong
                  </code>{' '}
                  trigger. No account is required. Field auditors review every discrepancy within 48
                  hours and update access windows, closures, or citations.
                </p>
                <div className="bg-[#f6f3ef] rounded-[4px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#1e4e3f]">
                    <img src="/assets/figma/v2/s19-imgContainer.svg" alt="" width={16} height={15} />
                    <span>NO ACCOUNT REQUIRED · 48H AUDITOR SLA</span>
                  </div>
                  <Link
                    href="/map"
                    className="bg-white border border-[#e5e2de] hover:border-[#003729] px-3 py-1.5 rounded-[2px] font-mono text-[11px] font-bold uppercase text-[#1c1c1a] no-underline"
                  >
                    OPEN MAP DOSSIERS
                  </Link>
                </div>
              </div>
            </section>

            {/* 04. Zero-Tracking Privacy Architecture */}
            <section id="privacy" className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-[#e5e2de] pb-2">
                <h2 className="text-[22px] font-semibold text-[#1c1c1a]">
                  04. Zero-Tracking Privacy Architecture
                </h2>
                <span className="font-mono text-[12px] text-[#5c5f5a]">PRIVACY</span>
              </div>

              <div className="space-y-3">
                <div className="bg-white border border-[#e5e2de] rounded-[4px] p-5 flex items-start gap-4">
                  <img src="/assets/figma/v2/s19-imgMargin.svg" alt="" width={17} height={17} className="mt-1 shrink-0" />
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#1c1c1a]">
                      Client-Only Saved Places
                    </h3>
                    <p className="text-[13px] text-[#404945] mt-1">
                      Saved places live strictly in client{' '}
                      <code className="bg-[#f6f3ef] px-1 rounded font-mono text-[12px]">
                        localStorage
                      </code>{' '}
                      without server sync or user accounts.
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#e5e2de] rounded-[4px] p-5 flex items-start gap-4">
                  <img src="/assets/figma/v2/s19-imgMargin1.svg" alt="" width={17} height={18} className="mt-1 shrink-0" />
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#1c1c1a]">
                      Ephemeral Location Evaluation
                    </h3>
                    <p className="text-[13px] text-[#404945] mt-1">
                      Browser location is evaluated once in memory for{' '}
                      <code className="bg-[#f6f3ef] px-1 rounded font-mono text-[12px]">
                        POST /api/nearby
                      </code>{' '}
                      and discarded immediately.
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#e5e2de] rounded-[4px] p-5 flex items-start gap-4">
                  <img src="/assets/figma/v2/s19-imgMargin2.svg" alt="" width={18} height={20} className="mt-1 shrink-0" />
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#1c1c1a]">
                      Coarse Anonymous Distance Bands
                    </h3>
                    <p className="text-[13px] text-[#404945] mt-1">
                      Telegram arrival digests store only anonymous distance bands (
                      <code className="bg-[#f6f3ef] px-1 rounded font-mono text-[12px]">
                        0-5, 5-10, 10-15, 15-25 km
                      </code>
                      ), never raw coordinates.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
