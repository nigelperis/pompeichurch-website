import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import SearchIcon from "~/assets/icons/search.svg?react";
import ChevronClose from "~/assets/icons/cancel.svg?react";
import { Locale } from "~/enums/locale";
import type { Event } from "~/models/event";
import { searchEvents } from "~/services/events/event-search";
import type { FuzzySearchResult } from "~/services/search/fuzzy-search";
import { highlightSearchMatches } from "~/helpers/highlight-search-matches";
import { getPlaceholderImage } from "~/helpers/get-placeholder-image";
import { getNoResultsMessage } from "~/helpers/get-no-result-message";
import { getEventListPageUrl } from "~/helpers/get-event-list-page-url";

interface EventSearchProps {
  locale: Locale;
  associationSlug?: string;
}

/**
 * A search bar to search for events.
 *
 * @see {@link searchEvents} - The API call to fetch events based on the search query.
 */
export default function EventSearch({
  locale,
  associationSlug,
}: EventSearchProps) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<FuzzySearchResult<Event>[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [open, setOpen] = React.useState(false);
  const [navigating, setNavigating] = React.useState(false);

  const inputRef = React.useRef<HTMLInputElement>(null);

  const searchEventsMessage =
    locale === Locale.KOK ? "ಸೊದಪ್..." : "Search events...";

  React.useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      setOpen(false);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      setLoading(true);
      setOpen(true);

      try {
        const data = await searchEvents(query, associationSlug);
        if (!cancelled) {
          setResults(data);
          setActiveIndex(-1);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, associationSlug]);

  React.useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        handleClear();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  function handleClear() {
    setQuery("");
    setResults([]);
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!results.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const index = activeIndex >= 0 ? activeIndex : 0;
      setNavigating(true);
      getEventListPageUrl(results[index].item.id, locale, associationSlug).then(
        (url) => {
          window.location.href = url;
        },
      );
    }

    if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <Popover.Root
      open={open}
      modal={false}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) setActiveIndex(-1);
      }}
    >
      <div className="relative w-full max-w-md">
        <Popover.Anchor asChild>
          <div className="relative w-full">
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
              <SearchIcon width={18} height={18} />
            </div>

            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setResults([]);
                setActiveIndex(-1);
                setOpen(false);
                setQuery(e.target.value);
              }}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                if (query.trim().length >= 2 && results.length) setOpen(true);
              }}
              placeholder={searchEventsMessage}
              aria-label="Search events"
              aria-autocomplete="list"
              aria-expanded={open}
              maxLength={50}
              className="
                w-full
                border border-gray-300
                pl-10 pr-10 py-2
                focus:outline-none
                focus:ring-0
              "
            />

            {query && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
              >
                <ChevronClose width={18} height={18} />
              </button>
            )}
          </div>
        </Popover.Anchor>

        <Popover.Portal>
          <Popover.Content
            align="start"
            side="bottom"
            sideOffset={4}
            avoidCollisions={false}
            onOpenAutoFocus={(e) => e.preventDefault()}
            className="
              z-50
              w-(--radix-popover-trigger-width)
              border border-gray-300
              bg-white
            "
          >
            {loading && (
              <ul>
                {[1, 2, 3].map((i) => (
                  <li key={i} className="px-4 py-3 animate-pulse">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-3/4 bg-gray-200" />
                        <div className="h-3 w-1/2 bg-gray-100" />
                      </div>
                      <div className="h-13 w-13 rounded-full bg-gray-200" />
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {!loading && results.length > 0 && (
              <ul
                role="listbox"
                className={`max-h-64 overflow-y-auto ${
                  navigating ? "pointer-events-none opacity-60" : ""
                }`}
                onMouseLeave={() => setActiveIndex(-1)}
              >
                {results.map(({ item: event, matches }, index) => {
                  const titleField =
                    locale === Locale.KOK ? "konkaniTitle" : "englishTitle";
                  const title = event[titleField];

                  const shortDescription =
                    locale === Locale.KOK
                      ? event.shortDescriptionKok
                      : event.shortDescriptionEn;

                  const eventImage = event.eventImage?.url.startsWith(
                    "/event-media/",
                  )
                    ? event.eventImage.url
                    : event.eventImage?.formats?.thumbnail?.url
                      ? new URL(
                          event.eventImage.formats.thumbnail.url,
                          import.meta.env.PUBLIC_STRAPI_URL,
                        ).toString()
                      : getPlaceholderImage({
                          text: event.englishTitle,
                          width: 48,
                          height: 48,
                        });

                  return (
                    <li
                      key={event.id}
                      role="option"
                      aria-selected={activeIndex === index}
                      className={`flex cursor-pointer items-center gap-3 px-4 py-3 ${
                        activeIndex === index
                          ? "bg-gray-100"
                          : "hover:bg-gray-50"
                      }`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => {
                        setNavigating(true);
                        getEventListPageUrl(
                          event.id,
                          locale,
                          associationSlug,
                        ).then((url) => {
                          window.location.href = url;
                        });
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900">
                          {highlightSearchMatches(
                            title,
                            matches.find((match) => match.key === titleField)
                              ?.indices ?? [],
                          )}
                        </div>

                        {shortDescription && (
                          <div className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                            {shortDescription}
                          </div>
                        )}
                      </div>

                      <img
                        src={eventImage}
                        alt=""
                        loading="lazy"
                        className="h-13 w-13 shrink-0 rounded-full object-cover"
                      />
                    </li>
                  );
                })}
              </ul>
            )}

            {!loading && query.trim().length >= 2 && results.length === 0 && (
              <div className="p-4 text-center text-md text-gray-500 overflow-hidden">
                {getNoResultsMessage(query, locale)}
              </div>
            )}
          </Popover.Content>
        </Popover.Portal>
      </div>
    </Popover.Root>
  );
}
