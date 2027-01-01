export type WatchlistFilter = "all" | "film" | "tv";

export function parseFilter(value: string | null | undefined): WatchlistFilter {
  return value === "film" || value === "tv" ? value : "all";
}

/** `type` is OMDB's: "movie" or "series". */
export function matchesFilter(type: string, filter: WatchlistFilter): boolean {
  if (filter === "all") return true;
  return filter === "tv" ? type === "series" : type === "movie";
}
