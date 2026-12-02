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

  const submitQuery = (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    pushRecentSearch(trimmed);
    onClose();
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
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
      className="fixed inset-0 z-50 bg-[#fcf9f5]/98 backdrop-blur-sm flex flex-col items-center px-4 md:px-12 pt-6 pb-8 overflow-y-auto"
    >
      <div className="w-full max-w-[min(92vw,960px)] bg-white rounded-[8px] border border-[#e5e2de] shadow-lg flex flex-col min-h-[min(540px,calc(100dvh-3rem))] max-h-[calc(100dvh-3rem)] overflow-y-auto justify-between p-6 md:px-10 md:py-8">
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
              className="size-[40px] rounded-[2px] flex items-center justify-center hover:bg-[#f6f3ef] cursor-pointer shrink-0 mt-0.5"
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
                className="w-full bg-transparent border-none outline-none font-semibold text-[20px] tracking-[-0.4px] text-[#1c1c1a] placeholder:text-[#5c5f5a]"
              />
              <p className="font-tamil text-[14px] md:text-[15px] text-[#5c5f5a] mt-0.5 leading-[24px]">
                &ldquo;வால்பாறை அருகில் அருவி&rdquo; என்று முயற்சிக்கவும்
              </p>
            </div>

            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSuggestions([]);
                  inputRef.current?.focus();
                }}
                aria-label="Clear search input"
                className="size-[40px] rounded-[2px] flex items-center justify-center hover:bg-[#f6f3ef] cursor-pointer shrink-0 mt-0.5"
              >
                <img src="/assets/figma/v2/s2-imgContainer1.svg" alt="" width={13} height={13} />
              </button>
            )}
          </form>

          <div className="h-px w-full bg-[#e5e2de]" />

          {isOffline && (
            <div className="my-6 p-4 rounded-[4px] bg-[#ffdad6]/40 border border-[#ba1a1a]/20 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-[#93000a]">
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
                className="font-mono text-[11px] font-bold uppercase tracking-[0.6px] text-[#003729] underline cursor-pointer"
              >
                {language === 'ta' ? 'சேமித்தவை' : 'Open Saved'}
              </button>
            </div>
          )}

          {/* Idle State: Recent Searches + Topics */}
          {!query.trim() && !isOffline && (
            <div className="divide-y divide-[#e5e2de]">
              {recent.length > 0 && (
                <section className="py-6">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="font-semibold tracking-[1.2px] uppercase text-[#5c5f5a]">
                        RECENT SEARCHES
                      </span>
                      <span className="font-mono text-[#c0c8c3]">/</span>
                      <span className="font-tamil text-[13px] text-[#5c5f5a]">சமீபத்திய தேடல்கள்</span>
                    </div>
                    <span className="font-mono text-[12px] text-[#5c5f5a]">SEC.00</span>
                  </div>
                  <div className="space-y-1">
                    {recent.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => submitQuery(item)}
                        className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between rounded-[2px] hover:bg-[#f6f3ef] text-left cursor-pointer"
                      >
                        <span className="text-[15px] font-medium text-[#1c1c1a]">{item}</span>
                        <img src="/assets/figma/v2/s2-imgContainer2.svg" alt="" width={11} height={11} />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="py-6">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-[12px]">
                    <span className="font-semibold tracking-[1.2px] uppercase text-[#5c5f5a]">
                      TOPICS
                    </span>
                    <span className="font-mono text-[#c0c8c3]">/</span>
                    <span className="font-tamil text-[13px] text-[#5c5f5a]">தலைப்புகள்</span>
                  </div>
                  <span className="font-mono text-[12px] text-[#5c5f5a]">SEC.03</span>
                </div>
                <div className="space-y-1">
                  {DEFAULT_TOPICS.map((topic) => (
                    <button
                      key={topic.query}
                      type="button"
                      onClick={() => submitQuery(topic.query)}
                      className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between rounded-[2px] hover:bg-[#f6f3ef] text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-[16px] font-semibold text-[#1c1c1a]">
                          {topic.labelEn}
                        </span>
                        <span className="font-mono text-[12px] text-[#c0c8c3]">/</span>
                        <span className="font-tamil text-[15px] text-[#5c5f5a]">
                          {topic.labelTa}
                        </span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-[12px] text-[#5c5f5a]">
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
            <div className="divide-y divide-[#e5e2de]">
              {isLoading && (
                <div className="py-8 font-mono text-[12px] text-[#5c5f5a]">
                  {language === 'ta' ? 'தேடுகிறது…' : 'QUERYING INDEX…'}
                </div>
              )}

              {!isLoading && suggestions.length === 0 && (
                <div className="py-6">
                  <button
                    type="button"
                    onClick={() => submitQuery(query)}
                    className="w-full min-h-[44px] px-3 py-2.5 flex items-center justify-between rounded-[4px] bg-[#f6f3ef] hover:bg-[#ebe8e4] cursor-pointer"
                  >
                    <span className="text-[15px] font-medium text-[#1c1c1a]">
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
                      <span className="font-semibold tracking-[1.2px] uppercase text-[#5c5f5a]">
                        PLACES
                      </span>
                      <span className="font-mono text-[#c0c8c3]">/</span>
                      <span className="font-tamil text-[13px] text-[#5c5f5a]">இடங்கள்</span>
                    </div>
                    <span className="font-mono text-[12px] text-[#5c5f5a]">SEC.01</span>
                  </div>
                  <div className="space-y-1">
                    {placeSuggestions.map((s, idx) => (
                      <button
                        key={`p-${s.slug ?? idx}`}
                        type="button"
                        onClick={() => handleSelectSuggestion(s)}
                        className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between rounded-[2px] hover:bg-[#f6f3ef] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[16px] font-semibold text-[#1c1c1a]">
                            {s.label}
                          </span>
                          <span className="font-mono text-[12px] text-[#c0c8c3]">/</span>
                          <span className="text-[14px] text-[#5c5f5a]">{s.subLabel}</span>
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
                      <span className="font-semibold tracking-[1.2px] uppercase text-[#5c5f5a]">
                        TOWNS
                      </span>
                      <span className="font-mono text-[#c0c8c3]">/</span>
                      <span className="font-tamil text-[13px] text-[#5c5f5a]">நகரங்கள்</span>
                    </div>
                    <span className="font-mono text-[12px] text-[#5c5f5a]">SEC.02</span>
                  </div>
                  <div className="space-y-1">
                    {townSuggestions.map((s, idx) => (
                      <button
                        key={`t-${s.slug ?? idx}`}
                        type="button"
                        onClick={() => handleSelectSuggestion(s)}
                        className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between rounded-[2px] hover:bg-[#f6f3ef] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[16px] font-semibold text-[#1c1c1a]">
                            {s.label}
                          </span>
                          <span className="font-mono text-[12px] text-[#c0c8c3]">/</span>
                          <span className="text-[14px] text-[#5c5f5a]">{s.subLabel}</span>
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
                      <span className="font-semibold tracking-[1.2px] uppercase text-[#5c5f5a]">
                        TOPICS
                      </span>
                      <span className="font-mono text-[#c0c8c3]">/</span>
                      <span className="font-tamil text-[13px] text-[#5c5f5a]">தலைப்புகள்</span>
                    </div>
                    <span className="font-mono text-[12px] text-[#5c5f5a]">SEC.03</span>
                  </div>
                  <div className="space-y-1">
                    {facetSuggestions.map((s, idx) => (
                      <button
                        key={`f-${idx}`}
                        type="button"
                        onClick={() => handleSelectSuggestion(s)}
                        className="w-full min-h-[44px] px-2 py-2 flex items-center justify-between rounded-[2px] hover:bg-[#f6f3ef] text-left cursor-pointer"
                      >
                        <span className="text-[16px] font-semibold text-[#1c1c1a]">{s.label}</span>
                        <div className="flex items-center gap-4">
                          <span className="font-mono text-[12px] text-[#5c5f5a]">{s.subLabel}</span>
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
        <div className="pt-6 border-t border-[#e5e2de] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[13px] text-[#5c5f5a]">
            <img src="/assets/figma/v2/s2-imgContainer3.svg" alt="" width={15} height={13} />
            <span>Tamil or English. Both work.</span>
            <span>·</span>
            <span className="font-tamil">தமிழ் அல்லது ஆங்கிலம். இரண்டும் வேலை செய்யும்.</span>
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.8px] text-[#5c5f5a]">
            QUERY PARSER ACTIVE
          </span>
        </div>
      </div>
    </div>
  );
}
