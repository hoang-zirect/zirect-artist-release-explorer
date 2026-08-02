"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type {
  ArtistResult,
  Release,
  ReleasesApiResponse,
  ReleaseType,
} from "@/lib/types";

type Filter = "all" | ReleaseType;
type SortOrder = "newest" | "oldest";

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "Tất cả" },
  { value: "album", label: "Album" },
  { value: "ep", label: "EP" },
  { value: "track", label: "Track" },
];

const TYPE_LABEL: Record<ReleaseType, string> = {
  album: "Album",
  ep: "EP",
  track: "Track",
};

const TYPE_CODE: Record<ReleaseType, string> = {
  album: "AL",
  ep: "EP",
  track: "TR",
};

function formatShortDate(date: string, precision = "day") {
  if (!date) return "—";
  const normalized = precision === "year" ? `${date}-01-01` : precision === "month" ? `${date}-01` : date;
  const parsed = new Date(`${normalized}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("vi-VN", {
    day: precision === "day" ? "2-digit" : undefined,
    month: precision === "year" ? undefined : "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(parsed);
}

function formatWeekday(date: string, precision = "day") {
  if (!date || precision !== "day") return "";
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    timeZone: "UTC",
  }).format(parsed);
}

function releaseYear(date: string) {
  return date?.slice(0, 4) || "Chưa rõ";
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function cleanCopyrightText(text: string, type: "C" | "P") {
  return text.replace(type === "C" ? /^\s*(?:©|\(C\))\s*/i : /^\s*(?:℗|\(P\))\s*/i, "");
}

function formatExportDate(date: string, precision: Release["datePrecision"]) {
  if (!date) return "";
  const [year, month, day] = date.split("-");
  if (precision === "day" && year && month && day) return `${day}/${month}/${year}`;
  if (precision === "month" && year && month) return `${month}/${year}`;
  return year || date;
}

function escapeCsvCell(value: string) {
  const normalized = value.replace(/\r?\n/g, " ").trim();
  const spreadsheetSafe = /^[=+\-@]/.test(normalized) ? `'${normalized}` : normalized;
  return `"${spreadsheetSafe.replace(/"/g, '""')}"`;
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6.75" />
      <path d="m16 16 4.25 4.25" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3v12M7.5 10.5 12 15l4.5-4.5M5 20h14" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10v6M12 7.25v.5" />
    </svg>
  );
}

function SpotifyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="spotify-icon">
      <circle cx="12" cy="12" r="10" fill="currentColor" stroke="none" />
      <path d="M6.8 9.2c3.7-1.1 7.7-.8 10.9.9M7.6 12.2c3.1-.8 6.6-.5 9.2.8M8.3 15c2.6-.6 5.2-.3 7.6.7" fill="none" stroke="#171916" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

function Cover({ release }: { release: Release }) {
  if (release.imageUrl) {
    return (
      <div className="release-cover">
        {/* Spotify artwork URLs are resolved by the server and intentionally rendered at source. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={release.imageUrl} alt={`Bìa ${release.name}`} />
      </div>
    );
  }

  const hue = Array.from(release.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360;
  return (
    <div className="release-cover cover-fallback" style={{ "--cover-hue": hue } as React.CSSProperties} aria-hidden="true">
      <span>{initials(release.name)}</span>
      <i />
    </div>
  );
}

function ArtistAvatar({ result }: { result: ArtistResult }) {
  if (result.artist.imageUrl) {
    return (
      <div className="artist-avatar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={result.artist.imageUrl} alt={`Chân dung ${result.artist.name}`} />
      </div>
    );
  }
  return (
    <div className="artist-avatar artist-avatar-fallback" aria-hidden="true">
      <span>{initials(result.artist.name)}</span>
    </div>
  );
}

function CopyrightCell({ release }: { release: Release }) {
  const cLine = release.copyrights.find((line) => line.type === "C")?.text;
  const pLine = release.copyrights.find((line) => line.type === "P")?.text;

  return (
    <div className="copyright-lines">
      <p title={cLine || "Nguồn không cung cấp thông tin ©"}>
        <span>©</span>
        {(cLine && cleanCopyrightText(cLine, "C")) || "Không có dữ liệu"}
      </p>
      <p title={pLine || "Nguồn không cung cấp thông tin ℗"}>
        <span>℗</span>
        {(pLine && cleanCopyrightText(pLine, "P")) || "Không có dữ liệu"}
      </p>
    </div>
  );
}

function ReleaseRow({ release, index }: { release: Release; index: number }) {
  const weekday = formatWeekday(release.releaseDate, release.datePrecision);

  return (
    <article className="release-row" style={{ "--delay": `${Math.min(index, 8) * 45}ms` } as React.CSSProperties}>
      <div className="release-main">
        <Cover release={release} />
        <div className="release-name-wrap">
          <p className="release-index">{String(index + 1).padStart(2, "0")}</p>
          <div>
            <h3>{release.name}</h3>
            <p className="release-label">{release.label || "Chưa có label"}</p>
          </div>
        </div>
      </div>
      <div className="release-type-cell">
        <span className={`type-badge type-${release.type}`}>
          <b>{TYPE_CODE[release.type]}</b>
          {TYPE_LABEL[release.type]}
        </span>
        <small>{release.totalTracks} {release.totalTracks === 1 ? "track" : "tracks"}</small>
      </div>
      <div className="release-date">
        <time dateTime={release.releaseDate}>
          {weekday && <span className="release-weekday">{weekday}</span>}
          <span>{formatShortDate(release.releaseDate, release.datePrecision)}</span>
        </time>
        <small>Ngày phát hành</small>
      </div>
      <CopyrightCell release={release} />
      <a className="release-link" href={release.externalUrl} target="_blank" rel="noreferrer" aria-label={`Mở ${release.name} trên Spotify`}>
        <ArrowUpRightIcon />
      </a>
    </article>
  );
}

function LoadingState() {
  return (
    <section className="loading-state" aria-live="polite" aria-label="Đang tải dữ liệu nghệ sĩ">
      <div className="skeleton skeleton-artist" />
      <div className="skeleton-lines">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-copy" />
      </div>
      <span>Đang đọc metadata từ Spotify…</span>
    </section>
  );
}

function EmptyIntroduction({ onDemo }: { onDemo: () => void }) {
  return (
    <section className="intro-grid" aria-label="Cách sử dụng">
      <article>
        <div className="intro-card-head"><i /> Artist source</div>
        <div className="intro-card-body">
          <span>01</span>
          <h3>Dán link artist</h3>
          <p>Hiện hỗ trợ trang nghệ sĩ Spotify. Khóa API luôn được giữ ở server.</p>
        </div>
      </article>
      <article>
        <div className="intro-card-head"><i /> Release engine</div>
        <div className="intro-card-body">
          <span>02</span>
          <h3>Chuẩn hoá release</h3>
          <p>Album, EP và track được gom, loại trùng và xếp theo ngày phát hành.</p>
        </div>
      </article>
      <article className="intro-demo-card">
        <div>
          <span className="ready-dot" />
          <p>Hệ thống demo đã sẵn sàng</p>
        </div>
        <button type="button" onClick={onDemo}><span>Mở bản phân tích mẫu</span> <ArrowIcon /></button>
      </article>
    </section>
  );
}

function CopyrightDialog({ onClose }: { onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="copyright-dialog" role="dialog" aria-modal="true" aria-labelledby="copyright-title">
        <button ref={closeButton} type="button" className="dialog-close" onClick={onClose} aria-label="Đóng bảng giải thích">×</button>
        <p className="eyebrow">Metadata guide</p>
        <h2 id="copyright-title">© và ℗ khác nhau thế nào?</h2>
        <div className="definition definition-c">
          <span>©</span>
          <div>
            <h3>Copyright</h3>
            <p>Dòng bản quyền cho tác phẩm hoặc nội dung được nêu trong metadata, có thể gồm artwork, phần ghi chú hoặc nội dung liên quan.</p>
          </div>
        </div>
        <div className="definition definition-p">
          <span>℗</span>
          <div>
            <h3>Phonogram copyright</h3>
            <p>Bản quyền của bản ghi âm (master recording) cụ thể, thường thuộc nghệ sĩ, label hoặc chủ sở hữu master.</p>
          </div>
        </div>
        <p className="dialog-note">Hai dòng này do nền tảng cung cấp. Việc hiển thị không thay thế cho tra cứu pháp lý chính thức.</p>
      </section>
    </div>
  );
}

export default function Home() {
  const autoDemoStarted = useRef(false);
  const [artistUrl, setArtistUrl] = useState("");
  const [result, setResult] = useState<ArtistResult | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [visibleCount, setVisibleCount] = useState(8);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [spotifyConfigured, setSpotifyConfigured] = useState<boolean | null>(null);
  const [showCopyrightHelp, setShowCopyrightHelp] = useState(false);

  const runSearch = async (url: string) => {
    setLoading(true);
    setError("");
    setVisibleCount(8);
    try {
      const response = await fetch("/api/releases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const responseText = await response.text();
      let payload: ReleasesApiResponse | null = null;

      try {
        payload = JSON.parse(responseText) as ReleasesApiResponse;
      } catch {
        // Vercel can return a plain-text platform error when a function is interrupted.
      }

      if (!response.ok || !payload || !("data" in payload)) {
        const apiMessage = payload && "error" in payload
          ? payload.error.message
          : response.status === 504
            ? "Máy chủ xử lý quá thời gian. Vui lòng thử lại sau."
            : response.status >= 500
              ? "Máy chủ tạm thời gặp lỗi. Vui lòng thử lại sau."
              : "Không thể tải dữ liệu lúc này.";
        throw new Error(apiMessage);
      }
      setResult(payload.data);
      setFilter("all");
      requestAnimationFrame(() => document.querySelector("#results")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (caught) {
      setError(
        caught instanceof TypeError
          ? "Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại."
          : caught instanceof Error
            ? caught.message
            : "Đã có lỗi xảy ra.",
      );
    } finally {
      setLoading(false);
    }
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!artistUrl.trim()) {
      setError("Hãy dán link trang nghệ sĩ Spotify trước.");
      return;
    }
    void runSearch(artistUrl.trim());
  };

  const openDemo = () => {
    setArtistUrl("");
    void runSearch("demo");
  };

  useEffect(() => {
    if (!autoDemoStarted.current && new URLSearchParams(window.location.search).get("demo") === "1") {
      autoDemoStarted.current = true;
      void runSearch("demo");
    }
    // `?demo=1` is a one-time preview hook; later form submissions remain manual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/releases", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (active) setSpotifyConfigured(Boolean(payload.configured));
      })
      .catch(() => {
        if (active) setSpotifyConfigured(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredReleases = useMemo(() => {
    if (!result) return [];
    const items = filter === "all" ? [...result.releases] : result.releases.filter((release) => release.type === filter);
    return items.sort((a, b) => {
      const comparison = a.releaseDate.localeCompare(b.releaseDate);
      return sortOrder === "newest" ? -comparison : comparison;
    });
  }, [filter, result, sortOrder]);

  const counts = useMemo(() => {
    const releases = result?.releases || [];
    return {
      all: releases.length,
      album: releases.filter((item) => item.type === "album").length,
      ep: releases.filter((item) => item.type === "ep").length,
      track: releases.filter((item) => item.type === "track").length,
    };
  }, [result]);

  const shownReleases = filteredReleases.slice(0, visibleCount);
  const dateRange = result?.releases.length
    ? `${releaseYear(result.releases[result.releases.length - 1].releaseDate)}—${releaseYear(result.releases[0].releaseDate)}`
    : "—";

  const exportCsv = () => {
    if (!result || filteredReleases.length === 0) return;

    const headers = ["Album/EP/Track", "Tên bản phát hành", "Ngày phát hành", "Thứ", "C", "P"];
    const rows = filteredReleases.map((release) => {
      const rights = (type: "C" | "P") =>
        release.copyrights
          .filter((line) => line.type === type)
          .map((line) => cleanCopyrightText(line.text, type))
          .join(" | ");

      return [
        TYPE_LABEL[release.type],
        release.name,
        formatExportDate(release.releaseDate, release.datePrecision),
        formatWeekday(release.releaseDate, release.datePrecision),
        rights("C"),
        rights("P"),
      ];
    });
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(blob);
    const artistSlug = result.artist.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "artist";
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = `${artistSlug}-releases.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
  };

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Zirect Releases — trang chủ">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="brand-logo" src="/brand/zirect-white.png" alt="Zirect" width="974" height="806" />
          <span className="brand-copy"><strong>Zirect</strong><small>Release analyzer</small></span>
        </a>
        <div className="header-actions">
          <span className={`provider-chip ${spotifyConfigured === false ? "provider-offline" : ""}`}>
            <SpotifyIcon />
            {spotifyConfigured === null ? "Checking API" : spotifyConfigured ? "Spotify ready" : "Demo mode"}
          </span>
          <button type="button" className="text-button" onClick={() => setShowCopyrightHelp(true)}>
            Metadata guide <InfoIcon />
          </button>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-kicker">
          <span>Zirect label · release intelligence</span>
        </div>
        <div className="hero-copy-grid">
          <h1>Every Release. One Artist Link.</h1>
          <div className="hero-description">
            <p>Analyze albums, EPs, and tracks by release date, label, and rights ownership.</p>
          </div>
        </div>
        <div className="hero-features" aria-label="Tính năng">
          <span><i /> Server-side processing</span>
          <span><i /> Metadata never stored</span>
          <span><i /> Automatic date sorting</span>
        </div>

        <div className="analysis-input-panel">
          <div className="analysis-input-head">
            <span><i /> Artist source</span>
            <small>Spotify URL</small>
          </div>
          <form className={`search-form ${error ? "has-error" : ""}`} onSubmit={submitSearch} noValidate>
            <div className="search-input-wrap">
              <SearchIcon />
              <label htmlFor="artist-url">Link trang nghệ sĩ Spotify</label>
              <input
                id="artist-url"
                type="url"
                value={artistUrl}
                onChange={(event) => setArtistUrl(event.target.value)}
                placeholder="https://open.spotify.com/artist/…"
                autoComplete="url"
                spellCheck={false}
                aria-describedby={error ? "search-error" : "search-hint"}
                aria-invalid={Boolean(error)}
              />
            </div>
            <button type="submit" className="search-submit" disabled={loading}>
              <span>{loading ? "Đang phân tích…" : "Start analysis"}</span>
              <ArrowIcon />
            </button>
          </form>
          <div className="search-meta">
            <p id={error ? "search-error" : "search-hint"} className={error ? "search-error" : "search-hint"} aria-live="polite">
              {error ? (
                <>{error} <button type="button" onClick={openDemo}>Dùng bản demo</button></>
              ) : spotifyConfigured === false ? (
                <>Spotify API chưa kết nối. <button type="button" onClick={openDemo}>Mở bản demo ngay</button></>
              ) : (
                <>Muốn xem trước? <button type="button" onClick={openDemo}>Dùng link mẫu</button></>
              )}
            </p>
            <p>Dữ liệu từ Spotify · không lưu lịch sử</p>
          </div>
        </div>
      </section>

      {loading ? <LoadingState /> : !result ? <EmptyIntroduction onDemo={openDemo} /> : (
        <section className="results-section" id="results">
          <div className="artist-panel">
            <div className="artist-panel-head">
              <span><i /> Artist analysis report</span>
              <small>{result.source === "demo" ? "Demo dataset" : "Live Spotify metadata"}</small>
            </div>
            <div className="artist-panel-art" aria-hidden="true">
              <span className="orbit orbit-one" />
              <span className="orbit orbit-two" />
              <span className="sound-wave">{Array.from({ length: 28 }).map((_, index) => <i key={index} />)}</span>
            </div>
            <ArtistAvatar result={result} />
            <div className="artist-identity">
              <span className="source-label"><SpotifyIcon /> {result.source === "demo" ? "Dữ liệu minh hoạ" : "Spotify artist"}</span>
              <h2>{result.artist.name}</h2>
              <a href={result.artist.externalUrl} target="_blank" rel="noreferrer">Mở hồ sơ <ArrowUpRightIcon /></a>
            </div>
            <dl className="artist-stats">
              <div><dt>Releases</dt><dd>{result.releases.length.toString().padStart(2, "0")}</dd></div>
              <div><dt>Khoảng thời gian</dt><dd>{dateRange}</dd></div>
              <div><dt>Nguồn</dt><dd>{result.source === "demo" ? "Demo" : "Spotify"}</dd></div>
            </dl>
          </div>

          <div className="data-note">
            <InfoIcon />
            <p><strong>Về thời gian phân phối:</strong> Spotify công khai <em>ngày phát hành</em>, không công khai thời điểm distributor giao file hoặc DSP nhập kho. Nhãn EP được suy ra từ metadata và tên release.</p>
            <button type="button" onClick={() => setShowCopyrightHelp(true)}>Hiểu © / ℗</button>
          </div>

          <div className="release-toolbar">
            <div>
              <p className="eyebrow">Release analysis · chronological report</p>
              <h2>Danh sách phát hành</h2>
            </div>
            <div className="toolbar-controls">
              <div className="filter-tabs" aria-label="Lọc theo loại bản phát hành">
                {FILTERS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={filter === item.value ? "active" : ""}
                    onClick={() => { setFilter(item.value); setVisibleCount(8); }}
                    aria-pressed={filter === item.value}
                  >
                    {item.label}<span>{counts[item.value]}</span>
                  </button>
                ))}
              </div>
              <label className="sort-select">
                <span>Sắp xếp</span>
                <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as SortOrder)}>
                  <option value="newest">Mới nhất</option>
                  <option value="oldest">Cũ nhất</option>
                </select>
              </label>
              <button
                type="button"
                className="export-button"
                onClick={exportCsv}
                disabled={filteredReleases.length === 0}
                aria-label={`Xuất ${filteredReleases.length} bản phát hành đang hiển thị sang CSV`}
              >
                <DownloadIcon />
                <span>Export CSV</span>
                <small>{filteredReleases.length}</small>
              </button>
            </div>
          </div>

          <div className="release-table">
            <div className="release-table-head" aria-hidden="true">
              <span>Bản phát hành</span><span>Loại</span><span>Ngày</span><span>© / ℗</span><span />
            </div>
            {shownReleases.length ? shownReleases.map((release, index) => (
              <ReleaseRow key={release.id} release={release} index={index} />
            )) : (
              <div className="no-results">
                <span>0</span>
                <h3>Chưa có {filter === "all" ? "bản phát hành" : TYPE_LABEL[filter]} trong danh sách này.</h3>
                <button type="button" onClick={() => setFilter("all")}>Xem tất cả</button>
              </div>
            )}
          </div>

          {visibleCount < filteredReleases.length && (
            <button type="button" className="load-more" onClick={() => setVisibleCount((count) => count + 8)}>
              Hiển thị thêm <span>{filteredReleases.length - visibleCount}</span> bản phát hành
              <ArrowIcon />
            </button>
          )}
          <p className="results-updated">Cập nhật lúc {new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(result.fetchedAt))}</p>
        </section>
      )}

      <footer>
        <a className="brand footer-brand" href="#top" aria-label="Zirect Releases — về đầu trang">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="brand-logo" src="/brand/zirect-white.png" alt="Zirect" width="974" height="806" />
          <span className="brand-copy"><strong>Zirect</strong><small>Release analyzer</small></span>
        </a>
        <p>Metadata không cần lộn xộn.<br />Tìm đúng release, đọc đúng quyền.</p>
        <button type="button" className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Về đầu trang ↑</button>
      </footer>

      {showCopyrightHelp && <CopyrightDialog onClose={() => setShowCopyrightHelp(false)} />}
    </main>
  );
}
