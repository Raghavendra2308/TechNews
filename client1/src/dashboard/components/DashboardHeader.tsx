import { useEffect, useState } from "react";

export function DashboardHeader({ now }: { now: Date }) {
  const [isFullscreen, setIsFullscreen] = useState(
    () => Boolean(document.fullscreenElement),
  );

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
  };

  return (
    <header className="tv-header absolute inset-x-0 top-0 z-40 h-[80px] px-[clamp(40px,4vw,150px)] flex min-w-0 items-center justify-between border-0 bg-transparent max-[680px]:h-[64px] max-[680px]:px-[14px]">
      <div className="tv-header-left flex items-center gap-3 max-[680px]:gap-2">
        <div className="tv-company-logo">
          <a className="flex items-center no-underline" href="https://star-knowledge.com/" target="_blank" rel="noreferrer" aria-label="Star Knowledge">
            <span className="tv-company-name text-[29px] leading-none font-bold tracking-[-1.5px] max-[680px]:text-[21px]" aria-hidden="true">
              Star<span className="tv-company-name-last text-[#65c63a]">K</span>
            </span>
            <img className="tv-company-symbol" src="/star-knowledge-symbol.png" alt="" />
          </a>
          <a className="flex items-center no-underline text-[#f6f8fc]" href="/" aria-label="TechFeed home">
            <span className="flex flex-col leading-none">
              <strong className="text-[29px] leading-none font-bold tracking-[-1.5px] max-[680px]:text-[21px]">
                Tech<span className="text-[#65c63a]">Feed</span>
              </strong>
            </span>
          </a>
        </div>
      </div>

      <div className="tv-header-controls flex items-center gap-4 max-[680px]:gap-2">
        <span className="tv-header-live flex h-[34px] items-center gap-[7px] rounded-full border border-[#ff4057] px-3 text-[12px] font-extrabold tracking-[0.08em] text-[#ff6678] max-[680px]:h-[30px]">
          <i className="live-status-dot h-2 w-2 rounded-full bg-[#ff4057]" aria-hidden="true" />
          LIVE
        </span>
        <span className="h-[22px] w-px bg-[#263449] max-[680px]:hidden" aria-hidden="true" />
        <time dateTime={now.toISOString()} className="text-[15px] font-semibold text-[#e6edf7] max-[680px]:hidden">
          {now.toLocaleDateString("en-IN", {
            weekday: "short",
            day: "2-digit",
            month: "short",
            year: "numeric",
          }).replace(/,/g, ",")}
        </time>
        <button type="button" onClick={() => void toggleFullscreen()} className="grid h-[42px] w-[42px] place-items-center rounded-lg border border-[#263449] bg-[#111827] text-[#dce6f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2583f5]" aria-label="Toggle fullscreen" title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}>
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            {isFullscreen ? (
              <path d="M9 4v5H4M15 4v5h5M20 15h-5v5M9 20v-5H4" />
            ) : (
              <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
            )}
          </svg>
        </button>
      </div>
    </header>
  );
}
