'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api-client';
import type { PreferenceDto } from '@/lib/types';

/**
 * Beta activation. No card is collected in this build; an operator-issued code
 * flips this device to PRO. The status is read from the server, not localStorage.
 */
export function SafetyPassActivation() {
  const [prefs, setPrefs] = useState<PreferenceDto | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    api
      .getPreferences()
      .then(setPrefs)
      .catch(() => undefined);
  }, []);

  const activate = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const result = await api.activatePlan(code.trim());
      setNote(result.message);
      setCode('');
      const updated = await api.getPreferences();
      setPrefs(updated);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'That code was not accepted. Ask the pilot operator for a fresh code.',
      );
    } finally {
      setBusy(false);
    }
  };

  if (prefs?.planTier === 'PRO') {
    return (
      <div className="bg-[#e1ede7] border border-[#b9d6c8] rounded-[16px] p-6 md:p-7 space-y-3">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#153e31]">
          SAFETY PASS ACTIVE
        </p>
        <h2 className="font-display text-[24px] font-semibold text-[#153e31]">
          This device has the wider safety feed.
        </h2>
        <p className="text-[13.5px] leading-[1.65] text-[#153e31]/85">
          Multilingual video briefings are unlocked, and advisories up to 25 km are included.
          Immediate danger alerts remain free for every traveller.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/alerts"
            className="h-[42px] px-4 rounded-[10px] bg-[#153e31] text-[#faf8f4] text-[12px] font-semibold no-underline inline-flex items-center hover:bg-[#0e2c22] transition-colors"
          >
            Open safety alerts
          </Link>
          <Link
            href="/settings"
            className="h-[42px] px-4 rounded-[10px] bg-white border border-[#b9d6c8] text-[#153e31] text-[12px] font-semibold no-underline inline-flex items-center hover:bg-[#faf8f4] transition-colors"
          >
            Video language settings
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div id="safety-pass" className="bg-white border border-[#e6e1d8] rounded-[16px] p-6 md:p-7 space-y-4 atlas-shadow-sm scroll-mt-24">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#8e2c1b]">
            BETA ACTIVATION
          </p>
          <h2 className="font-display text-[24px] font-semibold text-[#181917] mt-1">
            Have a Safety Pass invite code?
          </h2>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#f2efe9] border border-[#e6e1d8] font-mono text-[10.5px] font-semibold text-[#525650]">
          {prefs ? `${prefs.planTier} PLAN` : 'LOADING'}
        </span>
      </div>
      <p className="text-[13.5px] leading-[1.65] text-[#41453f] max-w-[660px]">
        This build does not take card payments. A pilot operator issues a code; it activates the
        wider advisory radius and multilingual video on this device. The immediate-danger feed
        stays free for everyone.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') activate();
          }}
          placeholder="PILOT CODE"
          autoComplete="off"
          spellCheck={false}
          className="flex-1 min-w-[220px] h-[44px] rounded-[10px] bg-[#f2efe9] border border-[#e6e1d8] px-3.5 font-mono text-[13px] uppercase tracking-[0.08em] text-[#181917] placeholder:text-[#9a9d95]"
        />
        <button
          type="button"
          onClick={activate}
          disabled={busy || !code.trim()}
          className="h-[44px] px-5 rounded-[10px] bg-[#153e31] text-[#faf8f4] text-[12px] font-semibold uppercase tracking-[0.03em] disabled:opacity-50 cursor-pointer hover:bg-[#0e2c22] transition-colors"
        >
          {busy ? 'ACTIVATING…' : 'ACTIVATE'}
        </button>
      </div>
      {error && (
        <p className="text-[12.5px] text-[#8e2c1b] bg-[#fbe9e5] border border-[#f2c6bc] rounded-[9px] px-3 py-2">
          {error}
        </p>
      )}
      {note && (
        <p className="text-[12.5px] text-[#153e31] bg-[#e1ede7] border border-[#b9d6c8] rounded-[9px] px-3 py-2">
          {note}
        </p>
      )}
    </div>
  );
}
