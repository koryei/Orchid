/**
 * Input hardening shared by the SDK client and the MCP server.
 *
 * Every value that can reach the network (request bodies, query parameters,
 * header names and values, path segments, base URLs) is funnelled through one
 * of the guards below, so the red-team vectors (SSRF, path traversal,
 * prototype pollution, CRLF injection, payload bombs, token leakage) are
 * neutralised in exactly one place.
 */
import type { JsonObject } from "./types";

/** Keys that can mutate an object prototype when copied or merged. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_JSON_DEPTH = 12;
/** Maximum accepted node count of a JSON payload. */
export const MAX_JSON_NODES = 5_000;
/** Maximum accepted length of a single string in a JSON payload. */
export const MAX_STRING_LENGTH = 100_000;
/** Maximum length of a detail echoed into an error message. */
const MAX_DETAIL_LENGTH = 200;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CONTROL_CHARS_ALL = /[\u0000-\u001f\u007f]/g;
const ENCODED_SLASH = /%2f|%5c/i;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const SECRET_LIKE = /[A-Za-z0-9+/=_-]{20,}/g;

/** Raised when a caller supplies input that is unsafe to put on the wire. */
export class InvalidInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidInputError";
  }
}

function refuse(message: string): never {
  throw new InvalidInputError(message);
}

/** Rejects NUL, CR, LF and every other control character. */
export function assertNoControlChars(value: string, label: string): string {
  if (CONTROL_CHARS.test(value)) {
    refuse(`${label} contains a control character`);
  }
  return value;
}

/** Rejects header names that are not RFC 7230 tokens and values with CR/LF. */
export function assertSafeHeader(name: string, value: string): void {
  if (name.length === 0 || !HEADER_NAME.test(name)) {
    refuse(`unsafe header name "${name.slice(0, 40)}"`);
  }
  if (CONTROL_CHARS.test(value)) {
    refuse(`header "${name.slice(0, 40)}" contains a control character`);
  }
}

/** Accepts only absolute http(s) origins without embedded credentials. */
export function assertHttpOrigin(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    refuse("base URL is not a valid absolute URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    refuse(`refusing non-HTTP base URL scheme "${parsed.protocol}"`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    refuse("refusing base URL with embedded credentials");
  }
  return parsed;
}

function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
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

/** Rejects `..`, encoded dots, and raw or encoded slashes/backslashes. */
export function assertNoTraversal(value: string, label: string): string {
  const decoded = fullyDecode(value);
  if (
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("\u0000")
  ) {
    refuse(`${label} contains a path traversal sequence`);
  }
  return value;
}

/** Validates a static endpoint path before it is resolved against the origin. */
export function assertSafePath(path: string): string {
  assertNoControlChars(path, "request path");
  if (!path.startsWith("/")) {
    refuse("request path must be absolute");
  }
  if (fullyDecode(path.replace(/\\/g, "/")).includes("..") || ENCODED_SLASH.test(path)) {
    refuse("request path contains a path traversal sequence");
  }
  return path;
}

/** Percent-encodes one path parameter after refusing traversal payloads. */
export function encodePathSegment(segment: string): string {
  assertNoControlChars(segment, "path parameter");
  assertNoTraversal(segment, "path parameter");
  return encodeURIComponent(segment);
}

/** Keeps only finite scalars in a query object, refusing control characters. */
export function sanitizeQuery(
  query?: Record<string, unknown>
): Record<string, string | number | boolean> | undefined {
  if (query === undefined) {
    return undefined;
  }
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) {
      continue;
    }
    if (UNSAFE_KEYS.has(key)) {
      refuse(`query parameter name "${key}" is not allowed`);
    }
    if (typeof value === "string") {
      out[key] = assertNoControlChars(value, `query parameter "${key}"`);
    } else if (typeof value === "number") {
      if (!Number.isFinite(value)) {
        refuse(`query parameter "${key}" must be finite`);
      }
      out[key] = value;
    } else if (typeof value === "boolean") {
      out[key] = value;
    } else {
      refuse(`query parameter "${key}" must be a string, number or boolean`);
    }
  }
  return out;
}

/**
 * Deep-copies `value` into a fresh JSON tree, refusing unsafe keys, nesting
 * deeper than {@link MAX_JSON_DEPTH}, more than {@link MAX_JSON_NODES} nodes,
 * oversized strings and non-finite numbers.
 */
export function sanitizeJson(value: unknown): unknown {
  let budget = MAX_JSON_NODES;
  const walk = (node: unknown, depth: number): unknown => {
    budget -= 1;
    if (budget < 0) {
      refuse("payload exceeds the maximum node budget");
    }
    if (depth > MAX_JSON_DEPTH) {
      refuse("payload nesting is too deep");
    }
    if (node === null || typeof node === "boolean") {
      return node;
    }
    if (typeof node === "number") {
      if (!Number.isFinite(node)) {
        refuse("payload contains a non-finite number");
      }
      return node;
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        refuse("payload contains an oversized string");
      }
      return node;
    }
    if (Array.isArray(node)) {
      return node.map((item) => walk(item, depth + 1));
    }
    if (typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(node as Record<string, unknown>)) {
        if (UNSAFE_KEYS.has(key)) {
          refuse(`payload contains the unsafe key "${key}"`);
        }
        out[key] = walk(item, depth + 1);
      }
      return out;
    }
    refuse(`payload contains an unsupported ${typeof node} value`);
  };
  return walk(value, 0);
}

/** Sanitises a request body, treating `undefined`/`null` as an empty object. */
export function sanitizeObject(value: unknown): JsonObject {
  if (value === undefined || value === null) {
    return {};
  }
  if (typeof value !== "object" || Array.isArray(value)) {
    refuse("payload must be a plain JSON object");
  }
  return sanitizeJson(value) as JsonObject;
}

/** Removes token-shaped runs from text before it is logged or thrown. */
export function redactSecrets(text: string): string {
  return text.replace(SECRET_LIKE, "[redacted]");
}

/** Builds a short, sanitised, secret-free detail string from an error body. */
export function errorDetail(body: unknown): string {
  if (body === null || typeof body !== "object") {
    return "";
  }
  const record = body as Record<string, unknown>;
  const raw = record.message ?? record.Message ?? record.__type;
  if (typeof raw !== "string") {
    return "";
  }
  const flat = redactSecrets(raw.replace(CONTROL_CHARS_ALL, " ")).slice(0, MAX_DETAIL_LENGTH);
  return flat.trim();
}
