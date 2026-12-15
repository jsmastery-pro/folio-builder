"use client";

import { useState } from "react";

export function ErrorButtons() {
  const [status, setStatus] = useState("");

  return (
    <div className="flex flex-col items-start gap-3">
      <button
        type="button"
        className="rounded-full border px-4 py-2"
        onClick={() => {
          setStatus("Threw a browser error.");
          // Unhandled on purpose: posthog-js capture_exceptions picks it up.
          setTimeout(() => {
            throw new Error("Folio test error from the browser");
          });
        }}
      >
        Throw in the browser
      </button>
      <button
        type="button"
        className="rounded-full border px-4 py-2"
        onClick={async () => {
          const res = await fetch("/api/dev/error");
          setStatus(`Server answered ${res.status}.`);
        }}
      >
        Throw on the server
      </button>
      <p role="status" className="text-sm opacity-70">
        {status}
      </p>
    </div>
  );
}
