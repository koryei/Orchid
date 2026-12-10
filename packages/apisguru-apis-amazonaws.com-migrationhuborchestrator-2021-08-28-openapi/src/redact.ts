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

function redactAuthScheme(message: string): string {
  return message.replace(
    /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi,
    (_match: string, scheme: string) => `${scheme} ${REDACTED}`
  );
}

function redactNamedSecret(message: string): string {
  return message.replace(
    /((?:x-amz-security-token|authorization|x-api-key|api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|client[_-]?secret|session[_-]?token|password|secret|credential|signature)["'\s:=]+)[^"'\s&,;}]+/gi,
    (_match: string, prefix: string) => `${prefix}${REDACTED}`
  );
}

function redactQuerySecret(message: string): string {
  return message.replace(
    /([?&](?:sig|signature|token|access_token|refresh_token|id_token|api_key|key|password|secret)=)[^&\s#]+/gi,
    (_match: string, prefix: string) => `${prefix}${REDACTED}`
  );
}

/** Masks every known secret shape in `message` and truncates it. */
export function redactMessage(message: string): string {
  const redacted = redactQuerySecret(redactNamedSecret(redactAuthScheme(message)));
  if (redacted.length <= MAX_MESSAGE_LENGTH) {
    return redacted;
  }
  return `${redacted.slice(0, MAX_MESSAGE_LENGTH)}[truncated]`;
}

/** Wraps any thrown value into an `Error` carrying only a redacted message. */
export function toRedactedError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  return new Error(redactMessage(message));
}
