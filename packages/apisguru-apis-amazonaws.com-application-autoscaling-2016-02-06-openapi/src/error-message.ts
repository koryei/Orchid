/**
 * Human readable message for a failed HTTP response.
 *
 * AWS JSON 1.1 errors are objects (`{"message": "..."}` or `{"Message": "..."}`)
 * and those messages are used as-is. Gateways and load balancers instead answer
 * with plain text or HTML, so a raw string body is appended to the fallback
 * (which carries the status and the operation) instead of replacing it.
 * Every message is scrubbed of credentials before it reaches a caller or a log.
 */
import { redactSecrets } from "./hardening";

function pickMessage(body: unknown): string | null {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const message = record.message ?? record.Message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return null;
}

function pickRawText(body: unknown): string | null {
  if (typeof body === "string") {
    const text = body.trim();
    return text.length > 0 ? text : null;
  }
  return null;
}

/** Builds a redacted error message from a response body and a fallback. */
export function describeHttpError(
  body: unknown,
  fallback: string,
  secrets: readonly string[] = []
): string {
  const structured = pickMessage(body);
  const raw = pickRawText(body);
  const base = structured ?? (raw === null ? fallback : `${fallback}: ${raw}`);
  let text = redactSecrets(base);
  for (const secret of secrets) {
    if (secret.length >= 4) {
      text = text.split(secret).join("[REDACTED]");
    }
  }
  return text;
}
