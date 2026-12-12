/**
 * AWS Cost Explorer (AWS JSON 1.1) transport, shared through @factory/core.
 *
 * Cost Explorer speaks the AWS JSON protocol: every operation is a POST to
 * `/#X-Amz-Target=<Prefix>.<OperationId>` with a JSON body. This module owns
 * the request pipeline (origin locking, header validation, payload hardening,
 * timeouts, abort signals, retry with bounded backoff and typed errors) so the
 * package keeps only its endpoint table and its MCP wiring.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of an SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration of a Cost Explorer client. */
export interface ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Raised when input could escape the request sandbox or exhaust resources. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Error thrown for every non-2xx response and every failed transport attempt. */
export class CostExplorerApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;
  readonly retryable: boolean;
  readonly retryAfterMs: number | undefined;
  readonly timedOut: boolean;

  constructor(
    message: string,
    status: number,
    body: unknown,
    code?: string,
    details: { retryable?: boolean; retryAfterMs?: number; timedOut?: boolean } = {}
  ) {
    super(redactSecretText(message));
    this.name = "CostExplorerApiError";
    this.status = status;
    this.body = body;
    this.code = code;
    this.retryable = details.retryable ?? RETRYABLE_STATUS.has(status);
    this.retryAfterMs = details.retryAfterMs;
    this.timedOut = details.timedOut ?? false;
  }

  /** True when the request never reached the service (network error or timeout). */
  get transportFailure(): boolean {
    return this.status === 0;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ce.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "AWSInsightsIndexService";

const BASE_URL = /^https?:\/\/[^\s/\\?#]+(:\d{1,5})?(\/[^\s\\]*)?$/;
const REGION = /^[a-z0-9-]+$/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const BLOCKED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_HEADER_VALUE_LENGTH = 8192;
const MAX_QUERY_PART_LENGTH = 8192;
const MAX_BACKOFF_MS = 2000;
const MAX_COPY_DEPTH = 32;
const MAX_DECODE_ROUNDS = 3;

/** Validates a caller-supplied base URL so requests cannot be pointed elsewhere. */
export function assertSafeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  if (!BASE_URL.test(trimmed) || trimmed.includes("..")) {
    throw new UnsafeInputError("Refusing to use an invalid base URL");
  }
  const parsed = new URL(trimmed);
  if (parsed.username !== "" || parsed.password !== "") {
    throw new UnsafeInputError("Refusing to use a base URL with embedded credentials");
  }
  return trimmed;
}

/** Validates a region name before it is interpolated into a host name. */
export function assertSafeRegion(region: string): string {
  if (!REGION.test(region)) {
    throw new UnsafeInputError("Refusing to use an invalid region");
  }
  return region;
}

/** True for keys that could pollute an object prototype when copied. */
export function isBlockedKey(key: string): boolean {
  return BLOCKED_KEYS.has(key);
}

/** True when `text` contains CR, LF, NUL or another control character. */
export function hasControlChars(text: string): boolean {
  return CONTROL_CHARS.test(text);
}

/**
 * Validates a header map before it reaches `fetch`.
 *
 * @throws UnsafeInputError when a name is not an RFC 7230 token or a value
 * contains CR/LF (header injection) or is oversized.
 */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name)) {
      throw new UnsafeInputError("Refusing to send a header with an invalid name");
    }
    if (typeof value !== "string" || CONTROL_CHARS.test(value)) {
      throw new UnsafeInputError(`Refusing to send header "${name}" with control characters`);
    }
    if (value.length > MAX_HEADER_VALUE_LENGTH) {
      throw new UnsafeInputError(`Refusing to send header "${name}" because it is too long`);
    }
    out[name] = value;
  }
  return out;
}

/**
 * Returns a deep copy of `value` with prototype-polluting keys removed.
 * Recursion is bounded to {@link MAX_COPY_DEPTH} levels.
 */
export function stripUnsafeKeys(value: unknown, depth = 0): unknown {
  if (depth > MAX_COPY_DEPTH) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(record)) {
      if (isBlockedKey(key)) {
        continue;
      }
      out[key] = stripUnsafeKeys(record[key], depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * `undefined` and empty values are dropped, prototype-polluting keys are
 * ignored, and values with control characters are rejected.
 *
 * @throws UnsafeInputError when a key or value is hostile.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (isBlockedKey(key)) {
      continue;
    }
    const text = String(value);
    if (hasControlChars(key) || hasControlChars(text)) {
      throw new UnsafeInputError(`Refusing to append query parameter "${key}" with control characters`);
    }
    if (key.length > MAX_QUERY_PART_LENGTH || text.length > MAX_QUERY_PART_LENGTH) {
      throw new UnsafeInputError(`Refusing to append oversized query parameter "${key}"`);
    }
    entries.push([key, text]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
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
 * Rejects paths containing traversal segments (`..`), encoded slashes or
 * backslashes, or control characters.
 *
 * @throws UnsafeInputError when the path is hostile.
 */
export function assertSafePath(path: string): void {
  if (hasControlChars(path)) {
    throw new UnsafeInputError("Refusing to build a URL from a path with control characters");
  }
  if (path.includes("\\") || decodeFully(path).includes("\\")) {
    throw new UnsafeInputError(
      "Refusing to send a request to a foreign origin: path contains backslashes"
    );
  }
  const decoded = decodeFully(path);
  if (decoded.split(/[?#]/)[0]?.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new UnsafeInputError("Refusing to build a URL from a path with traversal segments");
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * traversal or backslash-smuggled paths that would escape the base origin.
 *
 * @throws UnsafeInputError when the path is hostile.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//")) {
    throw new UnsafeInputError("Refusing to send a request to a foreign origin");
  }
  assertSafePath(relative);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new UnsafeInputError("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryAfterMs(header: string | null): number | undefined {
  if (header === null) {
    return undefined;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return undefined;
  }
  return Math.min(Math.max(at - Date.now(), 0), MAX_BACKOFF_MS);
}

function backoffMs(attempt: number, baseDelayMs: number, hinted: number | undefined): number {
  if (hinted !== undefined) {
    return hinted;
  }
  return Math.min(baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
}

/**
 * Client for AWS Cost Explorer Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, header and
 * payload hardening) live in one place so each endpoint method stays a thin,
 * typed wrapper.
 */
export class CostExplorerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ClientConfig = {}) {
    const region = assertSafeRegion(config.region ?? DEFAULT_REGION);
    this.baseUrl = assertSafeBaseUrl(config.baseUrl ?? `https://ce.${region}.amazonaws.com`);
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...sanitizeHeaders(config.headers ?? {}),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: string): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  /**
   * Executes one operation. The JSON body travels in the request body while
   * pagination parameters are appended to the query before the fragment.
   */
  async invoke<T>(
    operationId: string,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload =
      body === undefined ? undefined : JSON.stringify(stripUnsafeKeys(body) as JsonObject);
    const extraHeaders = sanitizeHeaders(options?.headers ?? {});
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        const hinted = retryAfterMs(response.headers.get("Retry-After"));
        const retryable = RETRYABLE_STATUS.has(response.status);
        const error = new CostExplorerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed),
          { retryable, retryAfterMs: hinted }
        );
        if (retryable && attempt < this.maxRetries && external?.aborted !== true) {
          await sleep(backoffMs(attempt, this.retryBaseDelayMs, hinted));
          continue;
        }
        throw error;
      } catch (error) {
        if (error instanceof CostExplorerApiError) {
          throw error;
        }
        if (error instanceof UnsafeInputError || external?.aborted === true) {
          throw error;
        }
        const transportError = new CostExplorerApiError(
          timedOut
            ? `Request for ${operationId} timed out after ${this.timeoutMs}ms`
            : `Transport failure for ${operationId}: ${error instanceof Error ? error.message : String(error)}`,
          0,
          undefined,
          undefined,
          { retryable: true, timedOut }
        );
        if (attempt < this.maxRetries) {
          const hinted = timedOut ? undefined : retryAfterMs(null);
          await sleep(backoffMs(attempt, this.retryBaseDelayMs, hinted));
          continue;
        }
        throw transportError;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new CostExplorerApiError(`Request for ${operationId} exhausted its retries`, 0, undefined);
  }
}

/** Creates a client with the given configuration. */
export function createCostExplorerClient(config: ClientConfig = {}): CostExplorerClient {
  return new CostExplorerClient(config);
}

/** Handle returned by {@link singleFlight}. */
export interface SingleFlight<T> {
  /** Returns the cached value, joining an in-flight call when one exists. */
  run(): Promise<T>;
  /** Drops the cached value so the next call starts a new invocation. */
  invalidate(): void;
}

/**
 * Collapses concurrent calls into one in-flight invocation and caches its
 * result until {@link SingleFlight.invalidate} is called. Used to serialize
 * OAuth token refreshes so a burst of requests performs exactly one refresh.
 */
export function singleFlight<T>(task: () => Promise<T>): SingleFlight<T> {
  let inflight: Promise<T> | null = null;
  let settled: { value: T } | null = null;
  return {
    run(): Promise<T> {
      if (settled !== null) {
        return Promise.resolve(settled.value);
      }
      if (inflight !== null) {
        return inflight;
      }
      const started: Promise<T> = task().then(
        (value) => {
          inflight = null;
          settled = { value };
          return value;
        },
        (error: unknown) => {
          inflight = null;
          throw error;
        }
      );
      inflight = started;
      return started;
    },
    invalidate(): void {
      settled = null;
      inflight = null;
    },
  };
}

const REDACTIONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(?:AKIA|ASIA)[0-9A-Z]{16}/g, "[REDACTED]"],
  [/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [REDACTED]"],
  [/([Xx]-[Aa]mz-[Ss]ecurity-[Tt]oken["']?\s*[:=]\s*["']?)[^"'\s,&}]+/g, "$1[REDACTED]"],
  [/(aws_session_token=)[^&\s]+/gi, "$1[REDACTED]"],
  [/((?:access|session|secret|id)[_-]?token["']?\s*[:=]\s*["']?)[^"'\s,&}]+/gi, "$1[REDACTED]"],
];

/** Replaces credential-shaped substrings with `[REDACTED]`. */
export function redactSecretText(text: string): string {
  let out = text;
  for (const [pattern, replacement] of REDACTIONS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
