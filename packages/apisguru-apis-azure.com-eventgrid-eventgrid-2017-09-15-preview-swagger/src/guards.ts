/**
 * Slim hostile-input guards used by the SDK client.
 *
 * Pure, deterministic and dependency free so they run in any JavaScript
 * runtime. Messages never echo the offending value, because the offending
 * value may be a credential.
 */

/** Maximum length accepted for a single path or query parameter. */
export const MAX_PARAM_LENGTH = 1024;
/** Maximum length accepted for a header value. */
export const MAX_HEADER_LENGTH = 8192;
/** Maximum nesting depth accepted for structured input. */
export const MAX_DEPTH = 32;
/** Maximum number of nodes accepted for structured input. */
export const MAX_NODES = 20_000;

/** Legal `api-version` shape (linear-time, ReDoS free). */
export const VERSION = /^[0-9A-Za-z][0-9A-Za-z.-]{0,63}$/;
const RETRYABLE_CODES = [429, 502, 503, 504];
const RAW_PARAMS = ["scope"];
const FORBIDDEN_KEYS = ["__proto__", "constructor", "prototype"];
const TRAVERSAL = ["..", "%2e", "%2f", "%5c", "\\", "//"];
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const PRIVATE_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home.arpa"];

/** Statuses that are retried with backoff. */
export function isRetryable(status: number): boolean {
  return RETRYABLE_CODES.includes(status);
}

/** True when the path parameter is a raw `/`-separated path (e.g. `scope`). */
export function isRawParam(name: string): boolean {
  return RAW_PARAMS.includes(name);
}

/** Redact bearer tokens, SAS signatures and key material from a message. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]")
    .replace(/((?:sig|token|key|secret|password|access_token)=)[^&\s"']+/gi, "$1[redacted]")
    .replace(/([A-Za-z0-9+/]{32,}={0,2})/g, "[redacted]");
}

function isPrivateIpv4(host: string): boolean {
  const match = IPV4.exec(host);
  if (!match) {
    return false;
  }
  const [a, b] = match.slice(1, 3).map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b !== undefined && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b !== undefined && b >= 64 && b <= 127)
  );
}

/** Reject loopback, link-local, private, metadata and internal-only hosts. */
export function assertSafeHost(hostname: string): string {
  const host = hostname
    .trim()
    .toLowerCase()
    .replace(/^\[/, "")
    .replace(/\]$/, "");
  if (host.length === 0) {
    throw new Error("Host is empty");
  }
  if (CONTROL.test(host) || /[\s/\\@?#]/.test(host)) {
    throw new Error("Host contains forbidden characters");
  }
  if (host === "localhost" || host === "::1" || host === "::" || isPrivateIpv4(host)) {
    throw new Error("Host is private or loopback (SSRF blocked)");
  }
  if (host === "metadata.google.internal" || host === "metadata") {
    throw new Error("Host is a cloud metadata endpoint (SSRF blocked)");
  }
  if (PRIVATE_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    throw new Error("Host is an internal domain (SSRF blocked)");
  }
  if (host.endsWith(".in-addr.arpa") || host.endsWith(".ip6.arpa")) {
    throw new Error("Host is a reverse DNS name (SSRF blocked)");
  }
  if (host.includes(":")) {
    return host;
  }
  for (const label of host.split(".")) {
    if (label.length === 0 || label.length > 63 || !HOST_LABEL.test(label)) {
      throw new Error("Host is malformed");
    }
  }
  return host;
}

/** Validate an absolute http(s) base URL with no credentials, query or fragment. */
export function assertSafeBaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Base URL is not a valid absolute URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not carry a query string or fragment");
  }
  assertSafeHost(url.hostname);
  return url;
}

/** Reject traversal, encoded separators, control bytes, schemes and oversize values. */
export function assertSafePathSegment(value: string, label = "path parameter"): string {
  if (value.length === 0) {
    throw new Error(`Missing required ${label}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`${label} exceeds ${MAX_PARAM_LENGTH} characters`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`${label} contains control characters`);
  }
  const lowered = value.toLowerCase();
  for (const marker of TRAVERSAL) {
    if (lowered.includes(marker)) {
      throw new Error(`${label} contains a path traversal sequence`);
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    throw new Error(`${label} must not carry a URL scheme`);
  }
  return value;
}

/** Validate a header value against CRLF injection, control bytes and oversize input. */
export function sanitizeHeaderValue(value: string, label = "header value"): string {
  if (CRLF.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label}`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error(`${label} exceeds ${MAX_HEADER_LENGTH} characters`);
  }
  return value;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a bearer token before it is placed in an Authorization header. */
export function sanitizeAccessToken(token: string): string {
  sanitizeHeaderValue(token, "access token");
  if (/\s/.test(token)) {
    throw new Error("Access token must not contain whitespace");
  }
  return token;
}

/** Validate an `api-version` style query value. */
export function sanitizeApiVersion(value: string): string {
  if (!VERSION.test(value)) {
    throw new Error("Invalid api-version value");
  }
  return value;
}

/** Iterative guard against prototype pollution, cycles, excessive depth and size. */
export function assertSafeStructure(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  const seen = new Set<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`Payload exceeds ${MAX_NODES} nodes`);
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload exceeds nesting depth ${MAX_DEPTH}`);
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (seen.has(node)) {
      throw new Error("Payload contains a cyclic reference");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(node)) {
      if (FORBIDDEN_KEYS.includes(key)) {
        throw new Error(`Payload contains a forbidden key: ${key}`);
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
    }
  }
}
