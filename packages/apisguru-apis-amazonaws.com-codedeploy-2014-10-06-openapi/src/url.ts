/**
 * Resolves an endpoint path against a base URL while refusing to leave the
 * configured origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = new URL(path, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`Refusing to build a foreign origin URL: ${resolved.origin}`);
  }
  return resolved.toString();
}
