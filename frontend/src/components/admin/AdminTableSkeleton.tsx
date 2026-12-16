interface AdminTableSkeletonProps {
  rows?: number;
  columns?: number;
}

export function AdminTableSkeleton({
  rows = 5,
  columns = 5,
}: AdminTableSkeletonProps) {
  return (
    <div className="overflow-hidden border border-atelier-border bg-atelier-white">
      <div className="border-b border-atelier-border bg-atelier-surface px-4 py-3">
        <div className="h-3 w-40 animate-pulse bg-atelier-border" />
      </div>
      <div className="divide-y divide-atelier-border">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="grid gap-4 px-4 py-3.5"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div
                key={colIdx}
                className="h-4 animate-pulse bg-atelier-surface"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
