import { cn } from "./ui";

const statusStyles = {
  available: "border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-emerald-400",
  reserved: "border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-400",
  allocated: "border-blue-300 bg-blue-50 text-blue-800 hover:border-blue-400",
};

export default function FloorPlan({ booths = [], onBoothClick, selectedId, compact = false }) {
  if (!booths.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-sm text-slate-500">
        No booths have been set up for this expo yet.
      </div>
    );
  }

  const maxX = Math.max(...booths.map((b) => Number(b.x) || 0));
  const maxY = Math.max(...booths.map((b) => Number(b.y) || 0));
  const cols = maxX + 1;
  const rows = maxY + 1;

  const byCell = new Map();
  for (const b of booths) {
    byCell.set(`${Number(b.y) || 0}:${Number(b.x) || 0}`, b);
  }

  const cellHeight = compact ? "min-h-[64px]" : "min-h-[92px]";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-emerald-300 bg-emerald-50" /> Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-amber-300 bg-amber-50" /> Reserved
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-blue-300 bg-blue-50" /> Allocated
        </span>
        <span className="text-slate-400">Floor plan · {rows} × {cols} grid</span>
      </div>

      <div
        className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: rows * cols }).map((_, i) => {
          const y = Math.floor(i / cols);
          const x = i % cols;
          const booth = byCell.get(`${y}:${x}`);
          if (!booth) {
            return (
              <div
                key={i}
                className={cn(
                  "flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white/40 text-[10px] text-slate-300",
                  cellHeight
                )}
              >
                —
              </div>
            );
          }
          const exhibitorName =
            booth.exhibitor?.company?.name || booth.exhibitor?.name || null;
          return (
            <button
              key={booth._id}
              onClick={() => onBoothClick?.(booth)}
              className={cn(
                "group flex flex-col items-start justify-between rounded-xl border p-2.5 text-left transition",
                cellHeight,
                statusStyles[booth.status] || "border-slate-300 bg-white text-slate-700",
                selectedId === booth._id && "ring-2 ring-indigo-500 ring-offset-2"
              )}
              title={exhibitorName ? `${booth.number} — ${exhibitorName}` : `Booth ${booth.number}`}
            >
              <span className="flex w-full items-start justify-between gap-1">
                <span className="text-xs font-bold">{booth.number}</span>
                <span className="text-[9px] font-medium uppercase tracking-wide opacity-70">
                  {booth.size}
                </span>
              </span>
              <span className="line-clamp-2 text-[10px] font-medium leading-tight opacity-90">
                {exhibitorName || (booth.status === "available" ? "Available" : booth.status)}
              </span>
              {!compact && (
                <span className="text-[9px] opacity-60">{booth.hall}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
