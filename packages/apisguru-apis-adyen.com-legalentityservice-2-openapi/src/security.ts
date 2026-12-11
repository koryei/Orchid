/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value or throws a `SecurityError`.
 * Messages are static: they never echo the rejected value, so credentials
 * (API keys, bearer tokens) can never leak into logs or error surfaces.
 */

export type SecurityCode = "origin" | "path" | "header" | "json" | "depth" | "size" | "pollution";

export class SecurityError extends Error {
  readonly code: SecurityCode;

  constructor(code: SecurityCode, message: string) {
    super(message);
    this.name = "SecurityError";
    this.code = code;
  }
}

/** Domains the SDK talks to when no explicit allow-list is configured. */
export const DEFAULT_ALLOWED_HOSTS: readonly string[] = ["adyen.com", "adyenpayments.com"];

/** Maximum accepted JSON body size in characters. */
export const MAX_BODY_CHARS = 4 * 1024 * 1024;

/** Maximum accepted JSON nesting depth. */
export const MAX_BODY_DEPTH = 32;

/** Maximum accepted path parameter length in characters. */
export const MAX_PARAM_CHARS = 512;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%c0%ae|%c0%af|%c1%9c/i;
const RAW_TRAVERSAL = /(?:^|[\\/])\.\.(?:[\\/]|$)/;
const ABSOLUTE_REFERENCE = /^[a-z][a-z0-9+.-]*:|^\/\//i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_CONTROL = /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i;
const LINE_SEPARATORS = /[\u2028\u2029]/;

const INTERNAL_HOST_SUFFIXES = [".local", ".localhost", ".internal", ".localdomain", ".home.arpa"];
const PRIVATE_IPV4 = /^(?:0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;

/** True when `host` is one of `allowed` or a subdomain of one of them. */
export function isHostAllowed(host: string, allowed: readonly string[] = DEFAULT_ALLOWED_HOSTS): boolean {
  const normalized = host.toLowerCase().replace(/\.$/, "");
  if (normalized.length === 0) return false;
  return allowed.some((entry) => {
    const domain = entry.toLowerCase();
    return normalized === domain || normalized.endsWith(`.${domain}`);
  });
}

/** True for loopback, link-local, private, unique-local and internal hosts. */
export function isInternalHost(host: string): boolean {
  const normalized = host
    .toLowerCase()
    .replace(/^\[/, "")
    .replace(/\]$/, "")
    .replace(/\.$/, "");
  if (normalized.length === 0) return true;
  if (normalized === "localhost" || normalized === "0.0.0.0" || normalized === "::" || normalized === "::1") return true;
  if (normalized.includes(":")) return /^[0-9a-f:]+$/.test(normalized);
  if (PRIVATE_IPV4.test(normalized)) return true;
  return INTERNAL_HOST_SUFFIXES.some((suffix) => normalized.endsWith(suffix));
}

/**
 * Validates a base URL before any request is sent: rejects non-HTTP(S)
 * schemes, embedded credentials, internal addresses and, when supplied,
 * anything outside the strict host allow-list (SSRF / origin override).
 */
export function assertSafeBaseUrl(baseUrl: string, allowed?: readonly string[]): URL {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new SecurityError("origin", "Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new SecurityError("origin", "Unsupported protocol");
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new SecurityError("origin", "Credentials in base URL are not allowed");
  }
  if (allowed && allowed.length > 0) {
    if (!isHostAllowed(parsed.hostname, allowed)) {
      throw new SecurityError("origin", "Host is not in the allowed list");
    }
  } else if (isInternalHost(parsed.hostname)) {
    throw new SecurityError("origin", "Host resolves to a private or internal address");
  }
  return parsed;
}

/**
 * Validates and percent-encodes a single path parameter. Rejects traversal
 * sequences (raw and percent-encoded), encoded slashes, absolute references,
 * control characters and oversized values.
 */
export function safePathParam(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new SecurityError("path", `Missing path parameter: ${name}`);
  }
  if (value.length > MAX_PARAM_CHARS) {
    throw new SecurityError("path", `Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value) || ENCODED_CONTROL.test(value)) {
    throw new SecurityError("path", `Control characters in path parameter: ${name}`);
  }
  if (ENCODED_TRAVERSAL.test(value)) {
    throw new SecurityError("path", `Encoded separators in path parameter: ${name}`);
  }
  if (value.includes("..") || RAW_TRAVERSAL.test(value)) {
    throw new SecurityError("path", `Path traversal in path parameter: ${name}`);
  }
  if (ABSOLUTE_REFERENCE.test(value)) {
    throw new SecurityError("path", `Absolute reference in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Validates a header name/value pair: rejects CRLF and other control
 * characters. The rejected value is never echoed back.
 */
export function safeHeader(name: string, value: string): [string, string] {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new SecurityError("header", "Invalid header name");
  }
  if (CONTROL_CHARS.test(value) || LINE_SEPARATORS.test(value)) {
    throw new SecurityError("header", `Invalid CRLF sequence in header ${name}`);
  }
  return [name, value];
}

/**
 * Iteratively scans a payload for denial-of-service and prototype-pollution
 * hazards. Returns static issue labels (never the offending data) so the scan
 * is safe to run on untrusted input and cannot overflow the stack.
 */
export function scanPayload(value: unknown, maxDepth = MAX_BODY_DEPTH, maxChars = MAX_BODY_CHARS): string[] {
  const issues: string[] = [];
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let visited = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    visited += 1;
    if (visited > maxChars) {
      issues.push("Payload too large");
      break;
    }
    if (current.depth > maxDepth) {
      issues.push("Payload nesting too deep");
      break;
    }
    const node = current.node;
    if (node === null || typeof node !== "object") continue;
    if (Array.isArray(node)) {
      for (const item of node) stack.push({ node: item, depth: current.depth + 1 });
      continue;
    }
    for (const key of Object.keys(node)) {
      if (DANGEROUS_KEYS.has(key)) {
        issues.push("Dangerous object key rejected");
        continue;
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: current.depth + 1 });
    }
  }
  if (issues.length === 0 && value !== undefined) {
    const serialized = JSON.stringify(value);
    if (typeof serialized === "string" && serialized.length > maxChars) {
      issues.push("Payload too large");
    }
  }
  return issues;
}

/** Throws a `SecurityError` when the payload is unsafe to forward. */
export function assertSafePayload(value: unknown, maxChars = MAX_BODY_CHARS): void {
  const issues = scanPayload(value, MAX_BODY_DEPTH, maxChars);
  const first = issues[0];
  if (first === undefined) return;
  if (first.startsWith("Dangerous")) throw new SecurityError("pollution", first);
  if (first.startsWith("Payload too large")) throw new SecurityError("size", first);
  throw new SecurityError("depth", first);
}

/** Rejects keys that could pollute `Object.prototype` when a payload is merged. */
export function assertNoPrototypePollution(value: unknown): void {
  const issues = scanPayload(value, MAX_BODY_DEPTH, MAX_BODY_CHARS).filter((issue) => issue.startsWith("Dangerous"));
  if (issues.length > 0) {
    throw new SecurityError("pollution", "Dangerous object key rejected");
  }
}

/** Copies `source` into a fresh null-prototype object, rejecting dangerous keys. */
export function safeAssign(source: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new SecurityError("pollution", "Dangerous object key rejected");
    }
    out[key] = source[key];
  }
  return out;
}

/** Redacts secret-looking material from a diagnostic string. */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(bearer|basic)\s+[^\s,;]+/gi, "$1 [redacted]")
    .replace(
      /(x-api-key|api[-_]?key|authorization|access[-_]?token|refresh[-_]?token|token|secret|password)(["']?\s*[:=]\s*["']?)[^\s"',;&]+/gi,
      "$1$2[redacted]"
    )
    .replace(/\b(?:AQ|sk|pk)_[A-Za-z0-9_]{8,}\b/g, "[redacted]")
    .replace(/\b[A-Za-z0-9]{24,}\b/g, "[redacted]");
}

/** Escapes a string so it is safe to embed in a log line (no CRLF, no secrets). */
export function safeLogValue(value: string, maxLength = 120): string {
  const flat = value.replace(/[\r\n\u2028\u2029]/g, " ").replace(/[\u0000-\u001f\u007f]/g, "?");
  const clipped = flat.length > maxLength ? `${flat.slice(0, maxLength)}[cut]` : flat;
  return redactSecrets(clipped);
}

/**
 * Single-flight wrapper used for credential refresh: concurrent callers share
 * one in-flight refresh instead of racing and overwriting each other's token.
 */
export function createSingleFlight<T>(load: () => Promise<T>): () => Promise<T> {
  let inflight: Promise<T> | null = null;
  return (): Promise<T> => {
    if (inflight) return inflight;
    const pending = load().finally(() => {
      inflight = null;
    });
    inflight = pending;
    return pending;
  };
}
