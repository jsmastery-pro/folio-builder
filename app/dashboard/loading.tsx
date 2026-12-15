/** Dashboard skeleton: the same frame, while the sites load. */
export default function Loading() {
  return (
    <div className="min-h-dvh bg-ed-bg text-ed-ink">
      <div className="flex h-14 items-center gap-3 border-b border-white/8 bg-[linear-gradient(180deg,#030c06,#071a0e)] px-5">
        <i className="folio-mark" />
      </div>
      <div className="mx-auto w-full max-w-[1140px] px-7 pt-12 max-[640px]:px-4">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-white/8" />
        <div className="mt-12 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-[16/12] animate-pulse rounded-[16px] bg-white/5" />
          ))}
        </div>
      </div>
      <p className="sr-only" role="status">
        Loading your sites…
      </p>
    </div>
  );
}
