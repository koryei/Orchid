/**
 * Defence-in-depth primitives shared by the SDK client and the MCP server.
 *
 * Covers SSRF origin pinning, path-traversal blocking, prototype-pollution
 * rejection, CRLF/header-injection sanitising, bounded input inspection and
 * secret redaction. Every helper is pure and synchronous so it stays cheap
 * enough for the hot request path.
 */

/** Property names that can mutate object prototypes when merged into records. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const PARAM_NAME = /^[A-Za-z0-9_.\-[\]]+$/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const DOT_SEGMENT = /(?:^|[/\\])(?:\.|%2e){1,2}(?:[/\\]|$)/i;
const PERCENT_ESCAPE = /%[0-9a-f]{2}/i;
const API_KEY_PATTERN = /(api_key=)[^&\s"'#]+/gi;
const BEARER_PATTERN = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

/** Reject NUL, CR, LF and other control characters that enable header splitting. */
export function assertNoControlChars(value: string, label: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
}

/** Reject prototype-polluting or malformed parameter names. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Forbidden parameter name: ${key}`);
  }
  if (!PARAM_NAME.test(key)) {
    throw new Error(`Invalid parameter name: ${key}`);
  }
}

/** Reject header values containing CRLF or other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
}

function decodeRepeated(value: string): string {
  let decoded = value;
  for (let round = 0; round < 2; round += 1) {
    if (!PERCENT_ESCAPE.test(decoded)) {
      break;
    }
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      break;
    }
  }
  return decoded;
}

/**
 * Reject path parameters that could escape their segment through dot
 * segments (`..`, `%2e%2e`, `%252e`) or backslash separators.
 */
export function assertSafePathParam(name: string, value: string): void {
  assertNoControlChars(value, `path parameter ${name}`);
  if (value.includes("\\")) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  for (const candidate of new Set([value, decodeRepeated(value)])) {
    if (DOT_SEGMENT.test(candidate)) {
      throw new Error(`Path traversal blocked in path parameter: ${name}`);
    }
  }
}

/** Strip API keys, bearer tokens and known secrets out of error text. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let redacted = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      redacted = redacted.split(secret).join("[REDACTED]");
    }
  }
  return redacted.replace(API_KEY_PATTERN, "$1[REDACTED]").replace(BEARER_PATTERN, "$1[REDACTED]");
}

/** Single-flight bearer token source used by the SDK client. */
export interface TokenProvider {
  getToken(): Promise<string>;
  invalidate(): void;
}

/**
 * Wrap an OAuth-style refresh function so that concurrent callers share one
 * in-flight refresh instead of racing (and re-using a stale token).
 */
export function createTokenProvider(refresh: () => Promise<string>): TokenProvider {
  let cached: string | null = null;
  let inFlight: Promise<string> | null = null;
  return {
    getToken: (): Promise<string> => {
      if (cached !== null) {
        return Promise.resolve(cached);
      }
      if (inFlight !== null) {
        return inFlight;
      }
      const pending = refresh().then(
        (token: string) => {
          cached = token;
          inFlight = null;
          return token;
        },
        (error: unknown) => {
          inFlight = null;
          throw error;
        }
      );
      inFlight = pending;
      return pending;
    },
    invalidate: (): void => {
      cached = null;
      inFlight = null;
    },
  };
}

const MAX_INPUT_DEPTH = 8;
const MAX_INPUT_NODES = 2_000;
const MAX_INPUT_BYTES = 65_536;
const MAX_STRING_LENGTH = 4_096;

/**
 * Inspect untrusted tool input before it reaches a Zod schema: bounded depth,
 * bounded node count, bounded string size and no prototype-polluting keys.
 *
 * Returns a human readable rejection reason, or `null` when the input is safe.
 * The walk is iterative so hostile deep nesting cannot overflow the stack.
 */
export function inspectInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input rejected: too many values";
    }
    if (entry.depth > MAX_INPUT_DEPTH) {
      return "Input rejected: nesting too deep";
    }
    const { value } = entry;
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) {
        return "Input rejected: string too long";
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return `Input rejected: forbidden key ${key}`;
        }
        stack.push({ value: child, depth: entry.depth + 1 });
      }
    }
  }
  try {
    const serialized = JSON.stringify(input);
    if (serialized !== undefined && serialized.length > MAX_INPUT_BYTES) {
      return "Input rejected: payload too large";
    }
  } catch {
    return "Input rejected: payload is not serialisable";
  }
  return null;
}
