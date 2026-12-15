"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Sparkles, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface EventSlide {
  id: string;
  src: string;
  tag: string;
  title: string;
  subtitle: string;
  dateLabel: string;
}

const RECENT_EVENT_SLIDES: EventSlide[] = [
  {
    id: "cover-overall-ranking",
    src: "/events/sangka-cover-overall-ranking.jpg",
    tag: "SANGKA 2026 • OVERALL RANKING",
    title: "Overall 4th Runner Up — CCIS Sangka 2026",
    subtitle:
      "Honoring our CCIS athletes, cultural performers, esports contenders, committees, and cheering constituents across Caraga State University.",
    dateLabel: "November 2026",
  },
  {
    id: "ccis-lights",
    src: "/events/sangka-highlight-ccis-lights.jpg",
    tag: "CULTURAL & NIGHT SHOWCASE",
    title: "CCIS Illuminated Banner & Spirit Showcase",
    subtitle:
      "Lighting up Sangka 2026 with CCIS pride — Lead with Integrity, Succeed through Unity.",
    dateLabel: "November 2026",
  },
  {
    id: "womens-bball-warmup",
    src: "/events/sangka-highlight-womens-bball-warmup.jpg",
    tag: "COURT HIGHLIGHTS",
    title: "CCIS Women's Basketball Squad",
    subtitle:
      "Preparation, discipline, and unity ahead of tip-off on the Sangka 2026 court.",
    dateLabel: "November 2026",
  },
  {
    id: "mens-volleyball",
    src: "/events/sangka-highlight-mens-volleyball.jpg",
    tag: "VOLLEYBALL ACTION",
    title: "CCIS Men's Volleyball — Double Block at the Net",
    subtitle:
      "High-flying defense and relentless teamwork representing CCIS on the court.",
    dateLabel: "November 2026",
  },
  {
    id: "womens-volleyball",
    src: "/events/sangka-highlight-womens-volleyball.jpg",
    tag: "VOLLEYBALL HIGHLIGHTS",
    title: "CCIS Women's Volleyball Contenders",
    subtitle:
      "Poise, grit, and determination in every set of Sangka 2026.",
    dateLabel: "November 2026",
  },
  {
    id: "ccis-jerseys",
    src: "/events/sangka-highlight-jerseys.jpg",
    tag: "TEAM SPIRIT",
    title: "Short & Play • Sweet and Play — CCIS Pride",
    subtitle:
      "Constituents and players showcasing iconic CCIS Sangka 2026 jerseys and camaraderie.",
    dateLabel: "November 2026",
  },
];

export function RecentEventsShowcase({
  isStaff = false,
}: {
  isStaff?: boolean;
}) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isHovered, setIsHovered] = React.useState(false);

  // Stay strictly on the Overall Ranking Cover (index 0) unless pointed by the cursor;
  // when hovered, smoothly cross-fade through the event highlights.
  React.useEffect(() => {
    if (!isHovered) {
      setActiveIndex(0);
      return;
    }

    const firstFadeTimer = window.setTimeout(() => {
      setActiveIndex(1);
    }, 550);

    const cycleInterval = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % RECENT_EVENT_SLIDES.length);
    }, 2800);

    function handleDeleteSlide(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    if (id.startsWith("custom-")) {
      const next = customSlides.filter((s) => s.id !== id);
      window.localStorage.setItem("ccislsg_recent_events", JSON.stringify(next));
      setCustomSlides(next);
    } else {
      try {
        const raw = window.localStorage.getItem("ccislsg_hidden_default_events");
        const parsed = raw ? JSON.parse(raw) : [];
        const nextHidden = Array.isArray(parsed) ? [...parsed, id] : [id];
        window.localStorage.setItem(
          "ccislsg_hidden_default_events",
          JSON.stringify(nextHidden)
        );
      } catch {
        // ignore
      }
    }
    window.dispatchEvent(new Event("ccislsg_recent_events_updated"));
    setActiveIndex(0);
  }

  return () => {
      window.clearTimeout(firstFadeTimer);
      window.clearInterval(cycleInterval);
    };
  }, [isHovered]);

  function handlePrev(e: React.MouseEvent) {
    e.stopPropagation();
    setActiveIndex(
      (prev) =>
        (prev - 1 + RECENT_EVENT_SLIDES.length) % RECENT_EVENT_SLIDES.length
    );
  }

  const [customSlides, setCustomSlides] = React.useState<EventSlide[]>([]);
  const [hiddenDefaultIds, setHiddenDefaultIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    const load = () => {
      try {
        const raw = window.localStorage.getItem("ccislsg_recent_events");
        const parsed = raw ? JSON.parse(raw) : [];
        setCustomSlides(Array.isArray(parsed) ? parsed : []);
        const hiddenRaw = window.localStorage.getItem(
          "ccislsg_hidden_default_events"
        );
        const hiddenParsed = hiddenRaw ? JSON.parse(hiddenRaw) : [];
        setHiddenDefaultIds(Array.isArray(hiddenParsed) ? hiddenParsed : []);
      } catch {
        setCustomSlides([]);
        setHiddenDefaultIds([]);
      }
    };
    load();
    window.addEventListener("ccislsg_recent_events_updated", load);
    window.addEventListener("storage", load);
    function handleDeleteSlide(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    if (id.startsWith("custom-")) {
      const next = customSlides.filter((s) => s.id !== id);
      window.localStorage.setItem("ccislsg_recent_events", JSON.stringify(next));
      setCustomSlides(next);
    } else {
      try {
        const raw = window.localStorage.getItem("ccislsg_hidden_default_events");
        const parsed = raw ? JSON.parse(raw) : [];
        const nextHidden = Array.isArray(parsed) ? [...parsed, id] : [id];
        window.localStorage.setItem(
          "ccislsg_hidden_default_events",
          JSON.stringify(nextHidden)
        );
      } catch {
        // ignore
      }
    }
    window.dispatchEvent(new Event("ccislsg_recent_events_updated"));
    setActiveIndex(0);
  }

  return () => {
      window.removeEventListener("ccislsg_recent_events_updated", load);
      window.removeEventListener("storage", load);
    };
  }, []);

  const slides = React.useMemo(
    () => [
      ...customSlides,
      ...RECENT_EVENT_SLIDES.filter((s) => !hiddenDefaultIds.includes(s.id)),
    ],
    [customSlides, hiddenDefaultIds]
  );

  function handleNext(e: React.MouseEvent) {
    e.stopPropagation();
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }

  const currentSlide =
    slides.length > 0 ? slides[activeIndex % slides.length] : null;

  function handleDeleteSlide(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    if (id.startsWith("custom-")) {
      const next = customSlides.filter((s) => s.id !== id);
      window.localStorage.setItem("ccislsg_recent_events", JSON.stringify(next));
      setCustomSlides(next);
    } else {
      try {
        const raw = window.localStorage.getItem("ccislsg_hidden_default_events");
        const parsed = raw ? JSON.parse(raw) : [];
        const nextHidden = Array.isArray(parsed) ? [...parsed, id] : [id];
        window.localStorage.setItem(
          "ccislsg_hidden_default_events",
          JSON.stringify(nextHidden)
        );
      } catch {
        // ignore
      }
    }
    window.dispatchEvent(new Event("ccislsg_recent_events_updated"));
    setActiveIndex(0);
  }

  if (!currentSlide) {
    return (
      <Card className="bg-ccis-paper">
        <CardHeader className="pb-3">
          <CardDescription>COLLEGE HIGHLIGHTS &amp; ACTIVITIES</CardDescription>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Sparkles className="h-4 w-4 text-ccis-orange" />
            Recent Events
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex aspect-[16/9] max-h-[500px] w-full items-center justify-center rounded-2xl border border-dashed border-ccis-ink/20 bg-ccis-cream/30 p-6 text-center">
            <p className="font-subtext text-sm text-ccis-espresso/75">
              No recent event photos uploaded yet.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-ccis-paper">
      <CardHeader className="pb-3">
        <CardDescription>COLLEGE HIGHLIGHTS &amp; ACTIVITIES</CardDescription>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Sparkles className="h-4 w-4 text-ccis-orange" />
          Recent Events
        </CardTitle>
      </CardHeader>

      <CardContent>
        {/* Single-Image Frame: Overall Ranking cover at rest; fades through events + black shadow only when pointed by cursor */}
        <div
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className="group relative aspect-[16/9] max-h-[500px] w-full cursor-pointer overflow-hidden rounded-2xl border border-ccis-ink/20 bg-neutral-950 transition-all duration-500 ease-out hover:-translate-y-1 hover:shadow-[0_28px_60px_-8px_rgba(0,0,0,0.9)]"
        >
          {/* Cross-Fading Full-Bleed Landscape Slides */}
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            function handleDeleteSlide(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    if (id.startsWith("custom-")) {
      const next = customSlides.filter((s) => s.id !== id);
      window.localStorage.setItem("ccislsg_recent_events", JSON.stringify(next));
      setCustomSlides(next);
    } else {
      try {
        const raw = window.localStorage.getItem("ccislsg_hidden_default_events");
        const parsed = raw ? JSON.parse(raw) : [];
        const nextHidden = Array.isArray(parsed) ? [...parsed, id] : [id];
        window.localStorage.setItem(
          "ccislsg_hidden_default_events",
          JSON.stringify(nextHidden)
        );
      } catch {
        // ignore
      }
    }
    window.dispatchEvent(new Event("ccislsg_recent_events_updated"));
    setActiveIndex(0);
  }

  return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                  isActive
                    ? "z-10 opacity-100"
                    : "pointer-events-none z-0 opacity-0"
                }`}
              >
                <img
                  src={slide.src}
                  alt={slide.title}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                />
              </div>
            );
          })}

          {/* Hover Black Shadow Vignette */}
          <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-black/90 via-black/35 to-black/10 opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100 group-hover:shadow-[inset_0_-140px_120px_-20px_rgba(0,0,0,0.95)]" />

          {/* Delete button for all slides (admin only) */}
          {isStaff && slides.length > 0 && (
            <button
              type="button"
              onClick={(e) => handleDeleteSlide(e, currentSlide.id)}
              aria-label="Delete event image"
              className="absolute right-3 top-3 z-30 flex items-center gap-1 rounded-full border border-white/25 bg-black/70 px-2.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm transition-all hover:bg-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          )}

          {/* Hover-Only Manual Prev / Next Arrows */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous event highlight"
            className="pointer-events-none absolute left-3 top-1/2 z-30 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white opacity-0 backdrop-blur-sm transition-all duration-300 hover:scale-105 hover:bg-black/90 group-hover:pointer-events-auto group-hover:opacity-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Next event highlight"
            className="pointer-events-none absolute right-3 top-1/2 z-30 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white opacity-0 backdrop-blur-sm transition-all duration-300 hover:scale-105 hover:bg-black/90 group-hover:pointer-events-auto group-hover:opacity-100"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* Hover-Only Fading Event Details & Progress Dots */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col justify-between gap-3 p-4 opacity-0 transition-opacity duration-500 ease-out group-hover:pointer-events-auto group-hover:opacity-100 sm:flex-row sm:items-end sm:p-6">
            <div key={currentSlide.id} className="max-w-2xl space-y-1">
              <div className="inline-flex items-center gap-2">
                <span className="rounded-full bg-ccis-orange px-2.5 py-0.5 font-subtext text-[10px] font-semibold uppercase tracking-widest text-white shadow-sm">
                  {currentSlide.tag}
                </span>
                <span className="font-subtext text-[11px] text-white/80">
                  {currentSlide.dateLabel}
                </span>
              </div>
              <h3 className="font-display text-2xl leading-tight text-white drop-shadow-md sm:text-3xl">
                {currentSlide.title}
              </h3>
              <p className="line-clamp-2 font-headline text-xs text-white/85 sm:text-sm">
                {currentSlide.subtitle}
              </p>
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-end">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex(idx);
                  }}
                  aria-label={`View ${s.title}`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === activeIndex
                      ? "w-7 bg-ccis-orange"
                      : "w-2 bg-white/50 hover:bg-white/90"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
