'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, ApiError } from '@/lib/api-client';
import { CORRECTION_FIELDS, type CorrectionField } from '@/lib/corrections';
import type { Language } from '@/lib/store';

interface CorrectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  placeSlug: string;
  placeName: string;
  language: Language;
  onSubmitted?: (successMsg: string) => void;
}

const FIELD_LABELS: Record<CorrectionField, { en: string; ta: string }> = {
  accessWindow: { en: 'Access window', ta: 'அணுகல் நேரம்' },
  location: { en: 'Location', ta: 'இடம்' },
  lastMile: { en: 'Last mile', ta: 'கடைசி மைல் சாலை' },
  sources: { en: 'Sources', ta: 'ஆதாரங்கள்' },
  other: { en: 'Other', ta: 'மற்றவை' },
};

export function CorrectionModal({
  isOpen,
  onClose,
  placeSlug,
  placeName,
  language,
  onSubmitted,
}: CorrectionModalProps) {
  const [field, setField] = useState<CorrectionField>('accessWindow');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = message.trim();
    if (trimmed.length < 10) {
      setError(
        language === 'ta'
          ? 'குறைந்தது 10 எழுத்துக்களாவது விவரிக்கவும்.'
          : 'Please enter at least 10 characters describing the discrepancy.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const fullMessage = email.trim()
        ? `${trimmed}\n[Follow-up contact: ${email.trim()}]`.slice(0, 2000)
        : trimmed;

      const res = await api.submitCorrection({
        placeSlug,
        field,
        message: fullMessage,
        channel: 'WEB',
        website,
      });

      const okMsg =
        res.message?.[language] ||
        (language === 'ta'
          ? 'நன்றி. உங்கள் தகவல் சரிபார்ப்பாளரிடம் உள்ளது.'
          : 'Thank you. Your report is with a reviewer.');

      setMessage('');
      setEmail('');
      setWebsite('');
      onSubmitted?.(okMsg);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setError(
          language === 'ta'
            ? 'அதிகமான புகார்கள். ஒரு மணி நேரத்திற்குப் பிறகு மீண்டும் முயற்சிக்கவும்.'
            : 'Too many reports. Try again in an hour.',
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to submit correction right now. Your text has been preserved.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="correction-modal-title"
      className="fixed inset-0 z-50 bg-[#181917]/40 backdrop-blur-[3px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-[540px] bg-white rounded-[16px] atlas-shadow-float border border-[#e6e1d8] max-h-[calc(100dvh-2rem)] overflow-y-auto atlas-scroll">
        <div className="p-6 md:p-8">
          {/* Title Row */}
          <div className="flex items-start justify-between gap-4 mb-2">
            <div>
              <h2
                id="correction-modal-title"
                className="font-display text-[23px] font-semibold tracking-[-0.02em] text-[#181917]"
              >
                What is wrong?{' '}
                <span className="font-tamil text-[16px] font-normal text-[#525650] ml-1">
                  என்ன தவறு?
                </span>
              </h2>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.04em] text-[#7d8179] mt-1">
                RECORD: {placeName}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close correction sheet"
              className="size-[32px] rounded-[8px] flex items-center justify-center hover:bg-[#f2efe9] cursor-pointer transition-colors"
            >
              <img src="/assets/figma/v2/s8-imgContainer.svg" alt="" width={14} height={14} />
            </button>
          </div>

          <p className="text-[13.5px] text-[#41453f] leading-[1.5]">
            No account needed. A reviewer checks this within 48 hours.
          </p>
          <p className="font-tamil text-[12.5px] text-[#525650] leading-[1.6] mb-5">
            கணக்கு தேவையில்லை. 48 மணி நேரத்தில் ஒரு சரிபார்ப்பாளர் பார்க்கிறார்.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Field Picker */}
            <div className="border border-[#e6e1d8] rounded-[12px] overflow-hidden divide-y divide-[#e6e1d8]">
              {CORRECTION_FIELDS.map((key) => {
                const selected = field === key;
                const label = FIELD_LABELS[key];
                return (
                  <label
                    key={key}
                    className={`flex items-center justify-between px-4 py-3.5 cursor-pointer transition-colors ${
                      selected ? 'bg-[#e1ede7]/75' : 'bg-[#faf8f4] hover:bg-[#f2efe9]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="correction-field"
                        value={key}
                        checked={selected}
                        onChange={() => setField(key)}
                        className="accent-[#153e31] size-4"
                      />
                      <span className="text-[14px] font-medium text-[#181917]">
                        {label.en}{' '}
                        <span className="font-tamil text-[13px] text-[#525650] font-normal">
                          / {label.ta}
                        </span>
                      </span>
                    </div>
                    {selected && (
                      <img src="/assets/figma/v2/s8-imgContainer1.svg" alt="" width={15} height={15} />
                    )}
                  </label>
                );
              })}
            </div>

            {/* Description Textarea */}
            <div>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, 2000))}
                rows={4}
                maxLength={2000}
                placeholder="State the discrepancy, updated timing, road barrier, or source…"
                className="w-full rounded-[10px] bg-[#f2efe9] border border-[#e6e1d8] focus:border-[#153e31] focus:bg-white p-3.5 text-[14px] text-[#181917] placeholder:text-[#7d8179] outline-none resize-y transition-colors"
              />
              <div className="flex items-center justify-between mt-1.5 font-mono text-[11px] text-[#7d8179]">
                <span>Plain text only (min 10 chars)</span>
                <span className="tabular-nums">{message.length} / 2000</span>
              </div>
            </div>

            {/* Optional Email */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="correction-email"
                  className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#525650]"
                >
                  EMAIL (OPTIONAL) / <span className="font-tamil">மின்னஞ்சல் (விரும்பினால்)</span>
                </label>
                <span className="font-mono text-[10px] text-[#7d8179]">AUDIT COMM</span>
              </div>
              <input
                id="correction-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com (only if you want follow-up)"
                className="w-full h-[44px] rounded-[10px] bg-[#f2efe9] border border-[#e6e1d8] focus:border-[#153e31] focus:bg-white px-3.5 text-[13.5px] text-[#181917] outline-none transition-colors"
              />
            </div>

            {/* Hidden Honeypot */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />

            {error && (
              <div className="p-3 rounded-[10px] bg-[#fbe9e5] border border-[#f2c6bc] text-[#8e2c1b] text-[13px]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-[46px] rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] disabled:opacity-50 text-[#faf8f4] font-semibold text-[13px] tracking-[0.02em] flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 atlas-ease atlas-shadow-sm"
            >
              <span>
                {submitting
                  ? language === 'ta'
                    ? 'அனுப்புகிறது…'
                    : 'Sending report…'
                  : 'Send Report / தகவலை அனுப்பு →'}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2 pt-1 font-mono text-[10.5px] text-[#7d8179]">
              <img src="/assets/figma/v2/s8-imgContainer4.svg" alt="" width={9} height={11} />
              <span>Archival integrity protocol · Rate-limited · Honeypot guarded</span>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  );
}
