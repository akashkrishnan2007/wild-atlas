'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dossier, Language, Localized } from '@/lib/store';
import {
  buildBilingualCaption,
  buildShareCardModel,
  shareCardFileName,
  type ShareCardInput,
} from '@/lib/share/card';
import { drawShareCard } from '@/lib/share/draw';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  place: Dossier;
  language: Language;
  distanceLabel: Localized | null;
};

const FALLBACK_SITE_URL = 'https://wildatlas.app';

export function ShareCardModal({ isOpen, onClose, place, language, distanceLabel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [siteUrl, setSiteUrl] = useState(FALLBACK_SITE_URL);
  const [captionLang, setCaptionLang] = useState<Language>(language);
  const [busy, setBusy] = useState<'download' | 'share' | 'copy' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') setSiteUrl(window.location.origin);
  }, []);

  useEffect(() => {
    setCaptionLang(language);
  }, [language]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const input = useMemo<ShareCardInput>(
    () => ({
      slug: place.slug,
      name: place.name,
      summary: place.summary,
      facets: place.facets,
      accessStatus: place.accessStatus,
      accessWindow: place.accessWindow,
      lastMile: place.lastMile,
      distanceLabel,
      verifiedDate: place.lastVerifiedAt,
      siteUrl,
    }),
    [place, distanceLabel, siteUrl],
  );

  const model = useMemo(() => buildShareCardModel(input, language), [input, language]);
  const captions = useMemo(() => buildBilingualCaption(input, siteUrl), [input, siteUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    const draw = (image: HTMLImageElement | null) => {
      if (!cancelled) drawShareCard(ctx, model, image);
    };

    const source = place.images[0]?.url ?? null;
    if (!source) {
      draw(null);
      return;
    }

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => draw(image);
    image.onerror = () => draw(null);
    image.src = source;

    return () => {
      cancelled = true;
    };
  }, [isOpen, model, place.images]);

  if (!isOpen) return null;

  const withCanvasBlob = (action: (blob: Blob) => void) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setNotice(
          language === 'ta'
            ? 'படத்தை உருவாக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
            : 'Could not render the image. Try again.',
        );
        return;
      }
      action(blob);
    }, 'image/png');
  };

  const download = () => {
    setBusy('download');
    setNotice(null);
    withCanvasBlob((blob) => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = shareCardFileName(place.slug, language);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1500);
      setBusy(null);
      setNotice(language === 'ta' ? 'படம் பதிவிறக்கப்பட்டது.' : 'Image downloaded.');
    });
  };

  const copyCaption = async () => {
    setBusy('copy');
    setNotice(null);
    try {
      await navigator.clipboard.writeText(captions[captionLang]);
      setNotice(language === 'ta' ? 'விளக்கம் நகலெடுக்கப்பட்டது.' : 'Caption copied.');
    } catch {
      setNotice(language === 'ta' ? 'நகலெடுக்க முடியவில்லை.' : 'Could not copy the caption.');
    } finally {
      setBusy(null);
    }
  };

  const share = () => {
    setBusy('share');
    setNotice(null);
    withCanvasBlob(async (blob) => {
      const file = new File([blob], shareCardFileName(place.slug, language), {
        type: 'image/png',
      });
      const shareData = {
        title: place.name[language] || place.name.en,
        text: captions[captionLang],
        files: [file],
      } as ShareData;

      const canShareFiles =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare(shareData);

      if (canShareFiles) {
        try {
          await navigator.share(shareData);
          setNotice(language === 'ta' ? 'பகிரப்பட்டது.' : 'Shared.');
        } catch {
          // The user cancelled the share sheet; leave the preview open.
        } finally {
          setBusy(null);
        }
        return;
      }

      // Desktop fallback: save the PNG, then copy the caption.
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = shareCardFileName(place.slug, language);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1500);
      try {
        await navigator.clipboard.writeText(captions[captionLang]);
      } catch {
        // Clipboard may be unavailable; the download still succeeded.
      }
      setBusy(null);
      setNotice(
        language === 'ta'
          ? 'படம் பதிவிறக்கப்பட்டது; விளக்கம் நகலெடுக்கப்பட்டது.'
          : 'Image downloaded and caption copied.',
      );
    });
  };

  const title = language === 'ta' ? 'பகிர் அட்டை' : 'Share card';
  const captionText = captions[captionLang];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#181917]/55 backdrop-blur-sm p-0 sm:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full sm:max-w-[880px] max-h-[92vh] overflow-y-auto bg-[#faf8f4] border border-[#e6e1d8] rounded-t-[18px] sm:rounded-[18px] atlas-shadow-float"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#e6e1d8] bg-[#faf8f4]/95 backdrop-blur px-5 py-3.5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#7d8179]">
              {language === 'ta' ? 'பகிர்வுக்கான காட்சி' : 'READY TO POST'}
            </p>
            <h2 className="text-[16px] font-semibold text-[#181917]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={language === 'ta' ? 'மூடு' : 'Close'}
            className="size-9 rounded-full border border-[#e6e1d8] bg-white text-[#525650] text-[16px] leading-none hover:bg-[#f2efe9] cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,320px)_1fr] md:items-start">
          <div className="mx-auto w-full max-w-[320px]">
            <canvas
              ref={canvasRef}
              width={model.width}
              height={model.height}
              className="w-full h-auto rounded-[12px] border border-[#e6e1d8] bg-[#f3efe6] shadow-[0_12px_30px_-12px_rgba(21,62,49,0.35)]"
            />
            <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179]">
              1080 × 1350 · PNG
            </p>
          </div>

          <div className="space-y-4">
            <div className="rounded-[10px] border border-[#e6e1d8] bg-white p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179]">
                {language === 'ta' ? 'அணுகல் நிலை' : 'Access reality on the card'}
              </p>
              <p className="mt-1 text-[13px] leading-[1.5] text-[#181917]">
                {model.accessLine}
              </p>
              <p className="mt-1.5 text-[11.5px] leading-[1.45] text-[#525650]">
                {language === 'ta'
                  ? 'மூலங்கள் மேசை மதிப்பாய்வு செய்யப்பட்டவை; தனிப்பட்ட கள ஆய்வு அல்ல.'
                  : 'Sources are desk-reviewed; this is not an independent field audit.'}
              </p>
            </div>

            <div className="flex gap-1.5">
              {(['en', 'ta'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setCaptionLang(lang)}
                  className={`px-3 py-1.5 rounded-[7px] border font-mono text-[10.5px] uppercase tracking-[0.04em] cursor-pointer ${
                    captionLang === lang
                      ? 'bg-[#153e31] border-[#153e31] text-[#faf8f4]'
                      : 'bg-white border-[#e6e1d8] text-[#525650] hover:bg-[#f2efe9]'
                  }`}
                >
                  {lang === 'en' ? 'English caption' : 'தமிழ் விளக்கம்'}
                </button>
              ))}
            </div>

            <label className="block">
              <span className="sr-only">
                {language === 'ta' ? 'பகிர்வு விளக்கம்' : 'Share caption'}
              </span>
              <textarea
                readOnly
                value={captionText}
                rows={8}
                className="w-full resize-none rounded-[10px] border border-[#e6e1d8] bg-white p-3 text-[12px] leading-[1.55] text-[#41453f]"
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={share}
                disabled={busy !== null}
                className="h-[40px] px-4 rounded-[9px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {busy === 'share'
                  ? language === 'ta'
                    ? 'பகிர்கிறது…'
                    : 'Sharing…'
                  : language === 'ta'
                    ? 'படத்தைப் பகிர்'
                    : 'Share image'}
              </button>
              <button
                type="button"
                onClick={download}
                disabled={busy !== null}
                className="h-[40px] px-4 rounded-[9px] border border-[#e6e1d8] bg-white hover:bg-[#f2efe9] text-[#181917] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {language === 'ta' ? 'PNG பதிவிறக்கு' : 'Download PNG'}
              </button>
              <button
                type="button"
                onClick={copyCaption}
                disabled={busy !== null}
                className="h-[40px] px-4 rounded-[9px] border border-[#e6e1d8] bg-white hover:bg-[#f2efe9] text-[#181917] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {busy === 'copy'
                  ? language === 'ta'
                    ? 'நகலெடுக்கிறது…'
                    : 'Copying…'
                  : language === 'ta'
                    ? 'விளக்கத்தை நகலெடு'
                    : 'Copy caption'}
              </button>
            </div>

            {notice && (
              <p role="status" className="text-[12px] text-[#1d7a4c]">
                {notice}
              </p>
            )}

            <p className="text-[11px] leading-[1.5] text-[#7d8179]">
              {language === 'ta'
                ? 'ஆழ்ந்த இணைப்பு மற்றும் ஹாஷ்டேக்குகள் விளக்கத்தில் அடங்கும். படத்தில் உள்ள தமிழ் எழுத்துரு சாதனத்தைப் பொறுத்தது.'
                : 'The caption includes the deep link and hashtags. Tamil glyph rendering depends on the device fonts.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
