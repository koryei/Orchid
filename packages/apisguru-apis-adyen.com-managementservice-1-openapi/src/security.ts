/**
 * Input validation and encoding helpers for the Adyen Management API v1 SDK.
 *
 * Every value that reaches a URL, a header or a JSON body is checked here, so
 * the transport layer can stay small and the MCP schemas can reuse the same
 * predicates.
 */
import type { JsonObject } from "./types";

const MAX_DEPTH = 12;
const MAX_NODES = 5000;
const MAX_STRING = 100_000;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Header names are RFC 7230 tokens. */
export function assertSafeHeaderName(name: string): void {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
}

/** Header values must not contain CR/LF or NUL, which would inject headers. */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Header ${name} contains forbidden control characters`);
  }
  return value.trim();
}

/**
 * A path parameter must be non-empty, bounded and free of traversal tricks.
 * Slashes are allowed because they are percent-encoded before use.
 */
export function isSafePathParam(value: string): boolean {
  if (value.length === 0 || value.length > 256) return false;
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;
  if (value.includes("..") || value.includes("\\")) return false;
  return true;
}

/** Encodes a validated path parameter for use inside a URL path segment. */
export function encodePathParam(name: string, value: string): string {
  if (!isSafePathParam(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Query values must be bounded scalars without control bytes. */
export function isSafeQueryValue(value: string | number | boolean): boolean {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  if (value.length > 2048) return false;
  return !/[\u0000-\u001f\u007f]/.test(value);
}

/** The whole endpoint path must stay inside the pinned origin. */
export function isSafePath(path: string): boolean {
  if (!path.startsWith("/")) return false;
  if (path.includes("..") || path.includes("\\")) return false;
  if (/[\u0000-\u001f\u007f]/.test(path)) return false;
  return !/^\/\/|:\/\//.test(path.slice(1));
}

/** Only http(s) base URLs with no credentials are accepted. */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Invalid base URL: ${raw}`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported base URL protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return url;
}

/**
 * Walks a JSON value and returns a problem description, or `null` when the
 * value is bounded and free of prototype-polluting keys.
 */
export function boundedJsonProblem(value: unknown, depth = 0, budget = { nodes: 0 }): string | null {
  if (depth > MAX_DEPTH) return "JSON nesting too deep";
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) return "JSON has too many nodes";
  if (value === null || typeof value === "boolean" || typeof value === "number") return null;
  if (typeof value === "string") {
    return value.length > MAX_STRING ? "JSON string too long" : null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const problem = boundedJsonProblem(item, depth + 1, budget);
      if (problem !== null) return problem;
    }
    return null;
  }
  if (typeof value === "object") {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) return `Forbidden JSON key: ${key}`;
      const problem = boundedJsonProblem(item, depth + 1, budget);
      if (problem !== null) return problem;
    }
    return null;
  }
  return "Unsupported JSON value";
}

/** Throws when the body is not a bounded, pollution-free JSON object. */
export function assertBoundedJson(body: JsonObject): void {
  const problem = boundedJsonProblem(body);
  if (problem !== null) {
    throw new Error(problem);
  }
}

/** Removes any configured secret from an error message. */
export function redactSecrets(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length > 0) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Collapses concurrent calls into one shared in-flight promise. */
export function createSingleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return (): Promise<T> => {
    if (pending === null) {
      pending = task().finally(() => {
        pending = null;
      });
    }
    return pending;
  };
}
