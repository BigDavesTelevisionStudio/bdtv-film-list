"use client";

import { useSearchParams } from "next/navigation";
import { CheckCircle, Film, LayoutGrid, Tv } from "lucide-react";
import { ItemCard, type Item } from "@/components/ItemCard";
import { cn } from "@/lib/utils";
import { matchesFilter, parseFilter, type WatchlistFilter } from "@/lib/watchlistFilter";

const FILTERS = [
  { value: "all", label: "All", icon: LayoutGrid, color: "text-white" },
  { value: "film", label: "Films", icon: Film, color: "text-amber-400" },
  { value: "tv", label: "TV", icon: Tv, color: "text-blue-400" },
] as const;

/**
 * The public list with its Films / TV filter. The choice lives in the URL (?type=film),
 * so a filtered list can be linked to and survives a refresh.
 */
export function Watchlist({ items }: Readonly<{ items: Item[] }>) {
  const searchParams = useSearchParams();
  const filter = parseFilter(searchParams.get("type"));
  const visible = items.filter((item) => matchesFilter(item.type, filter));
  const watchedCount = visible.filter((item) => item.watched).length;

  const select = (value: WatchlistFilter) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all") params.delete("type");
    else params.set("type", value);
    const query = params.toString();
    // Every item is already on the page, so there is nothing to ask the server for
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Filter the list" className="flex flex-wrap gap-2">
          {FILTERS.map(({ value, label, icon: Icon, color }) => {
            const active = filter === value;
            const count = items.filter((item) => matchesFilter(item.type, value)).length;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => select(value)}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400",
                  active
                    ? "border-amber-400/60 bg-amber-400/15 text-white"
                    : "border-white/10 bg-white/5 text-[#a1a1a6] hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className={cn("h-3.5 w-3.5", color)} aria-hidden />
                {label}
                <span className="text-[#98989d]">{count}</span>
              </button>
            );
          })}
        </div>
        {watchedCount > 0 && (
          <p className="flex items-center gap-1.5 text-[13px] text-[#98989d]">
            <CheckCircle className="h-3.5 w-3.5 text-green-400" aria-hidden />
            {watchedCount} watched
          </p>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="py-16 text-center text-[15px] text-[#98989d]">
          No {filter === "film" ? "films" : "TV shows"} on the list yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {visible.map((item) => (
            <ItemCard key={item.id} item={item} isAdmin={false} />
          ))}
        </div>
      )}
    </>
  );
}
