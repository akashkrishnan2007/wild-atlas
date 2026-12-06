export interface PublicYouTubeVideo {
  videoId: string;
  url: string;
  title: string;
  channelTitle: string;
  channelUrl: string | null;
  description: string;
  thumbnailUrl: string;
  views: number | undefined;
  publishedAtText: string | null;
}

type TextRun = { text?: string };

type VideoRenderer = {
  videoId?: string;
  title?: { runs?: TextRun[]; simpleText?: string };
  ownerText?: {
    runs?: Array<{
      text?: string;
      navigationEndpoint?: { browseEndpoint?: { canonicalBaseUrl?: string; browseId?: string } };
    }>;
  };
  shortBylineText?: { runs?: TextRun[] };
  detailedMetadataSnippets?: Array<{ snippetText?: { runs?: TextRun[] } }>;
  descriptionSnippet?: { runs?: TextRun[] };
  viewCountText?: { simpleText?: string; runs?: TextRun[] };
  publishedTimeText?: { simpleText?: string };
  thumbnail?: { thumbnails?: Array<{ url?: string; width?: number; height?: number }> };
};

const extractText = (value?: { runs?: TextRun[]; simpleText?: string }): string => {
  if (!value) return '';
  if (typeof value.simpleText === 'string') return value.simpleText.trim();
  if (Array.isArray(value.runs)) {
    return value.runs
      .map((r) => r.text ?? '')
      .join('')
      .trim();
  }
  return '';
};

const parseViewCount = (raw: string): number | undefined => {
  const cleaned = raw.replace(/,/g, '').toLowerCase();
  const match = cleaned.match(/(\d+(?:\.\d+)?)\s*([kmb])?/);
  if (!match) return undefined;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return undefined;
  const suffix = match[2];
  if (suffix === 'k') return Math.round(base * 1_000);
  if (suffix === 'm') return Math.round(base * 1_000_000);
  if (suffix === 'b') return Math.round(base * 1_000_000_000);
  return Math.round(base);
};

const collectVideoRenderers = (node: unknown, out: VideoRenderer[], limit: number): void => {
  if (!node || typeof node !== 'object' || out.length >= limit) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoRenderers(item, out, limit);
      if (out.length >= limit) return;
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (record.videoRenderer && typeof record.videoRenderer === 'object') {
    out.push(record.videoRenderer as VideoRenderer);
    if (out.length >= limit) return;
  }

  for (const value of Object.values(record)) {
    if (value && typeof value === 'object') {
      collectVideoRenderers(value, out, limit);
      if (out.length >= limit) return;
    }
  }
};

/**
 * Fetches YouTube search results directly from YouTube's public search page
 * (`ytInitialData`) without requiring YOUTUBE_API_KEY or Firecrawl.
 */
export async function searchYouTubePublic(
  query: string,
  limit = 6,
): Promise<PublicYouTubeVideo[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const capped = Math.min(Math.max(limit, 1), 15);
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(trimmed)}`;
    const response = await fetch(url, {
      headers: {
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        'accept-language': 'en-US,en;q=0.9',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) return [];
    const html = await response.text();
    const match =
      html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/) ??
      html.match(/window\["ytInitialData"\] = (\{[\s\S]*?\});/);
    if (!match?.[1]) return [];

    const data = JSON.parse(match[1]) as unknown;
    const renderers: VideoRenderer[] = [];
    collectVideoRenderers(data, renderers, capped * 2);

    const seen = new Set<string>();
    const results: PublicYouTubeVideo[] = [];

    for (const renderer of renderers) {
      const videoId = renderer.videoId;
      if (!videoId || seen.has(videoId)) continue;
      seen.add(videoId);

      const title = extractText(renderer.title) || `YouTube video ${videoId}`;
      const ownerRun = renderer.ownerText?.runs?.[0];
      const channelTitle =
        ownerRun?.text?.trim() ||
        extractText(renderer.shortBylineText) ||
        'YouTube Creator';
      const browsePath = ownerRun?.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl;
      const channelUrl = browsePath ? `https://www.youtube.com${browsePath}` : null;
      const snippetRuns =
        renderer.detailedMetadataSnippets?.[0]?.snippetText ??
        renderer.descriptionSnippet;
      const description = extractText(snippetRuns) || title;
      const viewsRaw = extractText(renderer.viewCountText);

      results.push({
        videoId,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        title,
        channelTitle,
        channelUrl,
        description,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        views: viewsRaw ? parseViewCount(viewsRaw) : undefined,
        publishedAtText: renderer.publishedTimeText?.simpleText ?? null,
      });

      if (results.length >= capped) break;
    }

    return results;
  } catch {
    return [];
  }
}

export interface YouTubeVideoContext {
  videoId: string;
  title: string;
  description: string;
  keywords: string[];
  transcriptExcerpt: string;
}

/**
 * Fetches title (via fast YouTube oEmbed), full description, tags/keywords, and public
 * caption transcript when deeper destination extraction is needed.
 */
export async function fetchYouTubeVideoContext(videoId: string): Promise<YouTubeVideoContext | null> {
  if (!/^[A-Za-z0-9_-]{6,15}$/.test(videoId)) return null;
  try {
    const [oembedTitle, html] = await Promise.all([
      fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`, {
        signal: AbortSignal.timeout(2_500),
        cache: 'no-store',
      })
        .then((r) => (r.ok ? (r.json() as Promise<{ title?: string }>) : null))
        .then((j) => j?.title?.trim() ?? '')
        .catch(() => ''),
      fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
        headers: {
          'user-agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
          'accept-language': 'en-US,en;q=0.9',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(3_500),
      })
        .then((r) => (r.ok ? r.text() : ''))
        .catch(() => ''),
    ]);

    const playerMatch = html.match(/var ytInitialPlayerResponse = (\{[\s\S]*?\});<\/script>/);
    let player: {
      videoDetails?: { title?: string; shortDescription?: string; keywords?: string[] };
      captions?: {
        playerCaptionsTracklistRenderer?: {
          captionTracks?: Array<{ baseUrl?: string; languageCode?: string }>;
        };
      };
    } | null = null;
    if (playerMatch?.[1]) {
      try {
        player = JSON.parse(playerMatch[1]);
      } catch {
        player = null;
      }
    }

    const title = player?.videoDetails?.title?.trim() || oembedTitle;
    const description = player?.videoDetails?.shortDescription?.trim() ?? '';
    const keywords = Array.isArray(player?.videoDetails?.keywords)
      ? player.videoDetails.keywords.slice(0, 20)
      : [];

    if (!title && !description) return null;

    let transcriptExcerpt = '';
    const tracks = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    const track =
      tracks.find((t) => t.languageCode?.startsWith('en')) ??
      tracks.find((t) => Boolean(t.baseUrl)) ??
      null;
    if (track?.baseUrl) {
      try {
        const capRes = await fetch(track.baseUrl, {
          signal: AbortSignal.timeout(1_800),
          cache: 'no-store',
        });
        if (capRes.ok) {
          const xml = await capRes.text();
          transcriptExcerpt = xml
            .replace(/<[^>]+>/g, ' ')
            .replace(/&amp;/g, '&')
            .replace(/&#39;/g, "'")
            .replace(/&quot;/g, '"')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 2_400);
        }
      } catch {
        // Transcript fetch is best-effort
      }
    }

    return { videoId, title, description, keywords, transcriptExcerpt };
  } catch {
    return null;
  }
}
