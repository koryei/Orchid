/** Redact credential-looking material so errors never leak auth tokens. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(authorization\s*[:=]\s*)(?:bearer|basic|token)?\s*[^\s,;]+/gi, "$1[REDACTED]")
    .replace(/\b(?:bearer|basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "[REDACTED]")
    .replace(/\b(?:sk|pk|ak|ghp|gho|xox[bap])[_-][A-Za-z0-9._-]{8,}/gi, "[REDACTED]")
    .replace(/\b(?:sk|pk|ak|ghp|gho|xox[bap])[_-]?[A-Za-z0-9]{8,}\b/gi, "[REDACTED]")
    .replace(/([?&](?:api[_-]?key|token|access_token|secret|password|sig)=)[^&\s]+/gi, "$1[REDACTED]");
}
