import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * The public list without seasons and episodes, for the tile on enjoeneer.dev.
 * That site reads it through a rewrite, so it needs no CORS headers.
 */
export async function GET() {
  try {
    const items = await db.item.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        imdbId: true,
        title: true,
        type: true,
        poster: true,
        year: true,
        watched: true,
      },
    });
    return NextResponse.json(items, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
    });
  } catch (error) {
    console.error("GET /api/watchlist error:", error);
    return NextResponse.json({ error: "Failed to fetch the list" }, { status: 500 });
  }
}
