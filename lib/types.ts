export type ReleaseType = "album" | "ep" | "track";

export type CopyrightLine = {
  type: "C" | "P";
  text: string;
};

export type Release = {
  id: string;
  name: string;
  type: ReleaseType;
  releaseDate: string;
  datePrecision: "year" | "month" | "day";
  totalTracks: number;
  imageUrl: string | null;
  externalUrl: string;
  label: string;
  copyrights: CopyrightLine[];
};

export type ArtistResult = {
  artist: {
    id: string;
    name: string;
    imageUrl: string | null;
    externalUrl: string;
    followers?: number;
  };
  releases: Release[];
  source: "spotify" | "demo";
  fetchedAt: string;
};

export type ApiError = {
  error: {
    code: string;
    message: string;
    retryAfterSeconds?: number;
  };
};

export type ReleasesApiResponse = { data: ArtistResult } | ApiError;
