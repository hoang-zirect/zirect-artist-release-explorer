import type { ArtistResult, Release } from "@/lib/types";

export const DEMO_ARTIST_URL = "https://open.spotify.com/artist/demo";

const DEMO_RELEASES: Release[] = [
  {
    id: "demo-thanh-pho-sau-mua",
    name: "Thành Phố Sau Mưa",
    type: "track",
    releaseDate: "2026-07-18",
    datePrecision: "day",
    totalTracks: 1,
    imageUrl: null,
    externalUrl: "https://open.spotify.com/album/demo-thanh-pho-sau-mua",
    label: "Mây Trắng Records",
    copyrights: [
      { type: "C", text: "2026 Mây Trắng Records" },
      { type: "P", text: "2026 Mây Trắng Records" },
    ],
  },
  {
    id: "demo-cham-vao-binh-minh",
    name: "Chạm Vào Bình Minh EP",
    type: "ep",
    releaseDate: "2026-04-24",
    datePrecision: "day",
    totalTracks: 5,
    imageUrl: null,
    externalUrl: "https://open.spotify.com/album/demo-cham-vao-binh-minh",
    label: "Mây Trắng Records",
    copyrights: [
      { type: "C", text: "2026 Mây Trắng Records" },
      { type: "P", text: "2026 Linh Đan, under exclusive license to Mây Trắng Records" },
    ],
  },
  {
    id: "demo-nhung-ngay-lan-tron",
    name: "Những Ngày Lẩn Trốn",
    type: "album",
    releaseDate: "2025-10-03",
    datePrecision: "day",
    totalTracks: 11,
    imageUrl: null,
    externalUrl: "https://open.spotify.com/album/demo-nhung-ngay-lan-tron",
    label: "Mây Trắng Records",
    copyrights: [
      { type: "C", text: "2025 Mây Trắng Records" },
      { type: "P", text: "2025 Mây Trắng Records" },
    ],
  },
  {
    id: "demo-mot-dem-o-da-lat",
    name: "Một Đêm Ở Đà Lạt",
    type: "track",
    releaseDate: "2025-02-14",
    datePrecision: "day",
    totalTracks: 1,
    imageUrl: null,
    externalUrl: "https://open.spotify.com/album/demo-mot-dem-o-da-lat",
    label: "Độc Lập",
    copyrights: [
      { type: "C", text: "2025 Linh Đan" },
      { type: "P", text: "2025 Linh Đan" },
    ],
  },
  {
    id: "demo-dieu-em-chua-noi",
    name: "Điều Em Chưa Nói",
    type: "ep",
    releaseDate: "2024-08",
    datePrecision: "month",
    totalTracks: 4,
    imageUrl: null,
    externalUrl: "https://open.spotify.com/album/demo-dieu-em-chua-noi",
    label: "Mây Trắng Records",
    copyrights: [
      { type: "C", text: "2024 Mây Trắng Records" },
      { type: "P", text: "2024 Linh Đan" },
    ],
  },
  {
    id: "demo-mua-dau-tien",
    name: "Mùa Đầu Tiên",
    type: "album",
    releaseDate: "2023",
    datePrecision: "year",
    totalTracks: 9,
    imageUrl: null,
    externalUrl: "https://open.spotify.com/album/demo-mua-dau-tien",
    label: "Độc Lập",
    copyrights: [
      { type: "C", text: "2023 Linh Đan" },
      { type: "P", text: "2023 Linh Đan" },
    ],
  },
];

export function isDemoArtistUrl(value: string): boolean {
  const normalized = value.trim().toLowerCase().replace(/\/$/, "");

  return (
    normalized === "demo" ||
    normalized === "demo://artist" ||
    normalized === DEMO_ARTIST_URL.toLowerCase()
  );
}

export function createDemoArtistResult(): ArtistResult {
  return {
    artist: {
      id: "demo-linh-dan",
      name: "Linh Đan",
      imageUrl: null,
      externalUrl: DEMO_ARTIST_URL,
      followers: 128_640,
    },
    releases: DEMO_RELEASES.map((release) => ({
      ...release,
      copyrights: release.copyrights.map((line) => ({ ...line })),
    })),
    source: "demo",
    fetchedAt: new Date().toISOString(),
  };
}
