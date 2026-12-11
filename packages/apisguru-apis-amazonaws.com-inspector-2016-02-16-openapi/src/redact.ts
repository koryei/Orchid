/**
 * Secret redaction for error messages and error payloads.
 *
 * Credentials must never travel back to a caller in a thrown message: a
 * network stack trace, an echoed `Authorization` header or a signed URL query
 * parameter are all common leak paths. Everything that leaves the SDK as an
 * error passes through {@link redactSecrets}.
 */

const REPLACEMENT = "[REDACTED]";

const PATTERNS: readonly RegExp[] = [
  /(bearer\s+)[A-Za-z0-9._~+/=-]{4,}/gi,
  /((?:access_token|id_token|refresh_token|token|sig|signature|x-amz-security-token)=)[^&\s"']+/gi,
  /((?:aws_secret_access_key|secretaccesskey)=)[^&\s"']+/gi,
  /(authorization["']?\s*[:=]\s*["']?)[^"',\s}]+/gi,
];

/** Removes credential material from one string. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of PATTERNS) {
    out = out.replace(pattern, (_match: string, prefix: string) => `${prefix}${REPLACEMENT}`);
  }
  return out;
}

/** Removes credential material from every string inside a JSON value. */
export function redactUnknown(value: unknown): unknown {
  if (typeof value === "string") return redactSecrets(value);
  if (value === null || typeof value !== "object") return value;
  const json: string | undefined = JSON.stringify(value);
  if (json === undefined) return value;
  try {
    return JSON.parse(json, (_key: string, item: unknown) =>
      typeof item === "string" ? redactSecrets(item) : item
    ) as unknown;
  } catch {
    return value;
  }
}

/**
 * Redacts credentials from an error message in place, keeping the error's
 * identity (and therefore its `instanceof` and `name`) intact.
 */
export function scrubError<E>(error: E): E {
  if (error instanceof Error) {
    const clean = redactSecrets(error.message);
    if (clean !== error.message) {
      error.message = clean;
    }
  }
  return error;
}
