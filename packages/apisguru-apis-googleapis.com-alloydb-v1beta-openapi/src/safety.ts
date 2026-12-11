/**
 * Shared input hardening for the SDK client and the MCP server.
 *
 * Every helper here is defensive: path parameters are checked for traversal,
 * JSON payloads are stripped of prototype-polluting keys, and secrets are
 * removed from error messages before they reach a caller or a log.
 */

/** Hard cap for a single user supplied string (path parameter, query value). */
export const MAX_STRING_LENGTH = 1024;

/** Hard cap for a serialised JSON request body. */
export const MAX_PAYLOAD_BYTES = 262_144;

/** Hard cap for the nesting depth of a JSON request body. */
export const MAX_DEPTH = 12;

/** Keys that can pollute a prototype when merged into a plain object. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** True for NUL, CR, LF and the other ASCII control characters. */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/** True when a key would pollute `Object.prototype` if merged blindly. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * True when a path segment resolves to `.` or `..`, including after up to
 * three rounds of percent-decoding (`%2e%2e`, `%252e%252e`, ...).
 */
export function isUnsafeSegment(segment: string): boolean {
  let current = segment;
  for (let round = 0; round < 3; round += 1) {
    if (current.split("/").some((part) => part === "." || part === "..")) {
      return true;
    }
    const next = decodeOnce(current);
    if (next === current) {
      return false;
    }
    current = next;
  }
  return current.split("/").some((part) => part === "." || part === "..");
}

/** True when a path parameter value could escape its position in the path. */
export function isUnsafePathValue(value: string): boolean {
  if (hasControlChars(value) || value.includes("\\")) {
    return true;
  }
  const encoded = encodeURIComponent(value).replace(/%2F/gi, "/");
  return encoded.split("/").some(isUnsafeSegment);
}

/** Encode one path parameter, refusing traversal and control characters. */
export function encodePathValue(value: string): string {
  if (hasControlChars(value) || value.includes("\\")) {
    throw new Error("Unsafe character in path parameter");
  }
  const encoded = encodeURIComponent(value).replace(/%2F/gi, "/");
  if (encoded.split("/").some(isUnsafeSegment)) {
    throw new Error("Path traversal blocked");
  }
  return encoded;
}

/** Reject a concrete request path containing dot segments or control bytes. */
export function assertSafePath(path: string): void {
  if (hasControlChars(path) || path.includes("\\")) {
    throw new Error("Unsafe character in request path");
  }
  let probe = path;
  for (let round = 0; round < 3; round += 1) {
    if (probe.split("/").some((part) => part === "." || part === "..")) {
      throw new Error("Path traversal blocked");
    }
    const next = decodeOnce(probe);
    if (next === probe) {
      return;
    }
    probe = next;
  }
  if (probe.split("/").some((part) => part === "." || part === "..")) {
    throw new Error("Path traversal blocked");
  }
}

/**
 * Deep copy of a JSON value with prototype-polluting keys removed and a
 * bounded nesting depth.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isDangerousKey(key)) {
        continue;
      }
      out[key] = sanitizeJson(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Describe why a payload is unsafe (too large, too deep, too many nodes,
 * forbidden keys) or return `null` when it is acceptable.
 */
export function payloadProblem(value: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > 10_000) {
      return "Payload has too many nodes";
    }
    if (item.depth > MAX_DEPTH) {
      return "Payload nesting too deep";
    }
    const entry = item.value;
    if (typeof entry === "string" && entry.length > MAX_STRING_LENGTH * 64) {
      return "Payload string too long";
    }
    if (Array.isArray(entry)) {
      for (const child of entry) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
    } else if (entry !== null && typeof entry === "object") {
      const record = entry as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (isDangerousKey(key)) {
          return `Payload contains forbidden key "${key}"`;
        }
        stack.push({ value: record[key], depth: item.depth + 1 });
      }
    }
  }
  let text: string;
  try {
    text = JSON.stringify(value) ?? "";
  } catch {
    return "Payload must be JSON-serialisable";
  }
  if (text.length > MAX_PAYLOAD_BYTES) {
    return `Payload exceeds ${MAX_PAYLOAD_BYTES} bytes`;
  }
  return null;
}

/** Replace every occurrence of a secret in a message with `[redacted]`. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
