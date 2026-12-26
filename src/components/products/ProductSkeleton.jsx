export default function ProductSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-xl border border-border/80 bg-white sm:rounded-2xl"
        >
          <div className="aspect-[3/4] w-full animate-pulse bg-neutral-200" />
          <div className="space-y-1.5 p-2.5 sm:space-y-2 sm:p-4">
            <div className="h-2.5 w-1/3 animate-pulse rounded bg-neutral-200" />
            <div className="h-3.5 w-5/6 animate-pulse rounded bg-neutral-200" />
            <div className="h-3.5 w-16 animate-pulse rounded bg-neutral-200 pt-1" />
          </div>
        </div>
      ))}
    </div>
  );
}
