import type { NewsArticle } from "../../news.types";
import { formatRelativeTime } from "../formatters";
import { NewsImage } from "./NewsImage";

export function FeaturedStory({
  article,
  isTrending = false,
  isLatest = false,
  onPrevious,
  onNext,
  activeIndex = 0,
  totalStories = 1,
}: {
  article: NewsArticle;
  isTrending?: boolean;
  isLatest?: boolean;
  onPrevious: () => void;
  onNext: () => void;
  activeIndex?: number;
  totalStories?: number;
}) {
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

  return (
    <article
      className="featured-story relative h-full min-h-0 overflow-hidden bg-[#111722]"
      style={{ border: "0", borderRadius: "0", outline: "none", boxShadow: "none" }}
    >
      <NewsImage article={article} eager className="featured-image" />
      <div
        className="featured-shade absolute inset-0"
        aria-hidden="true"
      />

      <div className="featured-content absolute z-[2] left-[clamp(40px,4vw,150px)] top-1/2 w-[43.5%] max-w-[1180px] -translate-y-[48%]">
        <div className="mb-[clamp(10px,1.4vh,16px)] flex min-w-0 flex-wrap items-center gap-[12px]">
          {isTrending && (
            <span className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[#ff7a1a]/70 bg-[linear-gradient(90deg,rgba(125,31,12,0.94),rgba(89,24,13,0.88))] px-4 text-[13px] font-extrabold tracking-[0.08em] text-white shadow-[0_0_18px_rgba(255,92,18,0.12)]">
              <svg className="h-[20px] w-[20px] text-[#ff9d27]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13.6 2.2c.4 3.8-2.1 5.2-3.4 7.6-1 1.8-.4 3.4.6 4.5.1-2.3 1.4-3.8 3.1-5.1 1.1 1.8 3.1 3.8 3.1 7.1 0 3.1-2.3 5.7-5.6 5.7-4 0-6.8-2.8-6.8-6.7 0-4.7 3.5-7.1 5.1-10.8.6 2.1 1.1 3.1 2 3.9.4-2.2-.2-4.3 1.9-6.2Z" />
              </svg>
              TRENDING
            </span>
          )}
          {isLatest && !isTrending && (
            <span className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[#38bdf8]/70 bg-[linear-gradient(90deg,rgba(5,74,126,0.96),rgba(8,48,82,0.90))] px-4 text-[13px] font-extrabold tracking-[0.08em] text-white shadow-[0_0_18px_rgba(56,189,248,0.16)]">
              <span className="h-2 w-2 rounded-full bg-[#67d7ff] shadow-[0_0_10px_rgba(103,215,255,0.9)]" />
              LATEST NEWS
            </span>
          )}
          <span className="inline-flex h-[42px] items-center rounded-full border border-[#26baff]/60 bg-[#08243a]/80 px-4 text-[13px] font-extrabold tracking-[0.04em] text-[#8edcff] shadow-[0_0_18px_rgba(33,165,255,0.12)]">
            {article.category?.trim() || "Technology"}
          </span>
        </div>

        <h1 className="m-0 max-w-[20ch] font-['Space_Grotesk'] text-[clamp(42px,3.2vw,122px)] leading-[1.02] tracking-[-0.035em] text-white [text-wrap:balance] [text-shadow:0_4px_28px_rgba(0,0,0,0.28)]">
          {titleParts.length > 1 ? (
            <>
              <span className="text-[#50bdf8]">{titleParts[0]}</span>
              <span className="text-white">: {titleParts[1]}</span>
            </>
          ) : (
            <span>{article.title}</span>
          )}
        </h1>

        {usableDescription && (
          <p className="mt-[clamp(10px,1.5vh,28px)] mb-0 max-w-[62ch] text-[clamp(16px,1.15vw,40px)] leading-[1.38] text-[#d1dbea] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:3] overflow-hidden [text-shadow:0_2px_16px_rgba(0,0,0,0.32)]">
            {usableDescription}
          </p>
        )}

        <div className="mt-[clamp(14px,2vh,22px)] flex items-center gap-[14px] text-[clamp(13px,1.05vw,17px)] text-[#dbe7f5]">
          <span className="grid h-[36px] min-w-[36px] place-items-center rounded-full border border-[#62c9f8]/30 bg-[#1484c4]/20 px-2 font-extrabold uppercase text-[#7bd8ff]">
            {article.source.name.slice(0, 1)}
          </span>
          <strong className="font-extrabold text-white">{article.source.name}</strong>
          <span className="h-[24px] w-px bg-white/25" aria-hidden="true" />
          <time className="flex items-center gap-2" dateTime={article.publishedAt}>
            <svg className="h-[20px] w-[20px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            {formatRelativeTime(article.publishedAt)}
          </time>
        </div>
      </div>

      {totalStories > 1 && (
        <div className="absolute z-[3] bottom-[24px] left-[clamp(24px,3.2vw,52px)] flex items-center gap-[7px]" aria-label={`Story ${activeIndex + 1} of ${totalStories}`}>
          {Array.from({ length: Math.min(totalStories, 8) }).map((_, index) => (
            <span
              key={index}
              className={`h-[4px] rounded-full transition-all ${
                index === activeIndex % Math.min(totalStories, 8)
                  ? "w-[34px] bg-[#21a9ff]"
                  : "w-[24px] bg-white/55"
              }`}
            />
          ))}
        </div>
      )}

      <div className="featured-controls absolute z-[3] right-[18px] bottom-[18px] flex gap-[8px]">
        <button type="button" onClick={onPrevious} className="grid h-[46px] w-[46px] place-items-center rounded-[10px] border border-white/15 bg-[#080d16]/85 text-[28px] leading-none text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-md" aria-label="Previous story">
          ‹
        </button>
        <button type="button" onClick={onNext} className="grid h-[46px] w-[46px] place-items-center rounded-[10px] border border-white/15 bg-[#080d16]/85 text-[28px] leading-none text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-md" aria-label="Next story">
          ›
        </button>
      </div>
    </article>
  );
}
