/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper here is pure, allocation-bounded and free of runtime dependencies.
 */

/** Longest value accepted for a single URL path segment. */
export const MAX_PATH_SEGMENT_LENGTH = 256;

/** Maximum nesting depth accepted for an outgoing JSON request body. */
export const MAX_BODY_DEPTH = 32;

/** Maximum nesting depth accepted for untrusted MCP tool input. */
export const MAX_INPUT_DEPTH = 12;

/** Maximum length accepted for a single untrusted string. */
export const MAX_INPUT_STRING_LENGTH = 8_192;

/** Maximum number of entries accepted in an untrusted array or object. */
export const MAX_INPUT_COLLECTION_SIZE = 512;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_OR_SEPARATOR = /[\u0000-\u001f\u007f/\\]/;

/** True for keys that could mutate an object prototype when assigned. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * Decode percent-encoding repeatedly so double- or triple-encoded payloads
 * (`%252e%252e`) cannot slip past a single decode pass.
 */
export function decodeRepeated(value: string, rounds = 3): string {
  let current = value;
  for (let index = 0; index < rounds; index += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * True when a value may be embedded as exactly one URL path segment.
 *
 * Rejects empty/oversized values, control characters, path separators and any
 * `.`/`..` segment that survives repeated percent-decoding.
 */
export function isSafePathSegment(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PATH_SEGMENT_LENGTH) {
    return false;
  }
  const decoded = decodeRepeated(value);
  if (CONTROL_OR_SEPARATOR.test(decoded)) {
    return false;
  }
  return !decoded.split(/[\\/]/).some((part) => part === "." || part === "..");
}

/**
 * Reject CR, LF and NUL so a header value cannot smuggle extra headers.
 *
 * @throws Error when the value contains a line break or NUL byte.
 */
export function assertSafeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Replace a secret everywhere in a message so it can never reach a log. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < 4) {
    return message;
  }
  return message.split(secret).join("[REDACTED]");
}

/**
 * Deep-copy a JSON body, dropping prototype-pollution keys and bounding depth.
 *
 * Circular references are cut instead of recursing forever.
 *
 * @throws Error when the body nests deeper than {@link MAX_BODY_DEPTH}.
 */
export function sanitizeJsonValue(value: unknown, depth = 0, seen: Set<unknown> = new Set()): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) {
      return null;
    }
    seen.add(value);
    const mapped = value.map((entry) => sanitizeJsonValue(entry, depth + 1, seen));
    seen.delete(value);
    return mapped;
  }
  if (value !== null && typeof value === "object") {
    if (seen.has(value)) {
      return null;
    }
    seen.add(value);
    const source = value as Record<string, unknown>;
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(source)) {
      if (isDangerousKey(key)) {
        continue;
      }
      output[key] = sanitizeJsonValue(entry, depth + 1, seen);
    }
    seen.delete(value);
    return output;
  }
  return value;
}

/**
 * Bounded structural inspection of untrusted MCP input.
 *
 * Runs before any Zod parse so oversized strings, huge collections, cyclic
 * graphs, excessive nesting and prototype-pollution keys are refused cheaply.
 *
 * @returns a human readable issue, or `null` when the input is acceptable.
 */
export function inspectUntrustedInput(value: unknown): string | null {
  const path: unknown[] = [];

  const walk = (node: unknown, depth: number): string | null => {
    if (depth > MAX_INPUT_DEPTH) {
      return "input exceeds the maximum nesting depth";
    }
    if (typeof node === "string") {
      return node.length > MAX_INPUT_STRING_LENGTH ? "string value exceeds the maximum length" : null;
    }
    if (typeof node !== "object" || node === null) {
      return null;
    }
    if (path.includes(node)) {
      return "input contains a circular reference";
    }
    path.push(node);
    let issue: string | null = null;
    if (Array.isArray(node)) {
      if (node.length > MAX_INPUT_COLLECTION_SIZE) {
        issue = "array exceeds the maximum size";
      }
      for (const entry of node) {
        if (issue !== null) {
          break;
        }
        issue = walk(entry, depth + 1);
      }
    } else {
      const record = node as Record<string, unknown>;
      const keys = Object.keys(record);
      if (keys.length > MAX_INPUT_COLLECTION_SIZE) {
        issue = "object exceeds the maximum size";
      }
      for (const key of keys) {
        if (issue !== null) {
          break;
        }
        if (isDangerousKey(key)) {
          issue = `forbidden property: ${key}`;
          break;
        }
        issue = walk(record[key], depth + 1);
      }
    }
    path.pop();
    return issue;
  };

  return walk(value, 0);
}
