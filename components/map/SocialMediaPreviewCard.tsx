'use client';

import { ExternalLink, X } from 'lucide-react';
import type { SocialMediaPin } from '@/components/map/MapCanvas';
import type { Language } from '@/lib/store';

interface SocialMediaPreviewCardProps {
  pin: SocialMediaPin;
  language: Language;
  onDismiss: () => void;
}

const PLATFORM_META = {
  youtube: {
    label: 'YOUTUBE',
    zoomLabel: 'YouTube',
    badge: 'border-[#f2c7c3] bg-[#fceceb] text-[#8e2c1b]',
  },
  instagram: {
    label: 'INSTAGRAM',
    zoomLabel: 'Instagram',
    badge: 'border-[#e7c4d8] bg-[#fbeaf2] text-[#93265a]',
  },
  facebook: {
    label: 'FACEBOOK',
    zoomLabel: 'Facebook',
    badge: 'border-[#c3d3ef] bg-[#eaf1fc] text-[#1b4d8e]',
  },
} as const;

/** Describes the exact post kind so the card label matches the pin. */
const postKind = (pin: SocialMediaPin): string => {
  if (pin.type === 'youtube') {
    return /youtube\.com\/shorts\//i.test(pin.url) ? 'SHORT' : 'VIDEO';
  }
  if (pin.type === 'instagram') {
    if (/\/reel\//i.test(pin.url)) return 'REEL';
    if (/\/tv\//i.test(pin.url)) return 'IGTV';
    return 'POST';
  }
  if (/\/reel\//i.test(pin.url)) return 'REEL';
  if (/\/(?:videos?|watch)\b/i.test(pin.url)) return 'VIDEO';
  return 'POST';
};

/** Official embed endpoints for the three supported platforms. */
const embedUrlFor = (pin: SocialMediaPin): string | null => {
  if (pin.type === 'youtube') {
    const match = pin.url.match(
      /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i,
    );
    return match ? `https://www.youtube.com/embed/${match[1]}` : null;
  }

  if (pin.type === 'instagram') {
    const match = pin.url.match(/instagram\.com\/(p|reel|tv)\/([A-Za-z0-9_-]+)/i);
    return match
      ? `https://www.instagram.com/${match[1].toLowerCase()}/${match[2]}/embed/`
      : null;
  }

  if (pin.type === 'facebook') {
    // Facebook's post plugin renders a "post is no longer available" panel for
    // anything that is not publicly embeddable (most group/profile posts).
    // Show the post's own thumbnail and the direct link for those, and only
    // embed public video/reel URLs where inline playback works.
    const isVideo = /\/(?:videos?|reel)\//i.test(pin.url);
    if (!isVideo) return null;
    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
      pin.url,
    )}&show_text=false&width=400`;
  }

  return null;
};

export function SocialMediaPreviewCard({
  pin,
  language,
  onDismiss,
}: SocialMediaPreviewCardProps) {
  const meta = PLATFORM_META[pin.type];
  const kind = postKind(pin);
  const embedUrl = embedUrlFor(pin);
  const author = pin.channelTitle?.trim() || null;

  return (
    <div
      role="region"
      aria-label={pin.title}
      className="bg-white/98 backdrop-blur-md rounded-[16px] border border-[#e6e1d8] atlas-shadow-float p-3.5 w-full max-w-[min(92vw,440px)] max-h-[calc(100dvh-2rem)] overflow-y-auto atlas-scroll"
    >
      {/* Header: only the platform + this post type */}
      <div className="flex items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em] ${meta.badge}`}
          >
            {meta.label} {kind}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.03em] text-[#7d8179] truncate">
            {language === 'ta' ? 'நேரடி சமூகப் பதிவு' : 'LIVE SOCIAL POST'}
          </span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss media preview"
          title="Close"
          className="size-[30px] rounded-[8px] border border-[#e6e1d8] bg-[#faf8f4] flex items-center justify-center hover:bg-[#f2efe9] text-[#525650] hover:text-[#181917] cursor-pointer shrink-0 transition-colors"
        >
          <X className="size-4" strokeWidth={2.2} />
        </button>
      </div>

      {/* The one media item, nothing else. */}
      <div className="rounded-[12px] overflow-hidden border border-[#e6e1d8] bg-[#153e31]">
        {embedUrl ? (
          <iframe
            src={embedUrl}
            title={`${meta.zoomLabel} ${kind.toLowerCase()} — ${pin.title}`}
            className={
              pin.type === 'youtube'
                ? 'block w-full aspect-video border-0 bg-black'
                : pin.type === 'instagram'
                  ? 'block w-full h-[430px] border-0 bg-white'
                  : 'block w-full h-[330px] border-0 bg-white'
            }
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : pin.thumbnailUrl ? (
          <a
            href={pin.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative block aspect-video no-underline"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pin.thumbnailUrl}
              alt={pin.title}
              className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-[#153e31]/90 text-white font-mono text-[10px] font-bold uppercase tracking-[0.05em] shadow-lg">
                PLAY
              </span>
            </span>
          </a>
        ) : (
          <a
            href={pin.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-[180px] items-center justify-center no-underline"
          >
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-white">
              Open {meta.zoomLabel}
            </span>
          </a>
        )}
      </div>

      {/* This item's own title / author / location. */}
      <div className="pt-3 space-y-2">
        <h3 className="text-[15.5px] font-semibold text-[#181917] leading-[1.3] line-clamp-3">
          {pin.title}
        </h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[10px] text-[#525650]">
          {author && <span className="truncate">@{author.replace(/^@/, '')}</span>}
          {pin.locationName && (
            <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#f2efe9] border border-[#e6e1d8] px-2 py-0.5 uppercase">
              {pin.locationName}
            </span>
          )}
        </div>
        <a
          href={pin.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-[42px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] font-semibold text-[12px] tracking-[0.02em] no-underline transition-colors"
        >
          <span>
            {language === 'ta'
              ? `${meta.zoomLabel} இல் பார்க்க`
              : `WATCH ON ${meta.label}`}
          </span>
          <ExternalLink className="size-3.5" strokeWidth={2.4} />
        </a>
      </div>
    </div>
  );
}
