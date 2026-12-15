/** Editor skeleton: the same frame as the editor, while the page loads. */
export default function Loading() {
  return (
    <div className="grid h-dvh grid-rows-[56px_minmax(0,1fr)] overflow-hidden bg-ed-bg text-ed-ink">
      <div className="flex items-center gap-3 border-b border-white/8 bg-[linear-gradient(180deg,#030c06,#071a0e)] px-3.5">
        <i className="folio-mark" />
        <span className="h-3.5 w-28 animate-pulse rounded bg-white/8" />
      </div>
      <div className="grid min-h-0 grid-cols-[340px_minmax(0,1fr)_300px] max-[1100px]:grid-cols-[minmax(0,1fr)]">
        <div className="border-r border-white/8 bg-[linear-gradient(180deg,#0a1d11,#071509)] max-[1100px]:hidden" />
        <div className="flex items-start justify-center bg-[linear-gradient(180deg,#030d07_0%,#061a0d_100%)] p-7 max-[700px]:p-3">
          <div className="h-[70%] w-full max-w-[1000px] animate-pulse rounded-[10px] bg-white/5" />
        </div>
        <div className="border-l border-white/8 bg-[linear-gradient(180deg,#0a1d11,#071509)] max-[1100px]:hidden" />
      </div>
      <p className="sr-only" role="status">
        Loading the editor…
      </p>
    </div>
  );
}
