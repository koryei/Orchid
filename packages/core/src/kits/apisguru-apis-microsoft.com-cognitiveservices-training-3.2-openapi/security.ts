/**
 * Hardening primitives shared by the Training SDK client and its MCP server.
 *
 * Everything here is defensive: path segments are encoded and checked for
 * traversal, payloads are stripped of prototype-polluting keys, secrets are
 * redacted from error text, and untrusted MCP input is bounded before any
 * recursive schema validation runs.
 */

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const MAX_PAYLOAD_DEPTH = 32;
const MAX_NODES = 5000;
const MAX_DEPTH = 12;
const MAX_STRING = 65536;

/** True when the text contains a NUL, CR, LF or other control character. */
export function hasControlCharacters(value: string): boolean {
  return CONTROL_CHARACTERS.test(value);
}

/** Percent-decode a path segment, tolerating malformed escapes. */
export function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Reject paths that could escape the base path through dot segments, encoded
 * dots (`%2e%2e`), encoded slashes, control characters or encoded CR/LF.
 */
export function assertSafePath(path: string): void {
  if (hasControlCharacters(path)) {
    throw new Error("Invalid control character in path");
  }
  for (const segment of path.split(/[/\\]/)) {
    const decoded = decodeSegment(segment);
    if (hasControlCharacters(decoded)) {
      throw new Error("Invalid control character in path");
    }
    const normalized = decoded.trim().toLowerCase();
    if (normalized === "." || normalized === "..") {
      throw new Error("Path traversal blocked");
    }
  }
}

/** Encode one path parameter and refuse dot-only segments. */
export function safePathSegment(value: string): string {
  if (hasControlCharacters(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  const encoded = encodeURIComponent(value);
  if (encoded === "." || encoded === "..") {
    throw new Error("Invalid path segment");
  }
  return encoded;
}

/**
 * Recursively rebuild a payload, dropping `__proto__`, `constructor` and
 * `prototype` keys and refusing absurdly deep structures.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nested too deeply");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (UNSAFE_KEYS.has(key)) {
      continue;
    }
    out[key] = sanitizePayload(item, depth + 1);
  }
  return out;
}

/** JSON encode a sanitized payload. */
export function safeJson(value: unknown): string {
  return JSON.stringify(sanitizePayload(value)) ?? "null";
}

/** Replace literal secret values inside a message. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Mask credential shaped fragments (`Training-Key: ...`, `Bearer ...`). */
export function redactText(text: string): string {
  return text
    .replace(
      /((?:training-key|authorization|x-api-key|api[-_]?key)\s*[:=]\s*)(?:bearer\s+)?[^\s,;]+/gi,
      "$1[redacted]"
    )
    .replace(/\bbearer\s+[^\s,;]+/gi, "bearer [redacted]");
}

/** Bound the size, depth and node count of untrusted input before parsing. */
export function assertBoundedInput(value: unknown): void {
  walk(value, 0, { nodes: 0 });
}

function walk(value: unknown, depth: number, budget: { nodes: number }): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new Error("Input payload too large");
  }
  if (depth > MAX_DEPTH) {
    throw new Error("Input payload nested too deeply");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING) {
      throw new Error("Input string too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const children: unknown[] = Array.isArray(value) ? value : Object.values(value as Record<string, unknown>);
  for (const child of children) {
    walk(child, depth + 1, budget);
  }
}
