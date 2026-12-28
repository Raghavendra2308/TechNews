import { useCallback, useEffect, useRef, useState } from "react";

type ReadyLocation = {
  status: "ready";
  city: string;
  source: "device" | "manual";
  storageWarning?: string;
};

type LocationState =
  | { status: "loading" }
  | ReadyLocation
  | { status: "error"; message: string };

const LOCATION_STORAGE_KEY = "techfeed.current-location.v1";
let locationPersistenceDisabled = false;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readSavedLocation(): ReadyLocation | null {
  if (typeof window === "undefined" || locationPersistenceDisabled) return null;

  try {
    const saved = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!saved) return null;

    const parsed: unknown = JSON.parse(saved);
    if (
      !isRecord(parsed) ||
      typeof parsed.city !== "string" ||
      (parsed.source !== "device" && parsed.source !== "manual")
    ) {
      throw new Error("Saved location has an invalid format");
    }

    const city = parsed.city.trim();
    if (!city || city.length > 100) {
      throw new Error("Saved location has an invalid city name");
    }

    return { status: "ready", city, source: parsed.source };
  } catch (error) {
    console.error("Could not load saved location", error);
    locationPersistenceDisabled = true;
    return null;
  }
}

function saveLocation(city: string, source: ReadyLocation["source"]): string | null {
  if (typeof window === "undefined" || locationPersistenceDisabled) {
    return "Could not save location; it may be lost after refresh";
  }

  try {
    window.localStorage.setItem(
      LOCATION_STORAGE_KEY,
      JSON.stringify({ city, source }),
    );
    return null;
  } catch (error) {
    console.error("Could not save selected location", error);
    locationPersistenceDisabled = true;
    return "Could not save location; it may be lost after refresh";
  }
}

function getCityName(payload: unknown): string | null {
  if (!isRecord(payload) || !isRecord(payload.address)) return null;

  let city: string | null = null;
  for (const key of [
    "city",
    "town",
    "village",
    "municipality",
    "city_district",
    "county",
  ]) {
    const value = payload.address[key];
    if (typeof value === "string" && value.trim()) {
      city = value.trim();
      break;
    }
  }

  const state = payload.address.state;
  const region = typeof state === "string" ? state.trim() : "";
  if (city && region && city.toLocaleLowerCase() !== region.toLocaleLowerCase()) {
    return `${city}, ${region}`;
  }

  return city || region || null;
}

export function DashboardHeader({ now }: { now: Date }) {
  const [isFullscreen, setIsFullscreen] = useState(
    () => Boolean(document.fullscreenElement),
  );
  const [location, setLocation] = useState<LocationState>(
    () => readSavedLocation() ?? { status: "loading" },
  );
  const shouldAutoDetectLocation = useRef(location.status !== "ready").current;
  const locationRequestId = useRef(0);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const requestLocation = useCallback(() => {
    const requestId = ++locationRequestId.current;
    const isCurrentRequest = () => requestId === locationRequestId.current;

    if (!window.isSecureContext) {
      setLocation({ status: "error", message: "Location requires HTTPS" });
      return;
    }

    if (!navigator.geolocation) {
      setLocation({ status: "error", message: "Location unavailable" });
      return;
    }

    setLocation({ status: "loading" });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!isCurrentRequest()) return;
        const query = new URLSearchParams({
          format: "jsonv2",
          lat: String(position.coords.latitude),
          lon: String(position.coords.longitude),
          zoom: "10",
          addressdetails: "1",
        });

        void fetch(
          `https://nominatim.openstreetmap.org/reverse?${query.toString()}`,
          { headers: { "Accept-Language": navigator.language } },
        )
          .then(async (response) => {
            if (!response.ok) {
              throw new Error(
                response.status === 429
                  ? "Location lookup busy"
                  : "Location lookup failed",
              );
            }
            return response.json();
          })
          .then((payload: unknown) => {
            if (!isCurrentRequest()) return;
            const city = getCityName(payload);
            if (!city) {
              setLocation({ status: "error", message: "City not found" });
              return;
            }

            const storageWarning = saveLocation(city, "device");
            setLocation({
              status: "ready",
              city,
              source: "device",
              ...(storageWarning ? { storageWarning } : {}),
            });
          })
          .catch((error: unknown) => {
            if (!isCurrentRequest()) return;
            setLocation({
              status: "error",
              message:
                error instanceof Error
                  ? error.message
                  : "Location lookup failed",
            });
          });
      },
      (error) => {
        if (!isCurrentRequest()) return;
        const message = {
          [GeolocationPositionError.PERMISSION_DENIED]: "Allow location",
          [GeolocationPositionError.POSITION_UNAVAILABLE]:
            "Enable device location",
          [GeolocationPositionError.TIMEOUT]: "Location timed out",
        }[error.code] ?? "Location unavailable";
        setLocation({ status: "error", message });
      },
      { enableHighAccuracy: false, maximumAge: 0, timeout: 15_000 },
    );
  }, []);

  useEffect(() => {
    if (!shouldAutoDetectLocation) return;
    const requestTimer = window.setTimeout(requestLocation, 0);
    return () => {
      window.clearTimeout(requestTimer);
      locationRequestId.current += 1;
    };
  }, [requestLocation, shouldAutoDetectLocation]);

  const selectManualLocation = useCallback(() => {
    const initialCity = location.status === "ready" ? location.city : "";
    const enteredCity = window.prompt(
      "Enter a city (for example Pune, Maharashtra). Leave blank to detect device location.",
      initialCity,
    );
    if (enteredCity === null) return;

    const city = enteredCity.trim();
    if (!city) {
      requestLocation();
      return;
    }
    if (city.length > 100) {
      setLocation({
        status: "error",
        message: "City name must be 100 characters or fewer",
      });
      return;
    }

    locationRequestId.current += 1;
    const storageWarning = saveLocation(city, "manual");
    setLocation({
      status: "ready",
      city,
      source: "manual",
      ...(storageWarning ? { storageWarning } : {}),
    });
  }, [location, requestLocation]);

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
     <a className="flex items-center no-underline" href="/" aria-label="TechFeed home">
       <span className="tv-company-name bg-gradient-to-r from-[#31a9ff] via-[#56d6ff] to-[#b7f4ff] bg-clip-text text-[clamp(28px,3vw,44px)] font-bold tracking-[-0.04em] text-transparent drop-shadow-[0_0_14px_rgba(49,169,255,0.35)]">TechFeed</span>
    </a>
  </div>
</div>


      <div className="tv-header-controls flex items-center gap-4 max-[680px]:gap-2">
        <span className="h-[22px] w-px bg-[#263449] max-[680px]:hidden" aria-hidden="true" />
        <time dateTime={now.toISOString()} className="text-[15px] font-semibold text-[#e6edf7] max-[680px]:hidden">
          {now.toLocaleDateString("en-IN", {
            weekday: "short",
            day: "2-digit",
            month: "short",
            year: "numeric",
          }).replace(/,/g, ",")}
        </time>
        <div className="tv-header-location-wrap">
          <button
            type="button"
            className="tv-header-location"
            onClick={selectManualLocation}
            aria-label={
              location.status === "ready"
                ? `Change location, currently ${location.city}`
                : location.status === "error"
                  ? "Enter city manually or retry device location"
                  : "Set location manually"
            }
            title={
              location.status === "error"
                ? `${location.message}. Click to enter a city manually.`
                : location.status === "ready"
                  ? location.storageWarning ??
                    "Change city manually. Leave blank to detect device location."
                  : "Set city manually or wait for device location."
            }
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span>
              {location.status === "ready"
                ? location.city
                : location.status === "loading"
                  ? "Locating..."
                  : "Set city manually"}
            </span>
          </button>
          {location.status === "ready" && location.source === "device" && (
            <a
              className="tv-header-location-attribution"
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              © OpenStreetMap contributors
            </a>
          )}
        </div>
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
