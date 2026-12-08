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
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-[84px]">
            <div className="bg-white border border-[#e6e1d8] rounded-[14px] atlas-shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10.5px] uppercase text-[#525650]">
                  DOSSIER PROTOCOL
                </span>
                <span className="bg-[#e1ede7] border border-[#b9d6c8] text-[#153e31] px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold">
                  DESK REVIEW 2026
                </span>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase text-[#7d8179]">PERIMETER COVERAGE</p>
                <p className="font-display text-[16px] font-semibold text-[#181917] mt-0.5">
                  Coimbatore &amp; Western Ghats (60 km)
                </p>
                <p className="font-tamil text-[13px] text-[#525650] mt-0.5">
                  கோயம்புத்தூர் &amp; மேற்குத் தொடர்ச்சி மலை
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#e6e1d8] font-mono text-[11px]">
                <div>
                  <p className="text-[#7d8179]">REVIEW MODEL</p>
                  <p className="font-semibold text-[#181917]">DESK CHECK</p>
                </div>
                <div>
                  <p className="text-[#7d8179]">ANALYTICS</p>
                  <p className="font-semibold text-[#153e31]">NONE LOADED</p>
                </div>
              </div>
            </div>

            {/* FIG 1.0 Distance Honesty Diagram */}
            <div className="bg-white border border-[#e6e1d8] rounded-[14px] atlas-shadow-sm p-5 space-y-3">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#525650]">
                <span>FIG 1.0 // DISTANCE HONESTY</span>
                <span>IN-TN-CBE</span>
              </div>
              <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] p-4 space-y-2">
                <img
                  src="/assets/figma/v2/s19-imgVector.svg"
                  alt="Town centre to access point and separated last mile diagram"
                  className="w-full h-[54px] object-contain"
                />
                <div className="flex items-center justify-between font-mono text-[10px] text-[#525650]">
                  <span>TOWN CENTRE</span>
                  <span className="text-[#153e31] font-semibold">ACCESS PT</span>
                  <span className="text-[#8e2c1b] font-semibold">LAST MILE</span>
                </div>
              </div>
              <p className="text-[12.5px] text-[#525650] leading-[1.55]">
                Ghat switchbacks and last-mile forest tracks are measured separately from town-centre
                approaches.
              </p>
            </div>

            {/* Index Links */}
            <div className="bg-white border border-[#e6e1d8] rounded-[14px] atlas-shadow-sm p-5 space-y-2.5">
              <p className="font-mono text-[10px] uppercase text-[#7d8179]">INDEX</p>
              <nav className="space-y-1 text-[13px]">
                <a
                  href="#grading"
                  className="flex items-center justify-between text-[#181917] hover:text-[#153e31] hover:bg-[#f2efe9] px-2.5 py-1.5 rounded-[8px] transition-colors no-underline"
                >
                  <span>01. Source Grading Scale</span>
                  <span className="font-mono text-[10px] text-[#7d8179]">4 GRADES</span>
                </a>
                <a
                  href="#distance"
                  className="flex items-center justify-between text-[#181917] hover:text-[#153e31] hover:bg-[#f2efe9] px-2.5 py-1.5 rounded-[8px] transition-colors no-underline"
                >
                  <span>02. Drive Time &amp; Distance</span>
                  <span className="font-mono text-[10px] text-[#7d8179]">GHAT</span>
                </a>
                <a
                  href="#corrections"
                  className="flex items-center justify-between text-[#181917] hover:text-[#153e31] hover:bg-[#f2efe9] px-2.5 py-1.5 rounded-[8px] transition-colors no-underline"
                >
                  <span>03. Correction Protocol</span>
                  <span className="font-mono text-[10px] text-[#7d8179]">OPEN</span>
                </a>
                <a
                  href="#privacy"
                  className="flex items-center justify-between text-[#181917] hover:text-[#153e31] hover:bg-[#f2efe9] px-2.5 py-1.5 rounded-[8px] transition-colors no-underline"
                >
                  <span>04. Zero-Tracking Privacy</span>
                  <span className="font-mono text-[10px] text-[#7d8179]">LOCAL</span>
                </a>
              </nav>
            </div>
          </aside>

          {/* Right 8 Columns: Editorial 68ch Reading Measure */}
          <div className="lg:col-span-8 max-w-[686px] space-y-12">
            <header className="border-b border-[#e6e1d8] pb-6 space-y-3">
              <p className="font-mono text-[11px] tracking-[0.06em] uppercase text-[#153e31] font-semibold">
                ARCHIVAL METHODOLOGY // REF: WA-METH-01
              </p>
              <h1 className={`text-[32px] font-semibold tracking-[-0.02em] text-[#181917] leading-[1.2] ${language === 'ta' ? 'font-tamil' : 'font-display'}`}>
                {language === 'ta'
                  ? 'வைல்ட் அட்லஸ் எப்படி சரிபார்க்கப்படுகிறது'
                  : 'Method & Verification'}
              </h1>
              <p className="font-tamil text-[15.5px] text-[#525650] leading-[1.7]">
                ஆய்வு முறை மற்றும் சரிபார்ப்பு · ஒவ்வொரு தகவலுக்கும் ஆதாரம். ஒவ்வொரு ஆதாரத்துக்கும் தரம்.
              </p>
              <p className="text-[16px] leading-[1.68] text-[#41453f]">
                How Wild Atlas sources places, grades citations, reviews dossiers, computes honest
                drive times, and protects your location privacy. Every practical claim names its
                source; unreviewed material stays out of the public corpus.{' '}
                <span className="font-tamil text-[#525650]">ஒவ்வொரு கூற்றுக்கும் ஆதாரம்; மதிப்பாய்வு செய்யாத தகவல் வெளியிடப்படாது.</span>
              </p>
            </header>

            {/* 01. Source Grading Scale (A–D) */}
            <section id="grading" className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-[#e6e1d8] pb-2.5">
                <h2 className="font-display text-[23px] font-semibold text-[#181917]">
                  01. Source Grading Scale (A–D)
                </h2>
                <span className="font-mono text-[11px] text-[#7d8179]">PROVENANCE</span>
              </div>

              <div className="space-y-3">
                <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-5 flex gap-5 items-start">
                  <div className="size-[42px] rounded-[10px] bg-[#153e31] text-[#faf8f4] font-mono font-bold flex items-center justify-center shrink-0">
                    A
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[16px] font-semibold text-[#181917]">
                        Grade A — Primary Official Records
                      </h3>
                      <span className="bg-[#e1ede7] border border-[#b9d6c8] text-[#153e31] px-2.5 py-0.5 rounded-full font-mono text-[10.5px] font-semibold">
                        PRIMARY RECORD
                      </span>
                    </div>
                    <p className="text-[14px] text-[#41453f] leading-[1.6]">
                      Primary government gazetteers, Forest Department working plans, and PWD
                      hydrological surveys.
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-5 flex gap-5 items-start">
                  <div className="size-[42px] rounded-[10px] bg-[#1e4e3f] text-[#faf8f4] font-mono font-bold flex items-center justify-center shrink-0">
                    B
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[16px] font-semibold text-[#181917]">
                        Grade B — Peer-Reviewed &amp; Academic
                      </h3>
                      <span className="bg-[#f2efe9] border border-[#e6e1d8] text-[#525650] px-2.5 py-0.5 rounded-full font-mono text-[10.5px]">
                        PUBLISHED
                      </span>
                    </div>
                    <p className="text-[14px] text-[#41453f] leading-[1.6]">
                      Peer-reviewed ecological studies, regional biodiversity registers, and academic
                      monographs.
                    </p>
                  </div>
                </div>

                <div className="bg-[#e1ede7]/55 border border-[#b9d6c8] rounded-[12px] p-5 flex gap-5 items-start">
                  <div className="size-[42px] rounded-[10px] bg-[#153e31] text-[#faf8f4] font-mono font-bold flex items-center justify-center shrink-0">
                    C
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[16px] font-semibold text-[#181917]">
                        Grade C — Oral Histories &amp; Lore
                      </h3>
                      <span className="bg-white border border-[#b9d6c8] text-[#153e31] px-2.5 py-0.5 rounded-full font-mono text-[10.5px]">
                        TINTED LORE BLOCK
                      </span>
                    </div>
                    <p className="text-[14px] text-[#41453f] leading-[1.6]">
                      Documented oral histories, community records, and attributed local testimonies.
                      Always separated into tinted lore blocks and never presented as settled fact.
                    </p>
                  </div>
                </div>

                <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[12px] p-5 flex gap-5 items-start">
                  <div className="size-[42px] rounded-[10px] bg-[#fbe9e5] border border-[#f2c6bc] text-[#8e2c1b] font-mono font-bold flex items-center justify-center shrink-0">
                    D
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[16px] font-semibold text-[#181917]">
                        Grade D — Unverified Leads
                      </h3>
                      <span className="bg-[#fbe9e5] border border-[#f2c6bc] text-[#8e2c1b] px-2.5 py-0.5 rounded-full font-mono text-[10.5px] font-semibold">
                        QUARANTINED
                      </span>
                    </div>
                    <p className="text-[14px] text-[#41453f] leading-[1.6]">
                      Unverified leads, social posts and single-observer notes — quarantined and
                      excluded from public dossiers. A published place drops out of the view after
                      180 days without a fresh review.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* 02. Drive Time & Distance Honesty */}
            <section id="distance" className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-[#e6e1d8] pb-2.5">
                <h2 className="font-display text-[23px] font-semibold text-[#181917]">
                  02. Drive Time &amp; Distance Honesty
                </h2>
                <span className="font-mono text-[11px] text-[#7d8179]">ROUTING</span>
              </div>

              <div className="bg-white border border-[#e6e1d8] rounded-[14px] atlas-shadow-sm p-6 space-y-5">
                <p className="text-[14.5px] leading-[1.65] text-[#41453f]">
                  Distances are measured from a base town centre to the published access point, not
                  to the scenic site. Drive times are road estimates from the routing matrix and are
                  labelled as estimates when they come from the seeded fallback. We never present a
                  straight-line distance as a drive time. Last-mile restrictions (jeep tracks, forest
                  shuttles, footbridges) are shown separately.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] p-4">
                    <p className="font-mono text-[10px] uppercase text-[#7d8179]">ORIGIN</p>
                    <p className="font-display text-[16px] font-semibold text-[#181917] mt-0.5">Town Centre</p>
                    <p className="font-mono text-[11px] text-[#525650] mt-0.5">To access point</p>
                  </div>
                  <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] p-4">
                    <p className="font-mono text-[10px] uppercase text-[#7d8179]">SPEED MODEL</p>
                    <p className="font-display text-[16px] font-semibold text-[#181917] mt-0.5">Ghat Road</p>
                    <p className="font-mono text-[11px] text-[#525650] mt-0.5">Hairpin &amp; gradient</p>
                  </div>
                  <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] p-4">
                    <p className="font-mono text-[10px] uppercase text-[#7d8179]">LAST MILE</p>
                    <p className="font-display text-[16px] font-semibold text-[#181917] mt-0.5">Separated</p>
                    <p className="font-mono text-[11px] text-[#525650] mt-0.5">Jeep / Shuttle / Foot</p>
                  </div>
                </div>
              </div>
            </section>

            {/* 03. Correction Protocol */}
            <section id="corrections" className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-[#e6e1d8] pb-2.5">
                <h2 className="font-display text-[23px] font-semibold text-[#181917]">
                  03. Correction Protocol
                </h2>
                <span className="font-mono text-[11px] text-[#7d8179]">OPEN REVIEW</span>
              </div>

              <div className="bg-white border border-[#e6e1d8] rounded-[14px] atlas-shadow-sm p-6 space-y-4">
                <p className="text-[14.5px] leading-[1.65] text-[#41453f]">
                  Every dossier includes a{' '}
                  <code className="bg-[#f2efe9] px-2 py-0.5 rounded-[6px] font-mono text-[12px]">
                    This is wrong
                  </code>{' '}
                  trigger. No account is required. The editorial desk reviews corrections and either
                  fixes the record, adds a retrieval date, or removes the claim. We do not promise a
                  field visit for every report, and we do not mark a disputed access rule as verified
                  until a source supports it.
                </p>
                <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#153e31]">
                    <img src="/assets/figma/v2/s19-imgContainer.svg" alt="" width={16} height={15} />
                    <span>NO ACCOUNT REQUIRED · EDITORIAL REVIEW</span>
                  </div>
                  <Link
                    href="/map"
                    className="bg-white border border-[#e6e1d8] hover:border-[#153e31] px-3.5 py-2 rounded-[8px] font-mono text-[11px] font-semibold uppercase text-[#181917] no-underline transition-colors"
                  >
                    OPEN MAP DOSSIERS
                  </Link>
                </div>
              </div>
            </section>

            {/* 04. Privacy by default */}
            <section id="privacy" className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-[#e6e1d8] pb-2.5">
                <h2 className="font-display text-[23px] font-semibold text-[#181917]">
                  04. Privacy by Default
                </h2>
                <span className="font-mono text-[11px] text-[#7d8179]">PRIVACY</span>
              </div>

              <div className="space-y-3">
                <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-5 flex items-start gap-4">
                  <img src="/assets/figma/v2/s19-imgMargin.svg" alt="" width={17} height={17} className="mt-1 shrink-0" />
                  <div>
                    <h3 className="text-[15.5px] font-semibold text-[#181917]">
                      Client-Only Saved Places
                    </h3>
                    <p className="text-[13.5px] text-[#41453f] mt-1 leading-[1.55]">
                      Saved places live strictly in client{' '}
                      <code className="bg-[#f2efe9] px-1.5 py-0.5 rounded-[5px] font-mono text-[12px]">
                        localStorage
                      </code>{' '}
                      without server sync or user accounts. No third-party analytics script loads
                      unless you explicitly opt in; analytics never receives search text or
                      coordinates.
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-5 flex items-start gap-4">
                  <img src="/assets/figma/v2/s19-imgMargin1.svg" alt="" width={17} height={18} className="mt-1 shrink-0" />
                  <div>
                    <h3 className="text-[15.5px] font-semibold text-[#181917]">
                      Ephemeral Location Evaluation
                    </h3>
                    <p className="text-[13.5px] text-[#41453f] mt-1 leading-[1.55]">
                      Browser location is evaluated once in memory for{' '}
                      <code className="bg-[#f2efe9] px-1.5 py-0.5 rounded-[5px] font-mono text-[12px]">
                        POST /api/nearby
                      </code>{' '}
                      and discarded immediately.
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-5 flex items-start gap-4">
                  <img src="/assets/figma/v2/s19-imgMargin2.svg" alt="" width={18} height={20} className="mt-1 shrink-0" />
                  <div>
                    <h3 className="text-[15.5px] font-semibold text-[#181917]">
                      Coarse Anonymous Distance Bands
                    </h3>
                    <p className="text-[13.5px] text-[#41453f] mt-1 leading-[1.55]">
                      Telegram arrival digests store only anonymous distance bands (
                      <code className="bg-[#f2efe9] px-1.5 py-0.5 rounded-[5px] font-mono text-[12px]">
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
