/**
 * Secret redaction for values that leave the SDK (error bodies and messages).
 *
 * A bearer token must never appear in an `ApiError`, in a log line or in an
 * MCP tool result, so every echo of a response is scrubbed before it is kept.
 */
import * as G from "./guard";

/**
 * Redact `secret` from a decoded response body.
 *
 * Strings are scrubbed directly; structured values are re-serialised,
 * scrubbed and parsed back so nested strings are covered too.
 */
export function redactBodyValue(body: unknown, secret: string | undefined): unknown {
  if (!secret) {
    return body;
  }
  if (typeof body === "string") {
    return G.redactSecret(body, secret);
  }
  try {
    return JSON.parse(G.redactSecret(JSON.stringify(body ?? null), secret));
  } catch {
    return "[redacted]";
  }
}
