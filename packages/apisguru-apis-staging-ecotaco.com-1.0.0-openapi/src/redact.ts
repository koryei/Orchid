// Redaction helpers used by the SDK and the MCP server so that credentials
// never appear in error messages, logs or tool results.

const CREDENTIAL_KEYS = new Set<string>([
  "password",
  "password_confirmation",
  "current_password",
  "token",
  "auth_token",
  "access_token",
  "refresh_token",
  "id_token",
  "application_key",
  "api_key",
  "apikey",
  "secret",
  "client_secret",
  "authorization",
  "cookie",
  "set-cookie",
]);

const CREDENTIAL_PATTERN =
  /((?:password|token|secret|api[_-]?key|application_key|authorization|cookie)\s*[=:]\s*(?:Bearer|Basic|Token)?\s*)[^\s,;&"'}]+/gi;

/** Replacement written where a credential used to be. */
export const REDACTED = "[REDACTED]";

/** True when a key looks like it carries a credential. */
export function isCredentialKey(key: string): boolean {
  return CREDENTIAL_KEYS.has(key.toLowerCase());
}

/** Redact credential-looking fragments of a free-form text. */
export function redactSecrets(text: string): string {
  return text.replace(CREDENTIAL_PATTERN, `$1${REDACTED}`);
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
