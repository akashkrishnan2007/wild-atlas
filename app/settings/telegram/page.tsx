'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { api } from '@/lib/api-client';
import { useAppStore, type TelegramLinkResponse, type TelegramLinkStatus } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default function TelegramLinkPage() {
  const { language } = useAppStore();
  const [linkData, setLinkData] = useState<TelegramLinkResponse | null>(null);
  const [status, setStatus] = useState<TelegramLinkStatus['status']>('PENDING');
  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [isCreating, setIsCreating] = useState(true);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alreadyLinked, setAlreadyLinked] = useState(false);

  const createNewLink = useCallback(async () => {
    setIsCreating(true);
    setError(null);
    try {
      const prefs = await api.getPreferences().catch(() => null);
      if (prefs?.telegram.linked) {
        setAlreadyLinked(true);
        setStatus('LINKED');
        setIsCreating(false);
        return;
      }
      setAlreadyLinked(false);
      setStatus('PENDING');
      setLinkData(null);
      const res = await api.createTelegramLink();
      setLinkData(res);
      setStatus('PENDING');
      const remaining = Math.max(0, Math.round((Date.parse(res.expiresAt) - Date.now()) / 1000));
      setSecondsLeft(remaining);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate Telegram link code.');
    } finally {
      setIsCreating(false);
    }
  }, []);

  useEffect(() => {
    createNewLink();
  }, [createNewLink]);

  // Countdown timer
  useEffect(() => {
    if (!linkData || status !== 'PENDING') return;
    const id = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.round((Date.parse(linkData.expiresAt) - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
      if (remaining === 0) {
        setStatus('EXPIRED');
      }
    }, 1000);
    return () => clearInterval(id);
  }, [linkData, status]);

  // Poll status every 2 seconds for the token's full 5-minute lifetime.
  useEffect(() => {
    if (!linkData || status !== 'PENDING') return;
    let attempts = 0;
    const maxAttempts = 150; // 150 * 2s = 300s

    const id = setInterval(async () => {
      attempts += 1;
      if (attempts > maxAttempts) {
        clearInterval(id);
        return;
      }
      try {
        const res = await api.checkTelegramLink(linkData.token);
        setStatus(res.status);
        if (res.status === 'LINKED') {
          setAlreadyLinked(true);
          clearInterval(id);
        } else if (res.status === 'EXPIRED' || res.status === 'INVALID') {
          clearInterval(id);
        }
      } catch {
        // Retry on next tick
      }
    }, 2000);

    return () => clearInterval(id);
  }, [linkData, status]);

  const handleCopyCode = async () => {
    if (!linkData?.code || !navigator.clipboard) return;
    await navigator.clipboard.writeText(linkData.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUnlink = async () => {
    try {
      await api.unlinkTelegram();
      setAlreadyLinked(false);
      setStatus('PENDING');
      setLinkData(null);
      await createNewLink();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unlink Telegram.');
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const spacedCode = linkData?.code ? linkData.code.split('').join(' ') : '— — — —';

  return (
    <AppShell activeNav="settings">
      <div className="max-w-[680px] mx-auto px-4 md:px-6 py-8 space-y-6">
        {/* Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.72px] text-[#5c5f5a] hover:text-[#1c1c1a] no-underline"
          >
            <img src="/assets/figma/v2/s10-imgContainer.svg" alt="" width={12} height={12} />
            <span>BACK TO SETTINGS</span>
          </Link>
          <span className="font-mono text-[12px] text-[#717974]">SEC-ID: 941-CBE</span>
        </div>

        {/* Header */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-[24px] font-semibold tracking-[-0.6px] text-[#1c1c1a]">
              Link Telegram
            </h1>
            <span className="font-tamil text-[16px] text-[#5c5f5a]">டெலிகிராமை இணை</span>
          </div>
          <p className="text-[14px] leading-[22px] text-[#5c5f5a]">
            Connect Telegram for verified arrival alerts, geofence field dispatches, and nearby
            archival record digests while operating in the Western Ghats perimeter.
          </p>
        </div>

        {/* Protocol System Badge */}
        <div className="bg-[#f6f3ef] rounded-[2px] px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img src="/assets/figma/v2/s10-imgContainer1.svg" alt="" width={11} height={13} />
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.88px] text-[#5c5f5a]">
              ENCRYPTED SYNC PROTOCOL · REF: TLG-AUTH-44
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#717974]">NODE: TN-W-04</span>
        </div>

        {error && (
          <div className="p-4 rounded-[4px] bg-[#ffdad6]/60 text-[#93000a] text-[13px] flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={createNewLink}
              className="px-3 py-1 rounded bg-[#93000a] text-white font-mono text-[11px] uppercase cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Core Authorization Card */}
        <div className="bg-white rounded-[8px] border border-[#e5e2de] shadow-[0px_1px_1px_rgba(0,0,0,0.05)] p-6 md:p-8 space-y-6">
          {alreadyLinked || status === 'LINKED' ? (
            <div className="bg-[#e4eee9] border border-[#1e4e3f]/20 rounded-[6px] p-5 space-y-4">
              <div className="flex items-center gap-3">
                <span className="size-[10px] rounded-full bg-[#1e7a4c]" />
                <div>
                  <p className="text-[16px] font-semibold text-[#1c1c1a]">
                    Linked. At most 3 digests a day.
                  </p>
                  <p className="font-tamil text-[13px] text-[#5c5f5a]">
                    இணைக்கப்பட்டது. நாளொன்றுக்கு அதிகபட்சம் 3 அறிவிப்புகள்.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/settings"
                  className="px-4 py-2.5 rounded-[4px] bg-[#003729] text-white text-[12px] font-semibold uppercase tracking-[0.6px] no-underline"
                >
                  Configure Alert Settings
                </Link>
                <button
                  type="button"
                  onClick={handleUnlink}
                  className="px-4 py-2.5 rounded-[4px] bg-white border border-[#ba1a1a]/30 text-[#93000a] text-[12px] font-semibold uppercase tracking-[0.6px] cursor-pointer"
                >
                  Unlink / இணைப்பை நீக்கு
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 3 Numbered Instructions */}
              <div className="space-y-3">
                <div className="bg-[#f6f3ef]/60 rounded-[4px] p-3 flex items-start gap-3.5">
                  <div className="size-[28px] rounded-full bg-[#bbedd9] text-[#1e4e3f] font-semibold flex items-center justify-center shrink-0">
                    1
                  </div>
                  <div>
                    <p className="text-[15px] font-semibold text-[#1c1c1a]">
                      Open Telegram and press Start.
                    </p>
                    <p className="font-tamil text-[13px] text-[#5c5f5a]">
                      டெலிகிராமைத் திறந்து Start அழுத்துங்கள்.
                    </p>
                    {linkData && (
                      <p className="font-mono text-[11px] text-[#717974] mt-0.5">
                        Bot: @{linkData.botUsername}
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-[#f6f3ef]/60 rounded-[4px] p-3 flex items-start gap-3.5">
                  <div className="size-[28px] rounded-full bg-[#bbedd9] text-[#1e4e3f] font-semibold flex items-center justify-center shrink-0">
                    2
                  </div>
                  <div>
                    <p className="text-[15px] font-semibold text-[#1c1c1a]">
                      Enter this code in the chat.
                    </p>
                    <p className="font-tamil text-[13px] text-[#5c5f5a]">
                      இந்தக் குறியீட்டை அரட்டையில் உள்ளிடுங்கள்.
                    </p>
                    <p className="font-mono text-[11px] text-[#717974] mt-0.5">
                      Temporary single-session pairing token
                    </p>
                  </div>
                </div>

                <div className="bg-[#f6f3ef]/60 rounded-[4px] p-3 flex items-start gap-3.5">
                  <div className="size-[28px] rounded-full bg-[#bbedd9] text-[#1e4e3f] font-semibold flex items-center justify-center shrink-0">
                    3
                  </div>
                  <div>
                    <p className="text-[15px] font-semibold text-[#1c1c1a]">
                      Come back here. This page updates itself.
                    </p>
                    <p className="font-tamil text-[13px] text-[#5c5f5a]">
                      இங்கே திரும்பி வாருங்கள். இந்தப் பக்கம் தானாக புதுப்பிக்கும்.
                    </p>
                    <p className="font-mono text-[11px] text-[#717974] mt-0.5">
                      Automated webhook handshake active
                    </p>
                  </div>
                </div>
              </div>

              {/* 4-Character Code Box */}
              <div className="bg-[#f6f3ef] rounded-[6px] p-5 flex flex-wrap items-center justify-between gap-4 border border-[#e5e2de]">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.8px] text-[#5c5f5a] mb-1">
                    SYNC TOKEN
                  </p>
                  <p className="font-mono text-[28px] font-bold tracking-[0.18em] text-[#1c1c1a]">
                    {isCreating ? '…' : spacedCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  disabled={!linkData}
                  className="bg-white border border-[#e5e2de] hover:border-[#003729] rounded-[4px] px-4 py-2 font-mono text-[11px] font-bold uppercase text-[#1c1c1a] cursor-pointer"
                >
                  {copied ? 'COPIED ✓' : 'COPY'}
                </button>
              </div>

              {/* Open Telegram Deep Link Button */}
              {linkData && status === 'PENDING' ? (
                <a
                  href={linkData.deepLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-[48px] rounded-[4px] bg-[#1e4e3f] hover:bg-[#003729] text-white font-semibold text-[14px] flex items-center justify-center gap-2 no-underline transition-colors"
                >
                  <span>Open Telegram</span>
                  <span>↗</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={createNewLink}
                  disabled={isCreating}
                  className="w-full h-[48px] rounded-[4px] bg-[#1e4e3f] hover:bg-[#003729] disabled:opacity-60 disabled:cursor-wait text-white font-semibold text-[13px] uppercase tracking-[0.6px] cursor-pointer"
                >
                  {isCreating
                    ? language === 'ta'
                      ? 'குறியீடு உருவாக்கப்படுகிறது…'
                      : 'Generating code…'
                    : language === 'ta'
                      ? 'குறியீடு காலாவதியானது — புதிய குறியீடு பெறுக'
                      : 'Code expired. Get a new one.'}
                </button>
              )}

              {/* Countdown & Polling Status */}
              <div className="space-y-3 text-center">
                <p className="text-[12px] text-[#5c5f5a] font-mono">
                  {status === 'EXPIRED' || status === 'INVALID' ? (
                    <span className="text-[#93000a]">Code expired. Get a new one.</span>
                  ) : (
                    <>
                      Expires in <strong>{mm}:{ss}</strong> ·{' '}
                      <span className="font-tamil">{mm}:{ss} இல் காலாவதியாகும்</span>
                    </>
                  )}
                </p>

                <div className="bg-[#f6f3ef] rounded-[4px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <div className="flex items-center gap-2">
                    <span className="size-[7px] rounded-full bg-[#1e7a4c] animate-pulse" />
                    <span className="text-[#1c1c1a]">Waiting for Telegram…</span>
                    <span className="font-tamil text-[#5c5f5a]">
                      டெலிகிராமிற்காக காத்திருக்கிறது…
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#717974]">POLL: 2000MS</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Privacy Note */}
        <div className="bg-[#e4eee9]/70 border border-[#bbedd9] rounded-[6px] p-4 flex items-start gap-3 text-[13px] text-[#1c1c1a]">
          <img src="/assets/figma/v2/s10-imgContainer5.svg" alt="" width={16} height={16} className="mt-0.5 shrink-0" />
          <p>
            <strong>Privacy Note:</strong> <code className="font-mono text-[12px]">chat_id</code>{' '}
            is never exposed to the client. Token expires after 5 minutes or 3 failed attempts. No
            user coordinates are permanently stored in the Telegram gateway logs.
          </p>
        </div>

        {/* Existing Connections */}
        <div className="bg-[#f6f3ef] border border-[#e5e2de] rounded-[6px] p-4 flex flex-wrap items-center justify-between gap-3 font-mono text-[12px]">
          <div className="space-y-1">
            <p className="text-[10px] uppercase text-[#5c5f5a]">EXISTING CONNECTIONS</p>
            <p className="text-[#1c1c1a]">
              Linked device: {alreadyLinked ? 'Active' : 'None (Waiting)'}
            </p>
          </div>
          {alreadyLinked ? (
            <button
              type="button"
              onClick={handleUnlink}
              className="text-[#93000a] font-bold uppercase cursor-pointer hover:underline"
            >
              UNLINK / இணைப்பை நீக்கு
            </button>
          ) : (
            <span className="text-[#717974] uppercase">STATUS: DETACHED</span>
          )}
        </div>
      </div>
    </AppShell>
  );
}
