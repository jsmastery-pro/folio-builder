import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerPostHogLogs } = await import("./instrumentation-node");
    registerPostHogLogs();
  }
}

/** Sends every server error Next.js catches (pages, route handlers, server actions) to PostHog. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { captureServerError, distinctIdFromCookies } = await import("./lib/analytics/server");
  const cookie = request.headers.cookie;
  await captureServerError(err, {
    distinctId: distinctIdFromCookies(Array.isArray(cookie) ? cookie.join("; ") : cookie),
    properties: {
      path: request.path,
      method: request.method,
      route_path: context.routePath,
      route_type: context.routeType,
    },
  });
};
