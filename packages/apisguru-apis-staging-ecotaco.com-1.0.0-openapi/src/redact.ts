/**
 * Minimal credential redaction shared by the SDK and the MCP server.
 *
 * One key list and one pattern cover both field-level and text-level
 * redaction, so the whole guard stays tiny in the bundle.
 */

/** Replacement written where a credential used to be. */
export const REDACTED = "[REDACTED]";

/** Field names that carry a credential, matched case-insensitively. */
const CREDENTIAL_KEY =
  /^(?:password(?:_confirmation)?|current_password|(?:auth|access|refresh|id)?_?token|application_key|api_?key|secret|client_secret|authorization|cookie|set-cookie)$/i;

/** Matches `password=...`, `authorization: Bearer ...` and similar fragments. */
const CREDENTIAL_TEXT =
  /((?:password|token|secret|api[_-]?key|application_key|authorization|cookie)\s*[=:]\s*(?:Bearer|Basic|Token)?\s*)[^\s,;&"'}]+/gi;

/** True when a key looks like it carries a credential. */
export function isCredentialKey(key: string): boolean {
  return CREDENTIAL_KEY.test(key);
}

/** Redact credential-looking fragments of a free-form text. */
export function redactSecrets(text: string): string {
  return text.replace(CREDENTIAL_TEXT, `$1${REDACTED}`);
}

/** Redact every credential-valued field and credential-shaped string of a payload. */
export function redactPayload(value: unknown, depth = 0): unknown {
  if (depth > 8) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactPayload(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      target[key] = isCredentialKey(key) ? REDACTED : redactPayload(source[key], depth + 1);
    }
    return target;
  }
  return value;
}
