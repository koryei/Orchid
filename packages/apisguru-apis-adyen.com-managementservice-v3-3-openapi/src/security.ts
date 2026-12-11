/**
 * Hardening primitives shared by the SDK client and the MCP server:
 * origin pinning, path/header sanitisation, prototype-pollution guards,
 * bounded JSON validation, secret redaction and single-flight refreshes.
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c|00)/i;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Parses a base URL and rejects credentials, foreign schemes and opaque hosts. */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported base URL protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.hostname === "") {
    throw new Error("Base URL must declare a host");
  }
  return url;
}

/** Returns true when a resolved endpoint path cannot escape the pinned origin. */
export function isSafePath(path: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//")) return false;
  if (path.includes("\\") || path.includes("..")) return false;
  if (CONTROL_CHARS.test(path)) return false;
  return !/%(?:2e|5c|00)/i.test(path);
}

/** Throws unless the resolved endpoint path stays inside the pinned origin. */
export function assertSafePath(path: string): void {
  if (!isSafePath(path)) {
    throw new Error(`Unsafe endpoint path: ${path}`);
  }
}

/** Returns true when a path parameter value cannot smuggle traversal or CRLF. */
export function isSafePathParam(value: string): boolean {
  if (value.length === 0 || value.length > 256) return false;
  if (value.includes("\\") || value.includes("..")) return false;
  if (CONTROL_CHARS.test(value)) return false;
  return !ENCODED_TRAVERSAL.test(value);
}

/** Percent-encodes a path parameter after rejecting traversal and control bytes. */
export function encodePathParam(name: string, value: string): string {
  if (!isSafePathParam(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Returns true when a query value is free of control bytes and oversized payloads. */
export function isSafeQueryValue(value: string | number | boolean): boolean {
  if (typeof value !== "string") return true;
  if (value.length > 2048) return false;
  return !CONTROL_CHARS.test(value);
}

/** Rejects header names that are not RFC 7230 tokens. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Unsafe header name: ${name}`);
  }
}

/** Rejects CRLF and control bytes inside a header value. */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (value.length > 8192 || CONTROL_CHARS.test(value)) {
    throw new Error(`Unsafe header value for ${name}`);
  }
  return value;
}

/** Rejects prototype-polluting keys. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Forbidden object key: ${key}`);
  }
}

/** Resource limits applied to untrusted JSON before it reaches the network. */
export interface BoundedJsonLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
}

/** Default budgets: shallow, small and short enough to defeat ReDoS-style floods. */
export const DEFAULT_JSON_LIMITS: BoundedJsonLimits = {
  maxDepth: 8,
  maxNodes: 2000,
  maxStringLength: 8192,
};

/** Returns a human-readable problem description, or null when the payload is bounded and clean. */
export function boundedJsonProblem(value: unknown, limits: BoundedJsonLimits = DEFAULT_JSON_LIMITS): string | null {
  let nodes = 0;
  const walk = (node: unknown, depth: number): string | null => {
    nodes += 1;
    if (nodes > limits.maxNodes) return "JSON payload exceeds node budget";
    if (depth > limits.maxDepth) return "JSON payload nesting too deep";
    if (typeof node === "string") {
      return node.length > limits.maxStringLength ? "JSON payload string too long" : null;
    }
    if (node === null || typeof node !== "object") return null;
    if (Array.isArray(node)) {
      for (const item of node) {
        const problem = walk(item, depth + 1);
        if (problem !== null) return problem;
      }
      return null;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) return `Forbidden object key: ${key}`;
      const problem = walk(child, depth + 1);
      if (problem !== null) return problem;
    }
    return null;
  };
  return walk(value, 0);
}

/** Throws when a payload is too deep, too large or carries prototype-polluting keys. */
export function assertBoundedJson(value: unknown, limits: BoundedJsonLimits = DEFAULT_JSON_LIMITS): void {
  const problem = boundedJsonProblem(value, limits);
  if (problem !== null) {
    throw new Error(problem);
  }
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]"],
  [/\b(?:sk|pk|tok|key)[-_][A-Za-z0-9]{6,}\b/g, "[redacted]"],
  [/(X-API-Key|Authorization|Cookie|Set-Cookie)(\s*[:=]\s*)\S+/gi, "$1$2[redacted]"],
];

/** Removes known secrets and credential-shaped substrings from free text. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Collapses concurrent callers onto one in-flight task so refreshes cannot race. */
export function createSingleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let inFlight: Promise<T> | null = null;
  return (): Promise<T> => {
    if (inFlight === null) {
      inFlight = task().finally(() => {
        inFlight = null;
      });
    }
    return inFlight;
  };
}
