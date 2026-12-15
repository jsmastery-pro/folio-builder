import type { SiteChange } from "@/lib/site/functions";

/**
 * What the AI routes stream to the editor, one JSON object per line. Changes are
 * site function calls: the editor applies each one with `applyChange`, the same
 * way the server already did.
 */
export type AiEvent =
  /** A line from the agent in the chat. */
  | { type: "message"; text: string }
  /** One line of a change card: the site function (or step) and what it did. */
  | { type: "step"; tool: string; summary: string }
  /** `css` comes with changes that add classes, so new sections arrive styled. */
  | { type: "change"; change: SiteChange; css?: string }
  /** A chat edit of one selected element: the editor puts it in place with `updateSection`. */
  | { type: "element"; sectionId: string; path: number[]; html: string }
  | { type: "done"; sections?: number; durationMs?: number }
  | { type: "error"; message: string };

/** Reads a stream of JSON lines. */
export async function* readAiEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AiEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let end;
    while ((end = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (line) yield JSON.parse(line) as AiEvent;
    }
    if (done) break;
  }
  if (buffer.trim()) yield JSON.parse(buffer) as AiEvent;
}

/** Turns an async run that emits events into a streaming response body. */
export function aiEventStream(
  run: (emit: (event: AiEvent) => void) => Promise<void>,
  onCancel: () => void,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let closed = false;
  return new ReadableStream({
    async start(controller) {
      const emit = (event: AiEvent) => {
        if (!closed) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        await run(emit);
      } finally {
        if (!closed) {
          closed = true;
          controller.close();
        }
      }
    },
    cancel() {
      closed = true;
      onCancel();
    },
  });
}
