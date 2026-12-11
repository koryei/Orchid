/** Remove every known secret from a message before it can reach a log or error. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  return secrets.reduce<string>(
    (out, secret) => (secret ? out.split(secret).join("[REDACTED]") : out),
    message
  );
}
