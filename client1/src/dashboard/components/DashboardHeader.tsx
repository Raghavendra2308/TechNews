import { useEffect, useState } from "react";

export function DashboardHeader({ theme, onThemeChange }: {
  theme: "dark" | "light";
  onThemeChange: () => void;
}) {
  const [now, setNow] = useState(() => new Date());
  const [isFullscreen, setIsFullscreen] = useState(
    () => Boolean(document.fullscreenElement),
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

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
        <a className="flex items-center no-underline" href="https://star-knowledge.com/" target="_blank" rel="noreferrer" aria-label="Star Knowledge">
          <img
            className="tv-brand-logo h-auto w-[clamp(150px,11vw,320px)] object-contain max-[680px]:w-[130px]"
            src="/star-knowledge-logo-official.webp"
            alt="Star Knowledge"
          />
        </a>
        <span className="h-[46px] w-px bg-[#263449]" aria-hidden="true" />
        <a className="flex items-center gap-[10px] no-underline text-[#f6f8fc]" href="/" aria-label="TechFeed home">
          <svg className="h-[38px] w-[38px] text-[#45b44b] max-[680px]:h-[30px] max-[680px]:w-[30px]" viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <circle cx="20" cy="20" r="3" fill="currentColor" />
            <path d="M13 13c-4 4-4 10 0 14M27 13c4 4 4 10 0 14M8 8c-7 7-7 17 0 24M32 8c7 7 7 17 0 24" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <span className="flex flex-col leading-none">
            <strong className="text-[29px] leading-none font-bold tracking-[-1.5px] max-[680px]:text-[21px]">
              Tech<span className="text-[#65c63a]">Feed</span>
            </strong>
            <small className="mt-[5px] text-[10px] font-semibold tracking-[0.03em] text-[#9daac0] max-[680px]:hidden">
              Technology News &amp; Insights
            </small>
          </span>
        </a>
      </div>

      <div className="tv-header-controls flex items-center gap-4 max-[680px]:gap-2">
        <span className="tv-header-live flex h-[34px] items-center gap-[7px] rounded-full border border-[#ff4057] px-3 text-[12px] font-extrabold tracking-[0.08em] text-[#ff6678] max-[680px]:h-[30px]">
          <i className="h-2 w-2 rounded-full bg-[#ff4057] shadow-[0_0_12px_rgba(255,64,87,0.8)]" />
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
        <span className="h-[22px] w-px bg-[#263449] max-[680px]:hidden" aria-hidden="true" />
        <time dateTime={now.toISOString()} className="min-w-[116px] whitespace-nowrap text-[15px] font-semibold tabular-nums text-[#e6edf7] max-[680px]:hidden">
          {now.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
          })}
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
        <button type="button" onClick={onThemeChange} className="flex h-[42px] w-[116px] items-center justify-center gap-2 rounded-[10px] border border-[#263449] bg-[#111827] px-[10px] text-[13px] font-bold text-[#dce6f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2583f5]" aria-label="Change theme">
          {theme === "dark" ? (
            <svg className="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M20.4 15.1A8.4 8.4 0 0 1 8.9 3.6a8.4 8.4 0 1 0 11.5 11.5Z" />
            </svg>
          ) : (
            <svg className="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="3.5" />
              <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
            </svg>
          )}
          <span>{theme === "dark" ? "Dark" : "Light"}</span>
          <svg className="h-[13px] w-[13px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m7 10 5 5 5-5" />
          </svg>
        </button>
      </div>
    </header>
  );
}
