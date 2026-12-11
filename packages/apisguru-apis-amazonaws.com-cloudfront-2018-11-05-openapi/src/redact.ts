/**
 * Credential scrubbing for anything that may reach a log or an error message.
 *
 * The scheme patterns run before the generic header patterns, and the whole
 * list runs twice, so `Authorization: Bearer <token>` is fully redacted instead
 * of leaving the token behind after only the scheme is removed.
 */
const SECRET_PATTERNS: readonly RegExp[] = [
  /(bearer\s+)([^\s,;]+)/gi,
  /(aws4-hmac-sha256\s+)([^\s,;]+)/gi,
  /(x-amz-security-token\s*[:=]\s*)([^\s,;]+)/gi,
  /(authorization\s*[:=]\s*)([^\s,;]+)/gi,
  /(cookie\s*[:=]\s*)([^\s,;]+)/gi,
  /([?&](?:token|access_token|api_key|secret|signature|credential)=)([^&\s]*)/gi,
];

/** Removes credential-looking values from text that may be logged. */
export function redactSecrets(text: string): string {
  let out = text;
  for (let pass = 0; pass < 2; pass += 1) {
    for (const pattern of SECRET_PATTERNS) {
      out = out.replace(pattern, (_match: string, prefix: string) => `${prefix}[redacted]`);
    }
  }
  return out;
}
