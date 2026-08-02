import { NextResponse } from "next/server";
import { z } from "zod";

import { createDemoArtistResult, isDemoArtistUrl } from "@/lib/demo-data";
import {
  fetchSpotifyArtistReleases,
  parseSpotifyArtistUrl,
  SpotifyApiError,
} from "@/lib/spotify";
import type { ApiError, ReleasesApiResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const requestSchema = z
  .object({
    url: z.string().trim().min(1).max(2_048),
  })
  .strict();

function errorResponse(
  code: string,
  message: string,
  status: number,
  retryAfterSeconds?: number,
): NextResponse<ApiError> {
  const error: ApiError["error"] = {
    code,
    message,
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
  };

  return NextResponse.json(
    { error },
    {
      status,
      headers:
        retryAfterSeconds !== undefined
          ? { "Retry-After": String(retryAfterSeconds) }
          : undefined,
    },
  );
}

export async function GET() {
  const configured = Boolean(
    process.env.SPOTIFY_CLIENT_ID?.trim() &&
      process.env.SPOTIFY_CLIENT_SECRET?.trim(),
  );

  return NextResponse.json(
    { configured, provider: "spotify" },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(
  request: Request,
): Promise<NextResponse<ReleasesApiResponse>> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse(
      "INVALID_JSON",
      "Nội dung yêu cầu không phải JSON hợp lệ.",
      400,
    );
  }

  const parsedBody = requestSchema.safeParse(body);

  if (!parsedBody.success) {
    return errorResponse(
      "INVALID_REQUEST",
      "Vui lòng cung cấp trường url là một chuỗi hợp lệ.",
      400,
    );
  }

  const { url } = parsedBody.data;

  if (isDemoArtistUrl(url)) {
    return NextResponse.json({ data: createDemoArtistResult() });
  }

  const artistId = parseSpotifyArtistUrl(url);

  if (!artistId) {
    return errorResponse(
      "INVALID_SPOTIFY_URL",
      "Link chưa hợp lệ. Hãy dán link nghệ sĩ có dạng open.spotify.com/artist/…",
      400,
    );
  }

  try {
    const result = await fetchSpotifyArtistReleases(artistId);
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof SpotifyApiError) {
      return errorResponse(
        error.code,
        error.message,
        error.status,
        error.retryAfterSeconds,
      );
    }

    return errorResponse(
      "INTERNAL_ERROR",
      "Đã có lỗi ngoài dự kiến. Vui lòng thử lại sau.",
      500,
    );
  }
}
