/**
 * Input hardening shared by the SDK client and the MCP server.
 *
 * Every helper is a pure function that either returns the neutralised value or
 * throws an error whose message never contains the rejected value, so secrets
 * such as authorization tokens can never leak through an error path.
 */

/** Maximum accepted length of a single string parameter. */
export const MAX_STRING_LENGTH = 4096;
/** Maximum accepted number of entries in an array payload. */
export const MAX_ARRAY_LENGTH = 1000;
/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_JSON_DEPTH = 16;
/** Maximum accepted number of nodes in a JSON payload. */
export const MAX_JSON_NODES = 50_000;
/** Maximum number of decode rounds applied to a path parameter. */
const MAX_DECODE_ROUNDS = 3;

/** Object keys that would mutate a prototype when merged. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** C0 control characters plus DEL: CRLF injection and null bytes. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Loads a bearer token, possibly from a rotating OAuth source. */
export type TokenProvider = () => Promise<string>;

/** Single-flight wrapper so concurrent requests share one token refresh. */
export interface TokenLoader {
  /** Returns the shared in-flight token, starting at most one load. */
  load(): Promise<string>;
  /** True while a load is in flight. */
  busy(): boolean;
}

/**
 * Wrap a token provider so that N concurrent callers trigger exactly one
 * provider call. A rejected load is cleared so the next caller can retry.
 */
export function createTokenLoader(provider: TokenProvider): TokenLoader {
  let inFlight: Promise<string> | null = null;
  const clear = (): void => {
    inFlight = null;
  };
  return {
    load(): Promise<string> {
      if (inFlight === null) {
        const started = provider();
        inFlight = started;
        started.then(clear, clear);
      }
      return inFlight;
    },
    busy: () => inFlight !== null,
  };
}

/** Reject CR/LF/NUL sequences so a header value cannot inject a new header. */
export function assertSafeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Parse an API root and refuse non-HTTP protocols and embedded credentials. */
export function parseBaseUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  return url;
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Reject path parameter values that could escape their path segment:
 * separators, dot segments and their percent-encoded (even double encoded)
 * forms, control characters and oversized values.
 */
export function assertSafePathValue(name: string, value: string): string {
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Path parameter "${name}" is too long`);
  }
  let current = value;
  for (let depth = 0; depth < MAX_DECODE_ROUNDS; depth += 1) {
    if (CONTROL_CHARS.test(current)) {
      throw new Error(`Path parameter "${name}" contains control characters`);
    }
    if (current.includes("/") || current.includes("\\")) {
      throw new Error(`Path parameter "${name}" contains a path separator`);
    }
    if (current.includes("..")) {
      throw new Error(`Path parameter "${name}" contains a traversal sequence`);
    }
    const next = decodeOnce(current);
    if (next === current) {
      return value;
    }
    current = next;
  }
  return value;
}

/** Reject unsafe query parameter names, control characters and oversized values. */
export function assertSafeQueryParam(key: string, value: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error("Unsafe query parameter name");
  }
  if (CONTROL_CHARS.test(key)) {
    throw new Error("Query parameter name contains control characters");
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Query parameter "${key}" is too long`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Query parameter "${key}" contains control characters`);
  }
}

/**
 * Deep-copy a JSON payload while dropping prototype-polluting keys and
 * enforcing size, depth, node and string limits (denial-of-service guard).
 */
export function sanitizeJson(value: unknown): unknown {
  let nodes = 0;
  const walk = (entry: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("Payload has too many nodes");
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("Payload nesting is too deep");
    }
    if (entry === null || typeof entry !== "object") {
      if (typeof entry === "string" && entry.length > MAX_STRING_LENGTH) {
        throw new Error("Payload string is too long");
      }
      return entry;
    }
    if (Array.isArray(entry)) {
      if (entry.length > MAX_ARRAY_LENGTH) {
        throw new Error("Payload array is too long");
      }
      return entry.map((item) => walk(item, depth + 1));
    }
    const source = entry as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      target[key] = walk(source[key], depth + 1);
    }
    return target;
  };
  return walk(value, 0);
}

/** True when the key would mutate an object prototype if assigned. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}
