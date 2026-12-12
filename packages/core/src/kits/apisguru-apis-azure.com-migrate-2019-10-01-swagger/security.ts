/**
 * Hardening helpers of the Azure Migrate V2 SDK: error type, secret redaction,
 * prototype-pollution stripping and path/header sanitising.
 */
import type { PathValue } from "./options";

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Upper bound for any single path parameter before encoding. */
const MAX_PATH_PARAM_LENGTH = 4_096;

/**
 * Bearer tokens, JWTs, opaque credentials and `key=value` secrets that must
 * never leak through error messages, tool results or logs.
 */
const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[^\s"',;]+/gi,
  /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  /\b(?:access|refresh|id|bearer|auth)?_?token["']?\s*[=:]\s*["']?[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b(?:client_secret|api[_-]?key|apikey|password|secret)["']?\s*[=:]\s*["']?[A-Za-z0-9._~+/=-]{8,}/gi,
];

/** Replace every credential-looking fragment of `text` with `[REDACTED]`. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
}

/** True when `key` is a prototype-pollution sink. */
export function isUnsafeKey(key: string): boolean {
  const normalized = key.trim().toLowerCase();
  return normalized === "__proto__" || normalized === "constructor" || normalized === "prototype";
}

/**
 * Deep copy `value` dropping `__proto__`, `constructor` and `prototype` keys so
 * a hostile payload can never mutate `Object.prototype`.
 */
export function stripUnsafeKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => stripUnsafeKeys(entry));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (!isUnsafeKey(key)) {
      target[key] = stripUnsafeKeys(source[key]);
    }
  }
  return target;
}

/** Rejects header values carrying CRLF, which would split the header block. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encodes one path parameter, rejecting traversal and control characters. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter exceeds maximum length");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Unsafe control character in path parameter");
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  for (const candidate of [raw, decoded]) {
    const normalized = candidate.replace(/%2e/gi, ".").replace(/%2f/gi, "/").replace(/%5c/gi, "\\");
    if (
      normalized.includes("..") ||
      normalized.includes("/") ||
      normalized.includes("\\") ||
      normalized.startsWith(".") ||
      normalized.includes("://") ||
      normalized.includes("@")
    ) {
      throw new Error("Unsafe path parameter");
    }
  }
  return encodeURIComponent(raw);
}
