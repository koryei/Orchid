/**
 * Credential redaction.
 *
 * Every error that escapes the SDK (and every MCP tool result built from one)
 * passes through here so an auth token can never reach a log line, a stack
 * trace or a model-visible response, raw or base64-encoded.
 */

/** Placeholder substituted for anything credential-shaped. */
export const REDACTED = "[redacted]";

/** Matches `Authorization: Basic <base64>` payloads. */
const BASIC_PATTERN = /Basic\s+[A-Za-z0-9+/=]+/g;

/**
 * Replace Basic credentials and every literal secret (raw or base64-encoded)
 * inside a message.
 */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let safe = message.replace(BASIC_PATTERN, `Basic ${REDACTED}`);
  for (const secret of secrets) {
    if (!secret) {
      continue;
    }
    safe = safe.split(secret).join(REDACTED);
    const encoded = btoa(secret);
    if (encoded.length > 0) {
      safe = safe.split(encoded).join(REDACTED);
    }
  }
  return safe;
}
