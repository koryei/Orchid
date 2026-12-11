/**
 * Hostile-input hardening shared by the SDK client and the MCP server:
 * origin pinning (SSRF), path-segment encoding (traversal), prototype-safe
 * JSON merging, header sanitation (CRLF injection) and bounded parsing.
 */

/** Maximum length accepted for any single path/query/header string. */
export const MAX_INPUT_LENGTH = 4096;
/** Maximum nesting depth accepted when walking a JSON payload. */
export const MAX_DEPTH = 32;
/** Maximum number of nodes accepted when walking a JSON payload. */
export const MAX_NODES = 20_000;
/** Maximum serialised JSON body accepted before it is sent. */
export const MAX_BODY_LENGTH = 1_048_576;
/** Maximum response text buffered from one HTTP response. */
export const MAX_RESPONSE_LENGTH = 8_388_608;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Throw when a string exceeds {@link MAX_INPUT_LENGTH}. */
export function assertBounded(value: string, label: string): string {
  if (value.length > MAX_INPUT_LENGTH) {
    throw new Error(`Input too long for ${label}: ${value.length} characters`);
  }
  return value;
}

/** True when `value` is one of the keys used for prototype pollution. */
export function isDangerousKey(value: string): boolean {
  return DANGEROUS_KEYS.has(value);
}

/** Walk a JSON value, rejecting cycles, prototype-polluting keys and excessive size/depth. */
export function assertSafePayload(value: unknown): unknown {
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (current: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`Payload too large: more than ${MAX_NODES} nodes`);
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload too deeply nested: more than ${MAX_DEPTH} levels`);
    }
    if (typeof current === "string") {
      assertBounded(current, "payload string");
      return;
    }
    if (current === null || typeof current !== "object") {
      return;
    }
    if (seen.has(current)) {
      throw new Error("Payload contains a circular reference");
    }
    seen.add(current);
    if (Array.isArray(current)) {
      for (const item of current) {
        walk(item, depth + 1);
      }
    } else {
      for (const [key, item] of Object.entries(current)) {
        if (isDangerousKey(key)) {
          throw new Error(`Unsafe key rejected: ${key}`);
        }
        walk(item, depth + 1);
      }
    }
    seen.delete(current);
  };
  walk(value, 0);
  return value;
}

/** Copy `source` into a fresh record, dropping prototype-polluting keys. */
export function safeAssign(source: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (isDangerousKey(key)) {
      continue;
    }
    Object.defineProperty(out, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return out;
}

/** Reject CR/LF (and the encoded forms) so a value cannot inject a header. */
export function assertHeaderValue(value: string, label = "header"): string {
  if (/[\r\n\u0000]/.test(value) || /%(?:0[ad]|0d%0a)/i.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label} value`);
  }
  return assertBounded(value, label);
}

/** Reject CR/LF in a header name and require an RFC 7230 token. */
export function assertHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  return name;
}

/**
 * Encode one path parameter so `../`, `%2e%2e` and encoded slashes stay inert.
 * The value is decoded once (to catch double-encoding tricks) and rejected when
 * it is a dot segment, contains a separator or hides a parent reference.
 */
export function encodePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  assertBounded(value, label);
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  let twice = decoded;
  try {
    twice = decodeURIComponent(decoded);
  } catch {
    twice = decoded;
  }
  for (const candidate of [decoded, twice]) {
    if (candidate === "." || candidate === ".." || /[/\\]/.test(candidate) || candidate.includes("..")) {
      throw new Error(`Path traversal rejected in path parameter: ${label}`);
    }
  }
  return encodeURIComponent(value);
}

/** Reject absolute, protocol-relative and backslash-smuggled endpoint paths. */
export function assertRelativePath(path: string): string {
  const pathPart = path.split("?")[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//") || pathPart.includes("\\") || pathPart.includes(":")) {
    throw new Error(`Invalid endpoint path: ${path.slice(0, 64)}`);
  }
  return path;
}

/** Return the URL only when it keeps the pinned origin, protocol and default port. */
export function assertSameOrigin(url: URL, base: URL): URL {
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.protocol !== base.protocol) {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== base.origin) {
    throw new Error(`URL origin mismatch (SSRF blocked): ${url.origin}`);
  }
  return url;
}
