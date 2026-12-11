/**
 * URL construction helpers for Azure Resource Manager path templates.
 *
 * ARM paths embed user-supplied values (`subscriptionId`, `resourceGroupName`,
 * `serviceName`, `issueId`) inside URL segments, so every value is validated
 * against a strict allow-list before it is percent-encoded. This blocks path
 * traversal (`../`), absolute-URL injection (`https://evil`) and CRLF/header
 * injection (`%0d%0a`) through path parameters.
 */

/** Characters allowed in a single path segment before percent-encoding. */
const SEGMENT_PATTERN = /^[A-Za-z0-9._~-]+$/;

/**
 * Validates and percent-encodes one path parameter value.
 *
 * @throws when the value is empty, a dot segment, or contains separators.
 */
export function encodeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  if (value === "." || value === ".." || !SEGMENT_PATTERN.test(value)) {
    throw new Error(`Path parameter "${name}" contains unsafe characters: ${value}`);
  }
  return encodeURIComponent(value);
}

/** Substitutes `{name}` placeholders in `template`, rejecting unsafe values. */
export function resolvePath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeSegment(name, value);
  });
}

/** Appends defined query parameters to `url`, preserving their order. */
export function appendQuery(url: URL, query: Record<string, string | number | undefined>): URL {
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/**
 * Builds an absolute request URL from a base URL, a path template, path
 * parameters and query parameters.
 *
 * @throws when a path parameter is unsafe or the result leaves the base origin.
 */
export function buildRequestUrl(
  baseUrl: string,
  template: string,
  params: Record<string, string>,
  query: Record<string, string | number | undefined> = {}
): string {
  const base: URL = new URL(baseUrl);
  const path = resolvePath(template, params);
  const url: URL = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
  appendQuery(url, query);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}
