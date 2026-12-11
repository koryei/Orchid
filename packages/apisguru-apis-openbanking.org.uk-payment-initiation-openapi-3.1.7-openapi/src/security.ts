/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper is deny-by-default: anything that is not obviously safe is
 * rejected with a generic error that never echoes the offending value (which
 * could itself carry an OAuth token).
 */

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Maximum accepted JSON request body, in characters. */
export const MAX_BODY_CHARS = 512_000;
/** Maximum nesting depth accepted in a JSON request body. */
export const MAX_BODY_DEPTH = 32;
/** Maximum number of nodes accepted in a JSON request body. */
export const MAX_BODY_NODES = 20_000;

/** Keys that can mutate an object's prototype chain. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Path separators, encoded separators, traversal and control characters. */
const PATH_INJECTION = /[/\\]|\.\.|%2e|%2f|%5c|[\u0000-\u001f\u007f\u2028\u2029]/i;

/** CR, LF, NUL and other control characters that enable header splitting. */
const HEADER_INJECTION = /[\r\n\u0000\u000b\u000c\u2028\u2029]/;

/**
 * Validate a value substituted into a `{Param}` path template.
 *
 * Rejects traversal (`../`), encoded traversal (`%2e%2e`), encoded or raw
 * slashes, control characters and oversized values.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  if (PATH_INJECTION.test(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return value;
}

/** Validate a header name against RFC 7230 token characters. */
export function assertSafeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Validate a header value: no CRLF, no NUL, no leading/trailing whitespace.
 * The rejected value is never included in the error message.
 */
export function assertSafeHeaderValue(value: string): string {
  if (HEADER_INJECTION.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.trim() !== value) {
    throw new Error("Invalid whitespace in header value");
  }
  return value;
}

/**
 * Validate the configured API root: it must parse as a URL and must not embed
 * credentials, a query string or a fragment. The protocol is checked when a
 * request URL is actually built (see `assertHttpProtocol`).
 */
export function assertSafeBaseUrl(base: string): string {
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return base;
}

/** Reject anything that is not plain HTTP(S) before a request is issued. */
export function assertHttpProtocol(url: URL): URL {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

/**
 * Reject requests whose resolved URL escaped the configured origin or base
 * path prefix (SSRF / origin override via a crafted path parameter).
 */
export function assertSameOrigin(baseUrl: string, url: URL): URL {
  const origin = new URL(baseUrl).origin;
  if (url.origin !== origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  const basePath = new URL(baseUrl).pathname.replace(/\/+$/, "");
  if (basePath !== "" && url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) {
    throw new Error("URL path escaped the base path (SSRF blocked)");
  }
  return url;
}

/**
 * Deeply validate untrusted JSON before it is stringified and sent.
 *
 * Rejects prototype-polluting keys, non-finite numbers, excessive depth or
 * node counts, oversized payloads and non-JSON values.
 */
export function assertSafeJson(value: unknown, label = "JSON payload"): void {
  let nodes = 0;

  const walk = (entry: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new Error(`${label} exceeds the maximum node count`);
    }
    if (depth > MAX_BODY_DEPTH) {
      throw new Error(`${label} exceeds the maximum nesting depth`);
    }
    if (entry === null || typeof entry === "string" || typeof entry === "boolean") {
      return;
    }
    if (typeof entry === "number") {
      if (!Number.isFinite(entry)) {
        throw new Error(`${label} contains a non-finite number`);
      }
      return;
    }
    if (Array.isArray(entry)) {
      for (const item of entry) {
        walk(item, depth + 1);
      }
      return;
    }
    if (typeof entry === "object") {
      const proto: unknown = Object.getPrototypeOf(entry);
      if (proto !== Object.prototype && proto !== null) {
        throw new Error(`${label} contains a non-plain object`);
      }
      for (const key of Object.keys(entry)) {
        if (POLLUTION_KEYS.has(key)) {
          throw new Error(`${label} contains a forbidden key`);
        }
        walk((entry as Record<string, unknown>)[key], depth + 1);
      }
      return;
    }
    throw new Error(`${label} contains a non-JSON value`);
  };

  walk(value, 0);
}

/** Serialise a validated JSON value, enforcing the byte budget. */
export function serializeJson(value: unknown): string {
  const text = JSON.stringify(value);
  if (text === undefined) {
    throw new Error("JSON payload is not serialisable");
  }
  if (text.length > MAX_BODY_CHARS) {
    throw new Error("JSON payload exceeds the maximum size");
  }
  return text;
}

/**
 * Redact credentials from any string that may reach a log or an error message.
 * Covers `Bearer <token>`, `Basic <blob>` and `key=value` style secrets.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/-]+=*/gi, "$1 [REDACTED]")
    .replace(/\b(access_token|refresh_token|id_token|client_secret|authorization)\b\s*[=:]\s*"?[^"\s,}]+"?/gi, "$1=[REDACTED]");
}

/** True when `message` leaks any of the supplied secrets verbatim. */
export function leaksSecret(message: string, secrets: readonly string[]): boolean {
  return secrets.some((secret) => secret.length > 0 && message.includes(secret));
}
