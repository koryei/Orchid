/**
 * Hostile-input hardening shared by the SDK transport and the MCP schemas.
 *
 * Every helper either returns a sanitised value or throws a short, generic
 * error. Error messages never echo the offending value, so credentials that
 * were smuggled into a path segment, header or payload can never end up in a
 * log line.
 */

/** Generic refusal message used for every rejected input. */
export const UNSAFE_INPUT = "Unsafe input refused";

/** Maximum nesting depth accepted by {@link assertSafeStructure}. */
export const MAX_DEPTH = 12;
/** Maximum number of values accepted by {@link assertSafeStructure}. */
export const MAX_NODES = 10_000;
/** Maximum serialised payload size in bytes accepted by {@link assertSafeStructure}. */
export const MAX_PAYLOAD_BYTES = 1_048_576;

/** Keys that would pollute an object prototype if merged into a target. */
const POLLUTED_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Refuses query/parameter keys that could pollute a prototype when the map is
 * merged into another object downstream.
 */
export function assertSafeKey(key: string): string {
  if (POLLUTED_KEYS.has(key)) {
    throw new Error(UNSAFE_INPUT);
  }
  return key;
}

/** Percent-decodes `value` when it is valid percent-encoding, else returns it unchanged. */
function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Rejects path segments that try to escape their template slot.
 *
 * Catches literal traversal (`../`), encoded traversal (`%2e%2e%2f`, `%252e`),
 * encoded slashes (`%2f`), backslash smuggling and NUL bytes after decoding.
 */
export function assertSafeSegment(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    const decoded = decodeOnce(current);
    if (decoded === current) {
      break;
    }
    current = decoded;
  }
  const lowered = current.toLowerCase();
  if (
    lowered.includes("..") ||
    lowered.includes("/") ||
    lowered.includes("\\") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c") ||
    lowered.includes("\0") ||
    lowered.includes("\r") ||
    lowered.includes("\n")
  ) {
    throw new Error(UNSAFE_INPUT);
  }
  return value;
}

/**
 * Refuses header/query values that carry CRLF, NUL or other control
 * characters, returning the value unchanged when it is safe.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(UNSAFE_INPUT);
  }
  return value;
}

/**
 * Rejects header names and values containing CR, LF, NUL or other control
 * characters (CRLF / response-splitting injection).
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(UNSAFE_INPUT);
  }
  sanitizeHeaderValue(value);
}

/** Sanitises a whole header map, refusing any injected pair. */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/**
 * Walks `value` iteratively (no recursion, so deep payloads cannot blow the
 * stack) and refuses polluted keys, over-deep nesting, oversized structures and
 * oversized serialised payloads.
 *
 * @returns the very same value once it is proven safe.
 */
export function assertSafeStructure(value: unknown): unknown {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > MAX_NODES || depth > MAX_DEPTH) {
      throw new Error(UNSAFE_INPUT);
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(node)) {
      if (POLLUTED_KEYS.has(key)) {
        throw new Error(UNSAFE_INPUT);
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
    }
  }
  if (value !== undefined) {
    let size = 0;
    try {
      size = JSON.stringify(value)?.length ?? 0;
    } catch {
      throw new Error(UNSAFE_INPUT);
    }
    if (size > MAX_PAYLOAD_BYTES) {
      throw new Error(UNSAFE_INPUT);
    }
  }
  return value;
}

const CREDENTIAL_PAIR =
  /"(password|token|secret|authorization|accessKey|sessionToken)"\s*:\s*"[^"]*"/gi;
const AUTH_SCHEME = /(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/g;

/**
 * Removes credential-bearing keys (`password`, `token`, `secret`, ...) from a
 * value before it is surfaced in an error or a log.
 */
export function redactSecrets(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(CREDENTIAL_PAIR, '"$1":"[redacted]"').replace(AUTH_SCHEME, "$1 [redacted]");
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = /password|token|secret|authorization|credential/i.test(key)
        ? "[redacted]"
        : redactSecrets(item);
    }
    return out;
  }
  return value;
}

/** Returns `true` when `text` still contains one of the given secrets. */
export function containsSecret(text: string, secrets: readonly string[]): boolean {
  return secrets.some((secret) => secret.length > 0 && text.includes(secret));
}

/**
 * Single-flight lock for OAuth / STS token refresh.
 *
 * Concurrent callers share one in-flight refresh, so a race can never mint two
 * tokens or leak the loser's token.
 */
export class RefreshMutex {
  private inFlight: Promise<string> | null = null;
  private refreshes = 0;

  /** Number of refreshes actually executed. */
  get count(): number {
    return this.refreshes;
  }

  /** Runs `refresh` at most once for all concurrent callers. */
  run(refresh: () => Promise<string>): Promise<string> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    this.refreshes += 1;
    const pending = refresh().finally(() => {
      this.inFlight = null;
    });
    this.inFlight = pending;
    return pending;
  }
}
