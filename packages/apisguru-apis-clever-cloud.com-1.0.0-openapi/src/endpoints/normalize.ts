import type { SdkEndpoint } from "./types";

/** Characters that are unsafe inside a path segment. */
const UNSAFE_SEGMENT = /[\r\n\u0000\\%]/;
/** Hostile path characters rejected before a request is attempted. */
const TRAVERSAL = /\.\./;

/**
 * Encodes one path parameter value, rejecting empty values, CR/LF header
 * injection, percent-encoding tricks and `..` traversal.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (UNSAFE_SEGMENT.test(raw) || TRAVERSAL.test(raw) || raw.includes("/")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Rejects CR/LF in any outgoing header value. */
export function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Resolves a templated path against a base URL, appending query parameters.
 * The resolved URL is pinned to the origin of `baseUrl` so a crafted path
 * parameter can never redirect a request to another host (SSRF guard).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/** Names of the `{param}` placeholders declared by a path template. */
export function pathParamNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Stable operationId for operations the upstream document leaves unnamed. */
function deriveOperationId(method: string, path: string): string {
  const base = method.toLowerCase() + "_" + path.replace(/^\//, "");
  return base.replace(/[^A-Za-z0-9]+([A-Za-z0-9])/g, (_m, ch: string) => ch.toUpperCase()).replace(/[^A-Za-z0-9]/g, "");
}

/** SSRF/header-injection safe slug used in MCP tool names. */
export function toolSlug(endpoint: SdkEndpoint): string {
  return deriveOperationId(endpoint.method, endpoint.path).toLowerCase();
}
