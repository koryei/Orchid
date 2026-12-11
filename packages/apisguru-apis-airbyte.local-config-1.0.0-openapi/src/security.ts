/**
 * Defence-in-depth guards shared by the SDK client and the MCP server.
 *
 * Everything here is dependency-free and side-effect free so it tree-shakes
 * into the minified bundle:
 *
 * - {@link assertSafePath} blocks origin escapes (SSRF) and path traversal.
 * - {@link assertSafeHeader} blocks CRLF / header injection.
 * - {@link assertSafePayload} blocks prototype pollution, circular
 *   references, oversized payloads and deep nesting (schema denial of
 *   service through the MCP tool inputs).
 * - {@link redactSecrets} / {@link redactUrl} keep credentials out of errors.
 * - {@link createSingleFlight} collapses concurrent auth refreshes into one.
 */

/** Error raised when untrusted input fails a security guard. */
export class SecurityError extends Error {
  /** Stable machine-readable reason code. */
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SecurityError";
    this.code = code;
  }
}

/** Maximum accepted length of a request path. */
export const MAX_PATH_LENGTH = 2048;

/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_PAYLOAD_DEPTH = 24;

/** Maximum accepted number of JSON nodes in a payload. */
export const MAX_PAYLOAD_NODES = 20_000;

/** Maximum accepted approximate serialized size of a payload, in bytes. */
export const MAX_PAYLOAD_BYTES = 262_144;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_UNSAFE = /%(?:2e|2f|5c|00|0a|0d)/i;

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Validates an API path before it is joined with the configured base URL.
 *
 * Rejects relative paths, control characters, backslashes and traversal
 * segments, including ones hidden behind repeated percent-encoding
 * (`..`, `%2e%2e`, `%252e%252e`, `%2f`, `%5c`).
 */
export function assertSafePath(path: string): string {
  if (!path.startsWith("/")) {
    throw new SecurityError("PATH_RELATIVE", `API path must start with "/": ${path}`);
  }
  if (path.length > MAX_PATH_LENGTH) {
    throw new SecurityError("PATH_TOO_LONG", "API path exceeds the maximum accepted length");
  }
  let current = path;
  for (let round = 0; round < 4; round++) {
    if (CONTROL_CHARS.test(current) || current.includes("\\")) {
      throw new SecurityError("PATH_CONTROL", "API path contains control characters or backslashes");
    }
    if (ENCODED_UNSAFE.test(current)) {
      throw new SecurityError("PATH_ENCODED", "API path contains encoded traversal or separator characters");
    }
    for (const segment of current.split("/")) {
      if (segment === "." || segment === "..") {
        throw new SecurityError("PATH_TRAVERSAL", "API path contains a traversal segment");
      }
    }
    const decoded = decodeOnce(current);
    if (decoded === current) {
      return path;
    }
    current = decoded;
  }
  throw new SecurityError("PATH_TRAVERSAL", "API path is still encoded after repeated decoding");
}

/**
 * Validates a header name/value pair, rejecting header injection through
 * CR, LF or NUL characters and invalid header names.
 */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError("HEADER_NAME", "Header name contains characters that are not allowed");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("HEADER_INJECTION", `Header "${name}" contains CR, LF or NUL characters`);
  }
  return value;
}

/**
 * Iteratively validates an untrusted JSON-like payload.
 *
 * Throws on prototype-polluting keys, circular references, excessive nesting
 * depth, excessive node count or excessive size. The walk is iterative (an
 * explicit stack) so hostile deep input cannot overflow the call stack.
 */
export function assertSafePayload(value: unknown, maxBytes: number = MAX_PAYLOAD_BYTES): void {
  const seen = new WeakSet<object>();
  const stack: Array<readonly [unknown, number]> = [[value, 0]];
  let nodes = 0;
  let bytes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const node = entry[0];
    const depth = entry[1];
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new SecurityError("PAYLOAD_NODES", "Payload exceeds the maximum node count");
    }
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new SecurityError("PAYLOAD_DEPTH", "Payload exceeds the maximum nesting depth");
    }
    if (typeof node === "string") {
      bytes += node.length;
    } else if (typeof node === "number" || typeof node === "boolean") {
      bytes += 8;
    } else if (node !== null && typeof node === "object") {
      if (seen.has(node)) {
        throw new SecurityError("PAYLOAD_CYCLE", "Payload contains a circular reference");
      }
      seen.add(node);
      if (Array.isArray(node)) {
        const items = node as readonly unknown[];
        for (const item of items) {
          stack.push([item, depth + 1]);
        }
      } else {
        for (const [key, child] of Object.entries(node)) {
          if (DANGEROUS_KEYS.has(key)) {
            throw new SecurityError("PROTOTYPE_POLLUTION", `Payload contains the forbidden key "${key}"`);
          }
          bytes += key.length;
          stack.push([child, depth + 1]);
        }
      }
    }
    if (bytes > maxBytes) {
      throw new SecurityError("PAYLOAD_SIZE", "Payload exceeds the maximum accepted size");
    }
  }
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]"],
  [/\b(api[_-]?key|token|secret|password|authorization)=([^&\s]+)/gi, "$1=[redacted]"],
  [/\/\/[^/@\s]+:[^/@\s]+@/g, "//[redacted]@"],
];

/** Removes credential material from arbitrary text before it is surfaced. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Strips userinfo, query string and fragment from a URL, then redacts it. */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.username = "";
    parsed.password = "";
    parsed.search = "";
    parsed.hash = "";
    return redactSecrets(parsed.toString());
  } catch {
    return redactSecrets(url);
  }
}

/**
 * Wraps a task so that concurrent callers share a single in-flight promise.
 *
 * Used for auth refresh: N concurrent 401 responses trigger exactly one
 * refresh, and a failed refresh never poisons later attempts.
 */
export function createSingleFlight<T>(): (task: () => Promise<T>) => Promise<T> {
  let inFlight: Promise<T> | null = null;
  return (task: () => Promise<T>): Promise<T> => {
    if (inFlight !== null) {
      return inFlight;
    }
    const started: Promise<T> = Promise.resolve()
      .then(task)
      .finally(() => {
        inFlight = null;
      });
    inFlight = started;
    return started;
  };
}
