/**
 * Secret redaction for error messages and logs.
 *
 * Auth tokens, session tokens, API keys, passwords and signatures must never
 * survive into a thrown error message, a log line or a receipt.
 */

/** Replacement marker for every redacted secret. */
export const REDACTED = "[REDACTED]";

/** Longest message kept before truncation. */
const MAX_MESSAGE_LENGTH = 512;

const AUTH_SCHEME = /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi;

const NAMED_SECRET =
  /((?:authorization|credential|password|secret|signature|token|key)["'\s:=]+)[^"'\s&,;}]+/gi;

const QUERY_SECRET =
  /([?&](?:sig|signature|token|access_token|refresh_token|id_token|api_key|key|password|secret)=)[^&\s#]+/gi;

/** Masks every known secret shape in `message` and truncates it. */
export function redactMessage(message: string): string {
  const redacted = message
    .replace(AUTH_SCHEME, (_m, scheme: string) => `${scheme} ${REDACTED}`)
    .replace(NAMED_SECRET, (_m, prefix: string) => `${prefix}${REDACTED}`)
    .replace(QUERY_SECRET, (_m, prefix: string) => `${prefix}${REDACTED}`);
  return redacted.length <= MAX_MESSAGE_LENGTH
    ? redacted
    : `${redacted.slice(0, MAX_MESSAGE_LENGTH)}[truncated]`;
}

/** Wraps any thrown value into an `Error` carrying only a redacted message. */
export function toRedactedError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  return new Error(redactMessage(message));
}
