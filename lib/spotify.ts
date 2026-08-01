import type {
  ArtistResult,
  CopyrightLine,
  Release,
  ReleaseType,
} from "@/lib/types";

const SPOTIFY_API_BASE_URL = "https://api.spotify.com/v1";
const SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
const SPOTIFY_DETAIL_CONCURRENCY = 4;
const SPOTIFY_ARTIST_ID_PATTERN = /^[A-Za-z0-9]{22}$/;

let cachedAccessToken: { value: string; expiresAt: number } | null = null;

type SpotifyErrorCode =
  | "SPOTIFY_NOT_CONFIGURED"
  | "SPOTIFY_AUTH_FAILED"
  | "SPOTIFY_ARTIST_NOT_FOUND"
  | "SPOTIFY_RATE_LIMITED"
  | "SPOTIFY_UPSTREAM_ERROR";

export class SpotifyApiError extends Error {
  constructor(
    public readonly code: SpotifyErrorCode,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "SpotifyApiError";
  }
}

type SpotifyImage = {
  url: string;
  height?: number | null;
  width?: number | null;
};

type SpotifyArtist = {
  id: string;
  name: string;
  images?: SpotifyImage[];
  external_urls?: { spotify?: string };
  followers?: { total?: number };
};

type SpotifyAlbumSummary = {
  id: string;
};

type SpotifyAlbumsPage = {
  items?: Array<SpotifyAlbumSummary | null>;
  next?: string | null;
  total?: number;
};

type SpotifyCopyright = {
  text?: string;
  type?: string;
};

type SpotifyAlbum = {
  id: string;
  name: string;
  album_type?: string;
  release_date?: string;
  release_date_precision?: string;
  total_tracks?: number;
  images?: SpotifyImage[];
  external_urls?: { spotify?: string };
  label?: string;
  copyrights?: SpotifyCopyright[];
};

type SpotifyTokenResponse = {
  access_token?: string;
  expires_in?: number;
};

/**
 * Extracts an artist ID from standard and localized Spotify artist links.
 * Spotify URIs are accepted as a convenience for links copied from the desktop app.
 */
export function parseSpotifyArtistUrl(value: string): string | null {
  const input = value.trim();
  const uriMatch = input.match(/^spotify:artist:([A-Za-z0-9]{22})$/i);

  if (uriMatch) {
    return uriMatch[1];
  }

  let parsed: URL;

  try {
    parsed = new URL(input);
  } catch {
    return null;
  }

  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    !["open.spotify.com", "www.open.spotify.com"].includes(
      parsed.hostname.toLowerCase(),
    )
  ) {
    return null;
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  const artistIndex = segments[0]?.toLowerCase().startsWith("intl-") ? 1 : 0;

  if (segments[artistIndex]?.toLowerCase() !== "artist") {
    return null;
  }

  const artistId = segments[artistIndex + 1];
  return artistId && SPOTIFY_ARTIST_ID_PATTERN.test(artistId)
    ? artistId
    : null;
}

function getSpotifyMarket(): string {
  const configuredMarket = process.env.SPOTIFY_MARKET?.trim().toUpperCase();
  return configuredMarket && /^[A-Z]{2}$/.test(configuredMarket)
    ? configuredMarket
    : "VN";
}

async function getAccessToken(): Promise<string> {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now()) {
    return cachedAccessToken.value;
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    throw new SpotifyApiError(
      "SPOTIFY_NOT_CONFIGURED",
      "Spotify API chưa được kết nối. Hãy điền Client ID và Client Secret vào .env.local, hoặc dùng bản demo.",
      503,
    );
  }

  let response: Response;

  try {
    response = await fetch(SPOTIFY_TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ grant_type: "client_credentials" }),
      cache: "no-store",
    });
  } catch {
    throw new SpotifyApiError(
      "SPOTIFY_UPSTREAM_ERROR",
      "Không thể kết nối tới Spotify. Vui lòng thử lại sau.",
      502,
    );
  }

  if (!response.ok) {
    throw new SpotifyApiError(
      "SPOTIFY_AUTH_FAILED",
      "Không thể xác thực với Spotify. Vui lòng kiểm tra cấu hình máy chủ.",
      502,
    );
  }

  const payload = (await readJson(response)) as SpotifyTokenResponse | null;

  if (!payload?.access_token) {
    throw new SpotifyApiError(
      "SPOTIFY_AUTH_FAILED",
      "Spotify không trả về thông tin xác thực hợp lệ.",
      502,
    );
  }

  const expiresInSeconds = Math.max(60, payload.expires_in ?? 3_600);
  cachedAccessToken = {
    value: payload.access_token,
    expiresAt: Date.now() + (expiresInSeconds - 60) * 1_000,
  };

  return payload.access_token;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new SpotifyApiError(
      "SPOTIFY_UPSTREAM_ERROR",
      "Spotify trả về dữ liệu không hợp lệ. Vui lòng thử lại sau.",
      502,
    );
  }
}

async function spotifyRequest<T>(
  path: string,
  accessToken: string,
  notFoundMessage?: string,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${SPOTIFY_API_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
  } catch {
    throw new SpotifyApiError(
      "SPOTIFY_UPSTREAM_ERROR",
      "Không thể kết nối tới Spotify. Vui lòng thử lại sau.",
      502,
    );
  }

  if (response.status === 404 && notFoundMessage) {
    throw new SpotifyApiError(
      "SPOTIFY_ARTIST_NOT_FOUND",
      notFoundMessage,
      404,
    );
  }

  if (response.status === 429) {
    throw new SpotifyApiError(
      "SPOTIFY_RATE_LIMITED",
      "Spotify đang giới hạn số lượt truy cập. Vui lòng chờ một chút rồi thử lại.",
      429,
    );
  }

  if (!response.ok) {
    throw new SpotifyApiError(
      "SPOTIFY_UPSTREAM_ERROR",
      "Spotify tạm thời không thể trả về dữ liệu phát hành.",
      502,
    );
  }

  return (await readJson(response)) as T;
}

async function fetchAllAlbumIds(
  artistId: string,
  accessToken: string,
): Promise<string[]> {
  const albumIds = new Set<string>();
  const market = getSpotifyMarket();
  let offset = 0;
  let hasNextPage = true;

  while (hasNextPage) {
    const params = new URLSearchParams({
      include_groups: "album,single",
      market,
      // Spotify Development Mode currently caps this endpoint at 10 items.
      limit: "10",
      offset: String(offset),
    });
    const page = await spotifyRequest<SpotifyAlbumsPage>(
      `/artists/${encodeURIComponent(artistId)}/albums?${params}`,
      accessToken,
      "Không tìm thấy nghệ sĩ này trên Spotify.",
    );
    const items = Array.isArray(page.items) ? page.items : [];

    for (const album of items) {
      if (album?.id) {
        albumIds.add(album.id);
      }
    }

    offset += items.length;
    hasNextPage = Boolean(page.next) && items.length > 0;
  }

  return [...albumIds];
}

async function fetchFullAlbums(
  albumIds: string[],
  accessToken: string,
): Promise<SpotifyAlbum[]> {
  const albums: SpotifyAlbum[] = [];
  const market = getSpotifyMarket();

  // The batch Albums endpoint is unavailable in Spotify's current Development
  // Mode, so enrich each release with a deliberately small concurrency window.
  for (let index = 0; index < albumIds.length; index += SPOTIFY_DETAIL_CONCURRENCY) {
    const window = albumIds.slice(index, index + SPOTIFY_DETAIL_CONCURRENCY);
    const responses = await Promise.all(
      window.map((albumId) =>
        spotifyRequest<SpotifyAlbum>(
          `/albums/${encodeURIComponent(albumId)}?market=${encodeURIComponent(market)}`,
          accessToken,
        ),
      ),
    );

    albums.push(...responses.filter((album) => Boolean(album.id)));
  }

  return albums;
}

function normalizeDatePrecision(
  precision: string | undefined,
  releaseDate: string,
): Release["datePrecision"] {
  if (precision === "year" || precision === "month" || precision === "day") {
    return precision;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) return "day";
  if (/^\d{4}-\d{2}$/.test(releaseDate)) return "month";
  return "year";
}

function getReleaseType(album: SpotifyAlbum): ReleaseType {
  if (/\bEP\b/i.test(album.name)) {
    return "ep";
  }

  if (album.album_type?.toLowerCase() === "single") {
    return (album.total_tracks ?? 0) <= 1 ? "track" : "ep";
  }

  return "album";
}

function normalizeCopyrights(
  copyrights: SpotifyCopyright[] | undefined,
): CopyrightLine[] {
  const seen = new Set<string>();
  const lines: CopyrightLine[] = [];

  for (const item of copyrights ?? []) {
    if ((item.type !== "C" && item.type !== "P") || !item.text?.trim()) {
      continue;
    }

    const text = item.text.trim();
    const key = `${item.type}:${text}`;

    if (!seen.has(key)) {
      seen.add(key);
      lines.push({ type: item.type, text });
    }
  }

  return lines;
}

function normalizeAlbum(album: SpotifyAlbum): Release {
  const releaseDate = album.release_date?.trim() || "";

  return {
    id: album.id,
    name: album.name,
    type: getReleaseType(album),
    releaseDate,
    datePrecision: normalizeDatePrecision(
      album.release_date_precision,
      releaseDate,
    ),
    totalTracks: Math.max(0, album.total_tracks ?? 0),
    imageUrl: album.images?.[0]?.url ?? null,
    externalUrl:
      album.external_urls?.spotify ??
      `https://open.spotify.com/album/${encodeURIComponent(album.id)}`,
    label: album.label?.trim() || "Chưa có thông tin",
    copyrights: normalizeCopyrights(album.copyrights),
  };
}

function sortableDate(release: Release): string {
  if (!release.releaseDate) return "0000-00-00";
  if (release.datePrecision === "year") return `${release.releaseDate}-01-01`;
  if (release.datePrecision === "month") return `${release.releaseDate}-01`;
  return release.releaseDate;
}

function sortReleasesNewestFirst(releases: Release[]): Release[] {
  return [...releases].sort((left, right) => {
    const dateComparison = sortableDate(right).localeCompare(sortableDate(left));

    if (dateComparison !== 0) return dateComparison;
    return left.name.localeCompare(right.name, "vi");
  });
}

export async function fetchSpotifyArtistReleases(
  artistId: string,
): Promise<ArtistResult> {
  if (!SPOTIFY_ARTIST_ID_PATTERN.test(artistId)) {
    throw new SpotifyApiError(
      "SPOTIFY_ARTIST_NOT_FOUND",
      "Mã nghệ sĩ Spotify không hợp lệ.",
      400,
    );
  }

  const accessToken = await getAccessToken();
  const [artist, albumIds] = await Promise.all([
    spotifyRequest<SpotifyArtist>(
      `/artists/${encodeURIComponent(artistId)}`,
      accessToken,
      "Không tìm thấy nghệ sĩ này trên Spotify.",
    ),
    fetchAllAlbumIds(artistId, accessToken),
  ]);
  const fullAlbums = await fetchFullAlbums(albumIds, accessToken);
  const uniqueAlbums = new Map<string, SpotifyAlbum>();

  for (const album of fullAlbums) {
    uniqueAlbums.set(album.id, album);
  }

  return {
    artist: {
      id: artist.id,
      name: artist.name,
      imageUrl: artist.images?.[0]?.url ?? null,
      externalUrl:
        artist.external_urls?.spotify ??
        `https://open.spotify.com/artist/${encodeURIComponent(artist.id)}`,
      ...(typeof artist.followers?.total === "number"
        ? { followers: artist.followers.total }
        : {}),
    },
    releases: sortReleasesNewestFirst(
      [...uniqueAlbums.values()].map(normalizeAlbum),
    ),
    source: "spotify",
    fetchedAt: new Date().toISOString(),
  };
}
