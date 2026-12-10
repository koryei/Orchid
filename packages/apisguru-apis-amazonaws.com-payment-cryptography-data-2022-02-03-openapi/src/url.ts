/**
 * Path templating and origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path parameter can never redirect a request to a foreign host (SSRF guard).
 */

/**
 * Percent-encodes one path parameter value while keeping the `:` and `/`
 * separators of AWS ARNs readable (AWS routes on the literal ARN shape).
 *
 * @throws Error when the value would smuggle traversal or an alternate origin.
 */
export function encodePathParam(value: string): string {
  if (value.includes("\\") || value.includes("//")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  for (const segment of value.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Refusing to send a path with traversal segments");
    }
  }
  return encodeURIComponent(value).replace(/%2F/gi, "/").replace(/%3A/gi, ":");
}

/**
 * Substitutes `{Name}` placeholders in an OpenAPI path template with
 * encoded parameter values.
 *
 * @throws Error when a template placeholder has no value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}
