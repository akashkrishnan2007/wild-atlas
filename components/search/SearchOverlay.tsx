'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api-client';
import { useAppStore, type Suggestion } from '@/lib/store';
import { getRecentSearches, pushRecentSearch } from '@/lib/recent-searches';

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
}

const DEFAULT_TOPICS: Array<{ labelEn: string; labelTa: string; query: string; countLabel: string }> = [
  { labelEn: 'Waterfalls', labelTa: 'நீர்வீழ்ச்சிகள்', query: 'waterfalls', countLabel: 'WATER' },
  { labelEn: 'Tea estates & valleys', labelTa: 'தேயிலைத் தோட்டங்கள்', query: 'Valparai', countLabel: 'NATURE' },
];

export function SearchOverlay({ isOpen, onClose, initialQuery = '' }: SearchOverlayProps) {
  const router = useRouter();
  const { language } = useAppStore();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setQuery(initialQuery);
    setRecent(getRecentSearches());
    setIsOffline(typeof window !== 'undefined' ? !window.navigator.onLine : false);
    const id = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(id);
  }, [isOpen, initialQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      if (typeof window !== 'undefined' && !window.navigator.onLine) {
        setIsOffline(true);
        setSuggestions([]);
        return;
      }
      setIsLoading(true);
      try {
        const res = await api.suggest(trimmed, language);
        setSuggestions(res.suggestions);
      } catch {
        setSuggestions([]);
      } finally {
        setIsLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, language, isOpen]);

  if (!isOpen) return null;

  const submitQuery = (qText: string, onMap = false) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    pushRecentSearch(trimmed);
    onClose();
    if (onMap && !/^https?:\/\//i.test(trimmed)) {
      router.push(`/map?q=${encodeURIComponent(trimmed)}&radiusM=5000`);
      return;
    }
    router.push(`/search?q=${encodeURIComponent(trimmed)}&radiusM=5000`);
  };

  const handleSelectSuggestion = (item: Suggestion) => {
    if (item.type === 'place' && item.slug) {
      pushRecentSearch(item.label);
      onClose();
      router.push(`/place/${item.slug}`);
      return;
    }
    if (item.type === 'town' && item.slug) {
      pushRecentSearch(item.label);
      onClose();
      router.push(`/search?q=${encodeURIComponent(item.label)}&town=${encodeURIComponent(item.slug)}`);
      return;
    }
    submitQuery(item.label);
  };

  const placeSuggestions = suggestions.filter((s) => s.type === 'place');
  const townSuggestions = suggestions.filter((s) => s.type === 'town');
  const facetSuggestions = suggestions.filter((s) => s.type === 'facet');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Wild Atlas"
      className="fixed inset-0 z-50 bg-[#faf8f4]/96 backdrop-blur-md flex flex-col items-center px-4 md:px-12 pt-6 pb-8 overflow-y-auto"
    >
      <div className="w-full max-w-[min(92vw,960px)] bg-white rounded-[16px] border border-[#e6e1d8] atlas-shadow-float flex flex-col min-h-[min(540px,calc(100dvh-3rem))] max-h-[calc(100dvh-3rem)] overflow-y-auto justify-between p-6 md:px-10 md:py-8 atlas-scroll">
        <div>
          {/* Top Search Input Row */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuery(query);
            }}
            className="flex items-start gap-4 pb-6"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Exit search"
              className="size-[42px] rounded-[10px] flex items-center justify-center hover:bg-[#f2efe9] cursor-pointer shrink-0 mt-0.5 transition-colors"
            >
              <img src="/assets/figma/v2/s2-imgContainer.svg" alt="" width={16} height={16} />
            </button>

            <div className="flex-1 min-w-0">
              <input
                ref={inputRef}
                type="text"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='Try "waterfall near Valparai"'
                className="w-full bg-transparent border-none outline-none font-display font-semibold text-[22px] tracking-[-0.015em] text-[#181917] placeholder:text-[#7d8179]"
              />
              <p className="font-tamil text-[14px] md:text-[15px] text-[#525650] mt-1 leading-[24px]">
                &ldquo;வால்பாறை அருகில் அருவி&rdquo; என்று முயற்சிக்கவும்
              </p>
            </div>

            {query && (
              <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                {!/^https?:\/\//i.test(query.trim()) && (
                  <button
                    type="button"
                    onClick={() => submitQuery(query, true)}
                    className="h-[38px] px-3 rounded-[9px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em] cursor-pointer transition-colors"
                  >
                    {language === 'ta' ? 'வரைபடத்தில் பார்' : 'Go on Map ↗'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSuggestions([]);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search input"
                  className="size-[42px] rounded-[10px] flex items-center justify-center hover:bg-[#f2efe9] cursor-pointer transition-colors"
                >
                  <img src="/assets/figma/v2/s2-imgContainer1.svg" alt="" width={13} height={13} />
                </button>
              </div>
            )}
          </form>

          <div className="h-px w-full bg-[#e6e1d8]" />

          {isOffline && (
            <div className="my-6 p-4 rounded-[10px] bg-[#fbe9e5]/65 border border-[#c53924]/20 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-[#8e2c1b]">
                {language === 'ta'
                  ? 'தேடலுக்கு இணைய இணைப்பு தேவை. உங்கள் சேமித்த தொகுப்புகள் இன்னும் திறக்கும்.'
                  : 'Search needs a connection. Your saved packs still open.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push('/saved');
                }}
                className="font-mono text-[11px] font-bold uppercase tracking-[0.04em] text-[#153e31] underline cursor-pointer"
              >
                {language === 'ta' ? 'சேமித்தவை' : 'Open Saved'}
              </button>
            </div>
          )}

          {/* Idle State: Recent Searches + Topics */}
          {!query.trim() && !isOffline && (
            <div className="divide-y divide-[#e6e1d8]">
              {recent.length > 0 && (
                <section className="py-6">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="font-semibold tracking-[0.06em] uppercase text-[#525650]">
                        RECENT SEARCHES
                      </span>
                      <span className="font-mono text-[#cfc9bd]">/</span>
                      <span className="font-tamil text-[13px] text-[#525650]">சமீபத்திய தேடல்கள்</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#7d8179]">SEC.00</span>
                  </div>
                  <div className="space-y-1">
                    {recent.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => submitQuery(item)}
                        className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between rounded-[10px] hover:bg-[#f2efe9] text-left cursor-pointer transition-colors"
                      >
                        <span className="text-[15px] font-medium text-[#181917]">{item}</span>
                        <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="py-6">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-[12px]">
                    <span className="font-semibold tracking-[0.06em] uppercase text-[#525650]">
                      TOPICS
                    </span>
                    <span className="font-mono text-[#cfc9bd]">/</span>
                    <span className="font-tamil text-[13px] text-[#525650]">தலைப்புகள்</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#7d8179]">SEC.03</span>
                </div>
                <div className="space-y-1">
                  {DEFAULT_TOPICS.map((topic) => (
                    <button
                      key={topic.query}
                      type="button"
                      onClick={() => submitQuery(topic.query)}
                      className="w-full min-h-[46px] px-3 py-2 flex items-center justify-between rounded-[10px] hover:bg-[#f2efe9] text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-[15.5px] font-semibold text-[#181917]">
                          {topic.labelEn}
                        </span>
                        <span className="font-mono text-[12px] text-[#cfc9bd]">/</span>
                        <span className="font-tamil text-[14.5px] text-[#525650]">
                          {topic.labelTa}
                        </span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-[11px] text-[#7d8179]">
                          {topic.countLabel}
                        </span>
                        <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* Typing State: Grouped Suggestions */}
          {query.trim() && !isOffline && (
            <div className="divide-y divide-[#e6e1d8]">
              {isLoading && (
                <div className="py-8 font-mono text-[12px] text-[#525650]">
                  {language === 'ta' ? 'தேடுகிறது…' : 'QUERYING INDEX…'}
                </div>
              )}

              {!isLoading && suggestions.length === 0 && (
                <div className="py-6">
                  <button
                    type="button"
                    onClick={() => submitQuery(query)}
                    className="w-full min-h-[46px] px-4 py-2.5 flex items-center justify-between rounded-[10px] bg-[#f2efe9] hover:bg-[#eae6de] cursor-pointer transition-colors"
                  >
                    <span className="text-[15px] font-medium text-[#181917]">
                      {language === 'ta' ? `"${query}" தேடு` : `Search for "${query}"`}
                    </span>
                    <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                  </button>
                </div>
              )}

              {placeSuggestions.length > 0 && (
                <section className="py-5">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="font-semibold tracking-[0.06em] uppercase text-[#525650]">
                        PLACES
                      </span>
                      <span className="font-mono text-[#cfc9bd]">/</span>
                      <span className="font-tamil text-[13px] text-[#525650]">இடங்கள்</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#7d8179]">SEC.01</span>
                  </div>
                  <div className="space-y-1">
                    {placeSuggestions.map((s, idx) => (
                      <button
                        key={`p-${s.slug ?? idx}`}
                        type="button"
                        onClick={() => handleSelectSuggestion(s)}
                        className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between rounded-[10px] hover:bg-[#f2efe9] text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[15.5px] font-semibold text-[#181917]">
                            {s.label}
                          </span>
                          <span className="font-mono text-[12px] text-[#cfc9bd]">/</span>
                          <span className="text-[14px] text-[#525650]">{s.subLabel}</span>
                        </div>
                        <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {townSuggestions.length > 0 && (
                <section className="py-5">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="font-semibold tracking-[0.06em] uppercase text-[#525650]">
                        TOWNS
                      </span>
                      <span className="font-mono text-[#cfc9bd]">/</span>
                      <span className="font-tamil text-[13px] text-[#525650]">நகரங்கள்</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#7d8179]">SEC.02</span>
                  </div>
                  <div className="space-y-1">
                    {townSuggestions.map((s, idx) => (
                      <button
                        key={`t-${s.slug ?? idx}`}
                        type="button"
                        onClick={() => handleSelectSuggestion(s)}
                        className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between rounded-[10px] hover:bg-[#f2efe9] text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[15.5px] font-semibold text-[#181917]">
                            {s.label}
                          </span>
                          <span className="font-mono text-[12px] text-[#cfc9bd]">/</span>
                          <span className="text-[14px] text-[#525650]">{s.subLabel}</span>
                        </div>
                        <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {facetSuggestions.length > 0 && (
                <section className="py-5">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="font-semibold tracking-[0.06em] uppercase text-[#525650]">
                        TOPICS
                      </span>
                      <span className="font-mono text-[#cfc9bd]">/</span>
                      <span className="font-tamil text-[13px] text-[#525650]">தலைப்புகள்</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#7d8179]">SEC.03</span>
                  </div>
                  <div className="space-y-1">
                    {facetSuggestions.map((s, idx) => (
                      <button
                        key={`f-${idx}`}
                        type="button"
                        onClick={() => handleSelectSuggestion(s)}
                        className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between rounded-[10px] hover:bg-[#f2efe9] text-left cursor-pointer transition-colors"
                      >
                        <span className="text-[15.5px] font-semibold text-[#181917]">{s.label}</span>
                        <div className="flex items-center gap-4">
                          <span className="font-mono text-[12px] text-[#525650]">{s.subLabel}</span>
                          <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Footer Hint */}
        <div className="pt-6 border-t border-[#e6e1d8] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[13px] text-[#525650]">
            <img src="/assets/figma/v2/s2-imgContainer3.svg" alt="" width={15} height={13} />
            <span>Tamil or English. Both work.</span>
            <span>·</span>
            <span className="font-tamil">தமிழ் அல்லது ஆங்கிலம். இரண்டும் வேலை செய்யும்.</span>
          </div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] text-[#7d8179]">
            QUERY PARSER ACTIVE
          </span>
        </div>
      </div>
    </div>
  );
}
