/**
 * Shared, dependency-free primitives for Azure resource-provider SDKs.
 *
 * Everything here is generic: hardened path/header/query validation, secret
 * redaction, JSON budget enforcement, a single-flight token gate, an endpoint
 * table helper and a Web-Standards-only HTTP transport with bounded retries.
 * Packages import these instead of duplicating the same code per SDK.
 */

/** Placeholder written over any redacted secret. */
export const ASC_REDACTED = "[redacted]";

/** Control characters that must never reach a header or a path segment. */
const ASC_CONTROL = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token characters allowed in a header name. */
const ASC_HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Property names that can rewrite a prototype when assigned. */
const ASC_UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted path parameter value. */
const ASC_MAX_SEGMENT = 512;

/** Longest accepted header value. */
const ASC_MAX_HEADER = 8_192;

/** Byte/depth budget applied to untrusted JSON payloads. */
export interface AscJsonLimits {
  /** Maximum number of UTF-16 code units accepted. */
  readonly maxBytes: number;
  /** Maximum nesting depth accepted. */
  readonly maxDepth: number;
}

/** Conservative default budget for API responses. */
export const ASC_DEFAULT_JSON_LIMITS: AscJsonLimits = { maxBytes: 1_048_576, maxDepth: 32 };

/** One OpenAPI operation exposed by an SDK. */
export interface AscEndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature an SDK depends on (Web Standard subset). */
export type AscFetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type AscQueryValue = string | number | boolean | null | undefined;

/** Constructor options shared by every generated Azure client. */
export interface AscClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  token?: string;
  refreshToken?: () => Promise<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  maxResponseBytes?: number;
  maxResponseDepth?: number;
  fetch?: AscFetchLike;
}

/** Per-call options. */
export interface AscRequestOptions {
  readonly signal?: AbortSignal;
}

/** OData query parameters shared by collection operations. */
export interface AscODataParams {
  readonly filter?: string;
  readonly select?: string;
  readonly expand?: string;
}

/** Extra request settings used by the transport. */
export interface AscSendOptions {
  readonly query?: Record<string, AscQueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class AscApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function ascDecodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Validate and percent-encode one OpenAPI path parameter.
 *
 * Refuses empty values, control characters, encoded slashes and every
 * traversal shape, so a filled path can never escape its template.
 */
export function ascEncodePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > ASC_MAX_SEGMENT) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (ASC_CONTROL.test(value)) {
    throw new Error(`Control character rejected in path parameter: ${name}`);
  }
  const decoded = ascDecodeOnce(value);
  const lowered = decoded.toLowerCase();
  if (
    lowered === "." ||
    lowered === ".." ||
    lowered.includes("..") ||
    lowered.includes("/") ||
    lowered.includes("\\") ||
    /%2e|%2f|%5c/i.test(value)
  ) {
    throw new Error(`Path traversal segment rejected: ${name}`);
  }
  return encodeURIComponent(decoded);
}

/** Validate a header value, refusing CRLF, control characters and oversize input. */
export function ascSanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (ASC_CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > ASC_MAX_HEADER) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Validate a custom header name against the RFC 7230 token grammar. */
export function ascAssertHeaderName(name: string): string {
  if (!ASC_HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate one query parameter name, refusing prototype-polluting keys. */
export function ascAssertQueryKey(key: string): string {
  if (ASC_UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter name rejected: ${key}`);
  }
  if (!/^[A-Za-z0-9_$.-]+$/.test(key)) {
    throw new Error("Invalid query parameter name");
  }
  return key;
}

/** Replace every occurrence of a secret with {@link ASC_REDACTED}. */
export function ascRedactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join(ASC_REDACTED);
    }
  }
  return out;
}

/** Recursively redact secrets from string values of an untrusted payload. */
export function ascRedactDeep(
  value: unknown,
  secrets: readonly (string | undefined)[],
  depth = 0
): unknown {
  if (depth > 32) {
    return ASC_REDACTED;
  }
  if (typeof value === "string") {
    return ascRedactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => ascRedactDeep(entry, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = ascRedactDeep(entry, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/** Maximum nesting depth of a JSON document, counted without parsing it. */
export function ascMaxNestingDepth(text: string): number {
  let depth = 0;
  let deepest = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      depth += 1;
      if (depth > deepest) {
        deepest = depth;
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  return deepest;
}

/** Refuse an oversized or deeply nested document before it is parsed. */
export function ascAssertJsonBudget(text: string, limits: AscJsonLimits = ASC_DEFAULT_JSON_LIMITS): void {
  if (text.length > limits.maxBytes) {
    throw new Error(`Response body exceeds ${limits.maxBytes} code units`);
  }
  if (ascMaxNestingDepth(text) > limits.maxDepth) {
    throw new Error(`Response nesting exceeds ${limits.maxDepth} levels`);
  }
}

/**
 * Rebuild a parsed JSON value without prototype-polluting keys and without
 * exceeding the depth budget. The result never inherits attacker keys.
 */
export function ascSanitizeJsonValue(value: unknown, maxDepth = 32, depth = 0): unknown {
  if (depth > maxDepth) {
    throw new Error(`Response nesting exceeds ${maxDepth} levels`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => ascSanitizeJsonValue(entry, maxDepth, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (ASC_UNSAFE_KEYS.has(key)) {
        continue;
      }
      Object.defineProperty(out, key, {
        value: ascSanitizeJsonValue(entry, maxDepth, depth + 1),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  }
  return value;
}

/**
 * Single-flight gate: concurrent callers share one in-flight task so a burst
 * of 401 responses cannot race the identity provider or leak a stale token.
 */
export class AscSingleFlight<T> {
  private inFlight: Promise<T> | null = null;
  private readonly task: () => Promise<T>;

  constructor(task: () => Promise<T>) {
    this.task = task;
  }

  /** Join the in-flight task or start exactly one new one. */
  run(): Promise<T> {
    const pending = this.inFlight;
    if (pending !== null) {
      return pending;
    }
    const started = this.task();
    this.inFlight = started;
    const clear = (): void => {
      if (this.inFlight === started) {
        this.inFlight = null;
      }
    };
    started.then(clear, clear);
    return started;
  }

  /** True while a refresh is running. */
  get busy(): boolean {
    return this.inFlight !== null;
  }
}

/** `Alerts_List` -> `alertsList` (the generated method name). */
export function ascOperationName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + rest.join("");
}

/** Path parameter names of a template, in order. */
export function ascPathParameters(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Split `"<METHOD> <path>"` rows into endpoint descriptors. */
export function ascEndpointSpecs(
  rows: readonly (readonly [string, string, ...string[]])[]
): readonly AscEndpointSpec[] {
  return rows.map(([spec, operationId]) => {
    const cut = spec.indexOf(" ");
    return { method: spec.slice(0, cut), path: spec.slice(cut + 1), operationId };
  });
}

/** Fill an OpenAPI path template, refusing every traversal shape. */
export function ascFillPath(template: string, values: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) =>
    ascEncodePathSegment(key, values[key] ?? "")
  );
}
