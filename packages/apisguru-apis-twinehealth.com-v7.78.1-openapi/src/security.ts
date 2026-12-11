/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value or throws an `UnsafeInputError`
 * whose message never echoes the rejected value, so secrets cannot leak through
 * error messages or logs.
 */

export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Rejects CR/LF/NUL and every other control character in a header name or value. */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) throw new UnsafeInputError("Unsafe header name");
  if (CONTROL_CHARS.test(value)) throw new UnsafeInputError(`Unsafe characters in header ${name}`);
  return value;
}

/** Rejects traversal, encoded traversal, separators, control characters and dot-dot values. */
export function assertSafePathParam(value: string): string {
  if (typeof value !== "string" || value.length === 0) throw new UnsafeInputError("Unsafe path parameter");
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new UnsafeInputError("Unsafe path parameter");
  }
  if (CONTROL_CHARS.test(value)) throw new UnsafeInputError("Unsafe path parameter");
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new UnsafeInputError("Unsafe path parameter");
  }
  if (decoded !== value) {
    if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\") || CONTROL_CHARS.test(decoded)) {
      throw new UnsafeInputError("Unsafe path parameter");
    }
  }
  return encodeURIComponent(value);
}

/** Rejects query keys or values that would inject extra parameters or headers. */
export function assertSafeQuery(key: string, value: string): string {
  if (key.length === 0 || CONTROL_CHARS.test(key) || key.includes("&") || key.includes("=")) {
    throw new UnsafeInputError("Unsafe query parameter name");
  }
  if (CONTROL_CHARS.test(value)) throw new UnsafeInputError(`Unsafe characters in query parameter ${key}`);
  return value;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Deep-copies plain JSON data, dropping prototype-polluting keys and functions. */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > 64) throw new UnsafeInputError("Input nesting too deep");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new UnsafeInputError("Invalid numeric value");
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > 10_000) throw new UnsafeInputError("Input array too large");
    return value.map((entry) => sanitizeJsonValue(entry, depth + 1));
  }
  if (typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    const keys = Object.keys(source);
    if (keys.length > 10_000) throw new UnsafeInputError("Input object too large");
    for (const key of keys) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      out[key] = sanitizeJsonValue(source[key], depth + 1);
    }
    return out;
  }
  throw new UnsafeInputError("Unsupported JSON value");
}

/** True when a parsed JSON value carries a prototype-pollution payload. */
export function hasPrototypePollution(value: unknown, depth = 0): boolean {
  if (depth > 64 || value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((entry) => hasPrototypePollution(entry, depth + 1));
  const source = value as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (hasPrototypePollution(source[key], depth + 1)) return true;
  }
  return false;
}

/** Serialises a body only after it has been sanitised. */
export function safeJsonStringify(value: unknown): string {
  return JSON.stringify(sanitizeJsonValue(value)) ?? "null";
}

/** Redacts bearer/refresh tokens, API keys and Basic credentials from free text. */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [redacted]")
    .replace(/Basic\s+[^\s"',;]+/gi, "Basic [redacted]")
    .replace(/((?:access|refresh|id)_token"\s*:\s*")[^"]*"/gi, '$1[redacted]"')
    .replace(/((?:api[-_]?key|token|secret|password)"\s*:\s*")[^"]*"/gi, '$1[redacted]"')
    .replace(/([?&](?:access_token|refresh_token|api_key|token)=)[^&\s"']+/gi, "$1[redacted]");
}

/** Limits a string handed back to callers so hostile upstreams cannot blow up memory or regex time. */
export function limitLength(text: string, max = 100_000): string {
  return text.length > max ? text.slice(0, max) : text;
}

/** Counts nesting depth without recursion so deeply nested payloads are rejected early. */
export function exceededNesting(text: string, max = 64): boolean {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{" || char === "[") {
      depth += 1;
      if (depth > max) return true;
    } else if (char === "}" || char === "]") depth = Math.max(0, depth - 1);
  }
  return false;
}

/** Serialises refresh work per token so concurrent 401s cannot fire parallel refreshes. */
export class RefreshMutex {
  private pending: Promise<void> | null = null;

  async run<T>(task: () => Promise<T>): Promise<T> {
    while (this.pending) await this.pending;
    let release: () => void = () => undefined;
    this.pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    try {
      return await task();
    } finally {
      this.pending = null;
      release();
    }
  }
}

/**
 * Iteratively (never recursively) walks a value and rejects oversized or deeply
 * nested payloads before a recursive Zod schema can be handed them.
 */
export function assertBoundedInput(value: unknown, maxDepth = 64, maxNodes = 100_000): void {
  const stack: Array<{ readonly value: unknown; readonly depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    nodes += 1;
    if (nodes > maxNodes) throw new UnsafeInputError("Input exceeds the maximum size");
    if (entry.depth > maxDepth) throw new UnsafeInputError("Input nesting too deep");
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > 100_000) throw new UnsafeInputError("Input string too long");
      continue;
    }
    if (Array.isArray(current)) {
      if (current.length > 10_000) throw new UnsafeInputError("Input array too large");
      for (const item of current) stack.push({ value: item, depth: entry.depth + 1 });
      continue;
    }
    if (current !== null && typeof current === "object") {
      const source = current as Record<string, unknown>;
      const keys = Object.keys(source);
      if (keys.length > 10_000) throw new UnsafeInputError("Input object too large");
      for (const key of keys) stack.push({ value: source[key], depth: entry.depth + 1 });
    }
  }
}
