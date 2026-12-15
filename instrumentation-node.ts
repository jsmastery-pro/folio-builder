import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { SeverityNumber } from "@opentelemetry/api-logs";
import { resourceFromAttributes } from "@opentelemetry/resources";

// Sends PostHog logs over OTLP. Only lines emitted through the dedicated logger below
// are exported; the app's existing console output is left untouched.
export function registerPostHogLogs() {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

  if (!token || !host) {
    if (process.env.NODE_ENV !== "production") {
      const missing = !token ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN" : "NEXT_PUBLIC_POSTHOG_HOST";
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    return;
  }

  // Take the logger from this provider, not from the global `logs` API.
  const loggerProvider = new LoggerProvider({
    resource: resourceFromAttributes({
      "service.name": "folio",
      "deployment.environment": process.env.NODE_ENV ?? "development",
    }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host.replace(/\/$/, "")}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }),
      }),
    ],
  });

  const logger = loggerProvider.getLogger("folio-posthog-logs");

  // Emit and move on: the batch processor sends in the background.
  logger.emit({
    body: "folio server started",
    severityNumber: SeverityNumber.INFO,
    severityText: "INFO",
    attributes: {
      "next.runtime": process.env.NEXT_RUNTIME ?? "nodejs",
      "node.env": process.env.NODE_ENV ?? "development",
    },
  });

  // Flush at shutdown only, with a bounded wait.
  process.once("beforeExit", () => {
    void Promise.race([
      loggerProvider.shutdown(),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]).catch(() => {});
  });
}
