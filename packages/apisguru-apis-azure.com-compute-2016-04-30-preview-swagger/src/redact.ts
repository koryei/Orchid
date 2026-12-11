/** Secret redaction helpers shared by the SDK client and the MCP server. */

/** Replace bearer credentials and any known secret with a placeholder. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message.replace(/Bearer\s+[^\s,;]+/gi, "Bearer [redacted]");
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Return a redacted copy of `error` (never mutates readonly errors such as DOMException). */
export function redactError(error: unknown, secrets: readonly (string | undefined)[]): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const message = redactSecrets(error.message, secrets);
  if (message === error.message) {
    return error;
  }
  const safe = new Error(message);
  safe.name = error.name;
  return safe;
}
