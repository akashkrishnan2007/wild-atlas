import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';

export const metadata = {
  title: 'Privacy — Wild Atlas',
  description:
    'What Wild Atlas stores, why it stores it, and what the app deliberately does not collect.',
};

const sections = [
  {
    title: 'No accounts, no passwords',
    body: [
      'You do not create an account. The browser generates a random device identifier in localStorage and sends it to the preferences API so a saved radius, language and Telegram link survive a reload. It is not tied to a name, email or phone number.',
      'Saved places and downloaded Trip Packs live in this browser. They are not uploaded to the server.',
    ],
  },
  {
    title: 'Location is evaluated, not archived',
    body: [
      'When you tap “use my location”, the browser sends one position to the nearby or probe API. The server uses it for that request and does not write the coordinates to the database.',
      'The preference row may keep a coarse geohash (about a 5 km cell) of the last search so the radius command can be retried. Exact positions are never stored there.',
    ],
  },
  {
    title: 'Telegram is opt-in and removable',
    body: [
      'Linking Telegram stores a connection row between your device id and the chat id, plus the link token until it expires. Live-location sessions are recorded so arrival notifications can be budgeted and deduplicated; their coordinates are held as geohash cells, not raw tracks.',
      'You can unlink from Settings → Telegram. Unlinking deactivates the connection. A scheduled purge deletes expired link tokens, location sessions older than 90 days, notifications older than 90 days, Telegram updates older than 30 days and expired rate-limit rows.',
    ],
  },
  {
    title: 'Corrections keep the evidence trail',
    body: [
      'A correction can be submitted without an account. If you add an email address, it is optional and used only to ask a follow-up question. The correction itself, the field it concerns and the editorial outcome are retained as part of the dossier audit trail.',
    ],
  },
  {
    title: 'Analytics is opt-in, not opt-out',
    body: [
      'No analytics script loads by default. If you press “Allow anonymous analytics”, PostHog receives page views by route only. Search text, query strings, coordinates and precise location are never sent. Session recording, autocapture, feature flags and person profiles are disabled, and automatic properties such as the full URL, referrer and user agent are stripped before sending.',
      'PostHog stores a random local identifier of its own so repeat visits can be counted. It is not linked to the preferences device identifier and there is no account to link it to. You can turn analytics off again in Settings; declining, or clearing this site’s storage, removes the consent record and PostHog is not loaded. PostHog may process a request IP for coarse country-level delivery metrics; it does not receive an address from this app.',
      'Server logs record route, status, latency and a random request id for operations. They do not contain search text or coordinates. No advertising pixel or session recorder is loaded.',
    ],
  },
  {
    title: 'Map tiles are a network request',
    body: [
      'When a PMTiles basemap is configured, map tiles are requested from that host only while you browse online. Without it, the map falls back to OpenStreetMap raster tiles. No tile provider is contacted while you are offline, and the app does not bulk-download tiles.',
    ],
  },
  {
    title: 'Your controls',
    body: [
      'Clear saved places in the browser or use the Saved page. Delete a Trip Pack from the Trip Pack page to remove its stored dossiers and ask the service worker to evict the cached pages. Unlink Telegram in Settings. Because there is no account, there is no profile to delete beyond those device-local records and the linked chat row.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <AppShell>
      <div className="atlas-container py-12 md:py-16 max-w-[860px] space-y-10">
        <header className="space-y-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#525650]">
            Privacy · plain language · 8 December 2026
          </p>
          <h1 className="font-display text-[38px] md:text-[50px] font-semibold leading-[1.05] tracking-[-0.03em] text-[#181917]">
            The atlas needs a map.
            <br />
            It does not need a profile of you.
          </h1>
          <p className="text-[15.5px] leading-[1.7] text-[#41453f] max-w-[700px]">
            This page describes what the current build actually stores. It is not a generic privacy
            policy inherited from a template.
          </p>
        </header>

        <div className="space-y-4">
          {sections.map((section) => (
            <section
              key={section.title}
              className="bg-white border border-[#e6e1d8] rounded-[14px] p-6 space-y-3 atlas-shadow-sm"
            >
              <h2 className="font-display text-[20px] font-semibold text-[#181917]">
                {section.title}
              </h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="text-[13.5px] leading-[1.7] text-[#41453f]">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[14px] p-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[13.5px] leading-[1.6] text-[#41453f] max-w-[560px]">
            Questions or a deletion request for a linked Telegram connection:{' '}
            <a
              href="mailto:contact@wildatlas.app?subject=Wild%20Atlas%20privacy"
              className="text-[#153e31] underline underline-offset-2"
            >
              contact@wildatlas.app
            </a>
            .
          </p>
          <Link
            href="/method"
            className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#153e31] no-underline hover:underline"
          >
            Publication rules →
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
