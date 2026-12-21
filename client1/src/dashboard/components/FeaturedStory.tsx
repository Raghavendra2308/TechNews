import { useEffect, useRef } from "react";
import type { NewsArticle } from "../../news.types";
import { formatAbsoluteTime, formatRelativeTime } from "../formatters";
import { LatestBadge } from "./LatestBadge";
import { NewsImage } from "./NewsImage";

export const FEATURE_ROTATION_INTERVAL_MS = 15_000;

export function FeaturedStory({
  article,
  isTrending = false,
  onPrevious,
  onNext,
  onDescriptionScrollChange,
  canGoPrevious = true,
  canGoNext = true,
  showProgress = false,
}: {
  article: NewsArticle;
  isTrending?: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onDescriptionScrollChange: (scrollable: boolean) => void;
  canGoPrevious?: boolean;
  canGoNext?: boolean;
  showProgress?: boolean;
}) {
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const onNextRef = useRef(onNext);
  onNextRef.current = onNext;
  const description = article.description?.trim();
  const usableDescription = description
    ? description
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;|&#160;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&#x27;|&#8217;|&#8216;/gi, "'")
        .replace(/&#x2F;|&#47;/gi, "/")
        .replace(/&#x26;/gi, "&")
        .replace(/&mdash;/gi, "—")
        .replace(/&ndash;/gi, "–")
        .replace(/&hellip;/gi, "…")
        .replace(/\s+/g, " ")
        .trim()
    : null;
  const titleSeparatorIndex = article.title.indexOf(":");
  const titleParts = titleSeparatorIndex >= 0
    ? [
        article.title.slice(0, titleSeparatorIndex),
        article.title.slice(titleSeparatorIndex + 1).trim(),
      ]
    : [article.title];

  useEffect(() => {
    const descriptionElement = descriptionRef.current;
    if (!descriptionElement) {
      onDescriptionScrollChange(false);
      return;
    }

    const tvLayout = window.matchMedia("(min-width: 1101px)");
    const displayedAt = performance.now();
    let animationFrame = 0;
    let startedAt = 0;
    let pauseUntil = 0;
    let reachedEndAt = 0;
    const advanceAfterScroll = () => {
      onDescriptionScrollChange(false);
      onNextRef.current();
    };
    const descriptionStyle = getComputedStyle(descriptionElement);
    const fontSize = Number.parseFloat(descriptionStyle.fontSize);
    const lineHeight = Number.parseFloat(descriptionStyle.lineHeight);
    const pixelsPerSecond =
      (Number.isFinite(lineHeight) ? lineHeight : fontSize * 1.45) / 5;

    const animate = (time: number) => {
      if (time < pauseUntil) {
        animationFrame = requestAnimationFrame(animate);
        return;
      }

      const maxScroll = descriptionElement.scrollHeight - descriptionElement.clientHeight;
      if (maxScroll <= 1) return;

      if (reachedEndAt) {
        if (
          time - reachedEndAt >= 2_500 &&
          time - displayedAt >= FEATURE_ROTATION_INTERVAL_MS
        ) {
          advanceAfterScroll();
          return;
        }
      } else {
        if (!startedAt) startedAt = time;
        descriptionElement.scrollTop = Math.min(
          ((time - startedAt) / 1_000) * pixelsPerSecond,
          maxScroll,
        );
        if (descriptionElement.scrollTop >= maxScroll - 1) {
          reachedEndAt = time;
        }
      }

      animationFrame = requestAnimationFrame(animate);
    };

    const startScrolling = () => {
      cancelAnimationFrame(animationFrame);
      descriptionElement.scrollTop = 0;
      startedAt = 0;
      reachedEndAt = 0;
      const isScrollable = tvLayout.matches &&
        descriptionElement.scrollHeight > descriptionElement.clientHeight + 1;
      onDescriptionScrollChange(isScrollable);
      if (isScrollable) {
        pauseUntil = performance.now() + 5_000;
        animationFrame = requestAnimationFrame(animate);
      }
    };

    const resizeObserver = new ResizeObserver(startScrolling);
    resizeObserver.observe(descriptionElement);
    startScrolling();
    window.addEventListener("resize", startScrolling);
    tvLayout.addEventListener("change", startScrolling);

    return () => {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      window.removeEventListener("resize", startScrolling);
      tvLayout.removeEventListener("change", startScrolling);
      onDescriptionScrollChange(false);
    };
  }, [article.id, onDescriptionScrollChange, usableDescription]);

  return (
    <article
      className="featured-story relative h-full min-h-0 overflow-hidden bg-[#111722]"
      style={{ border: "0", borderRadius: "0", outline: "none", boxShadow: "none" }}
    >
      <NewsImage
        article={article}
        eager
        className="featured-image"
      />
      <div
        className="featured-shade absolute inset-0"
        aria-hidden="true"
      />

      <div className="featured-content absolute z-[2] left-[clamp(40px,4vw,150px)] top-1/2 w-[43.5%] max-w-[1180px]">
        <div className="mb-[clamp(10px,1.4vh,16px)] flex min-w-0 flex-wrap items-center gap-[12px]">
          {isTrending && (
            <span className="featured-badge inline-flex h-[42px] items-center gap-2 rounded-full border border-[#ff7a1a]/70 bg-[linear-gradient(90deg,rgba(125,31,12,0.94),rgba(89,24,13,0.88))] px-4 text-[13px] font-extrabold tracking-[0.08em] text-white shadow-[0_0_18px_rgba(255,92,18,0.12)]">
              <svg className="h-[20px] w-[20px] text-[#ff9d27]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13.6 2.2c.4 3.8-2.1 5.2-3.4 7.6-1 1.8-.4 3.4.6 4.5.1-2.3 1.4-3.8 3.1-5.1 1.1 1.8 3.1 3.8 3.1 7.1 0 3.1-2.3 5.7-5.6 5.7-4 0-6.8-2.8-6.8-6.7 0-4.7 3.5-7.1 5.1-10.8.6 2.1 1.1 3.1 2 3.9.4-2.2-.2-4.3 1.9-6.2Z" />
              </svg>
              TRENDING
            </span>
          )}
          <span className="featured-badge featured-category-badge inline-flex h-[42px] items-center rounded-full border border-white bg-white/70 px-4 text-[13px] font-medium tracking-[0.04em] text-[#111722]">
            {article.category?.trim() || "Technology"}
          </span>
          <LatestBadge publishedAt={article.publishedAt} />
        </div>

        <h1 className="featured-title m-0 max-w-[20ch] font-['Space_Grotesk'] text-[clamp(42px,3.2vw,122px)] leading-[1.02] tracking-[-0.035em] text-white [text-wrap:balance] [overflow-wrap:anywhere] [text-shadow:0_4px_28px_rgba(0,0,0,0.28)]">
          {titleParts.length > 1 ? (
            <>
              <span className="text-[#50bdf8]">{titleParts[0]}</span>
              <span className="text-white">: {titleParts[1]}</span>
            </>
          ) : (
            <span>{article.title}</span>
          )}
        </h1>

        <div className="featured-description-row">
          {usableDescription && (
            <p
              ref={descriptionRef}
              tabIndex={0}
              className="featured-description mt-[clamp(10px,1.5vh,28px)] mb-0 max-w-[62ch] whitespace-pre-wrap break-words pr-2 text-[clamp(16px,1.15vw,24px)] leading-[1.45] text-[#c7e9b8] [text-shadow:0_2px_16px_rgba(0,0,0,0.32)]"
            >
              {usableDescription}
            </p>
          )}
        </div>

        <div className="featured-meta mt-[clamp(14px,2vh,22px)] flex items-center gap-[14px] text-[clamp(13px,1.05vw,17px)] text-[#dbe7f5]">
          <span className="featured-source-mark grid h-[36px] min-w-[36px] place-items-center rounded-full border border-[#62c9f8]/30 bg-[#1484c4]/20 px-2 font-extrabold uppercase text-[#7bd8ff]">
            {article.source.name.slice(0, 1)}
          </span>
          <strong className="font-extrabold text-[#8edcff]">
            {article.source.name.trim() || "Unknown source"}
          </strong>
          <span className="h-[24px] w-px bg-white/25" aria-hidden="true" />
          <time
            className="flex items-center gap-2"
            dateTime={article.publishedAt}
            title={formatAbsoluteTime(article.publishedAt)}
          >
            <svg className="h-[20px] w-[20px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            {formatRelativeTime(article.publishedAt)}
          </time>
          <button type="button" onClick={onPrevious} disabled={!canGoPrevious} className="featured-control grid h-[36px] w-[36px] place-items-center rounded-[8px] border border-white/15 bg-[#080d16]/85 text-[22px] leading-none text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-md transition-colors enabled:hover:text-[#65c63a] disabled:opacity-40" aria-label="Previous story">
              ‹
            </button>
          <div className="featured-controls inline-flex items-center gap-[8px]">
            <button type="button" onClick={onNext} disabled={!canGoNext} className="featured-control grid h-[36px] w-[36px] place-items-center rounded-[8px] border border-white/15 bg-[#080d16]/85 text-[22px] leading-none text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-md transition-colors enabled:hover:text-[#65c63a] disabled:opacity-40" aria-label="Next story">
              ›
            </button>
          </div>
        </div>
      </div>

      <img
        className="featured-brand-watermark"
        src="/star-knowledge-footer.webp"
        alt="Star Knowledge"
      />

      {showProgress && (
        <div className="featured-progress-track" aria-hidden="true">
          <span
            key={article.id}
            className="featured-progress-fill"
            style={{ animationDuration: `${FEATURE_ROTATION_INTERVAL_MS}ms` }}
          />
        </div>
      )}
    </article>
  );
}
