/**
 * Transport for the AWS Security Hub API (2018-10-26).
 *
 * One client class owns URL building, path expansion, query encoding, header
 * and payload validation, timeouts, abort forwarding, retry with backoff and
 * response parsing. Every operation method is installed from the operation
 * table in `./operations`, so no endpoint is hand-written.
 */
import { SecurityHubApiError, toSafeError } from "./errors";
import {
  assertSafeHeaders,
  assertSafeKey,
  assertSafePayload,
  expandPathTemplate,
  resolveSameOriginPath,
  sanitizeJson,
} from "./guards";
import {
  OPERATIONS,
  methodName,
  operationKinds,
  pathParamNames,
  type OperationId,
} from "./operations";

/** Default regional endpoint (us-east-1) for the Security Hub API. */
export const DEFAULT_BASE_URL = "https://securityhub.us-east-1.amazonaws.com";

/** Version of the API this SDK targets. */
export const API_VERSION = "2018-10-26";

/** Characters kept literal when expanding path parameters (ARN separators). */
const PATH_SAFE = ":/";

/** Statuses that are safe to retry: throttling and transient upstream outages. */
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Upper bound applied to any single backoff sleep, in milliseconds. */
const MAX_BACKOFF_MS = 2_000;

/** Base delay used for exponential backoff when no `Retry-After` is present. */
const BASE_BACKOFF_MS = 50;

/**
 * Appends query parameters to a path, preserving any `#fragment`.
 *
 * `undefined` values are dropped, array values are repeated, and keys that
 * could pollute a prototype are rejected.
 */
export function appendQuery(path: string, query: QueryParams): string {
  const hashIndex = path.indexOf("#");
  const base = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    assertSafeKey(key);
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else {
      params.append(key, String(value));
    }
  }
  const qs = params.toString();
  if (qs.length === 0) return path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${qs}${hash}`;
}

/**
 * Substitutes `{Name}` placeholders in a path template.
 *
 * Values are validated for path-traversal (raw, encoded and double-encoded),
 * header-injection and control characters, then percent-encoded, except for
 * characters listed in `safe`.
 */
export function expandPath(template: string, values: Record<string, string>, safe = ""): string {
  return expandPathTemplate(template, values, safe);
}

/** Resolves a relative path against the base URL without escaping its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  return resolveSameOriginPath(baseUrl, path);
}

/** Raised when a 2xx response carries a body that is not valid JSON. */
export class ProtocolError extends Error {
  readonly body: unknown;

  constructor(message: string, body: unknown) {
    super(message);
    this.name = "ProtocolError";
    this.body = body;
  }
}

/**
 * Parses a response body.
 *
 * Empty bodies (204, HEAD, or a bodiless 200) resolve to `undefined`. A body
 * that claims to be JSON but cannot be parsed raises a {@link ProtocolError}
 * instead of being handed back as a string, so truncated or corrupted
 * responses never look like a successful payload.
 */
function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) return undefined;
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ProtocolError("malformed JSON response body", text.slice(0, 512));
  }
}

/** True when `signal` exists and has already been aborted. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Returns the error to reject with once `signal` aborts. */
function abortError(signal: AbortSignal | undefined): Error {
  const reason: unknown = signal?.reason;
  if (reason instanceof Error) return reason;
  const error = new Error("operation aborted");
  error.name = "AbortError";
  return error;
}

/** Sleeps for `ms`, rejecting early if `signal` aborts. */
function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (isAborted(signal)) return Promise.reject(abortError(signal));
  if (ms <= 0) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const owner = signal;
    function onAbort(): void {
      clearTimeout(timer);
      reject(abortError(owner));
    }
    const timer = setTimeout(() => {
      owner?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    owner?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Computes the backoff delay for one attempt.
 *
 * `Retry-After` is honoured in both delta-seconds and HTTP-date form, and every
 * delay is capped at {@link MAX_BACKOFF_MS}. Without a usable header the delay
 * grows exponentially: base, 2x base, 4x base, ...
 */
function backoffMs(attempt: number, retryAfter: string | null): number {
  if (retryAfter !== null) {
    const trimmed = retryAfter.trim();
    const seconds = Number(trimmed);
    if (trimmed.length > 0 && Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_BACKOFF_MS);
    }
    const date = Date.parse(trimmed);
    if (Number.isFinite(date)) {
      return Math.min(Math.max(date - Date.now(), 0), MAX_BACKOFF_MS);
    }
  }
  return Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
}

/** Free-form JSON object used for request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Query string map accepted by {@link SecurityHubClient.call}. */
export type QueryParams = Record<string, QueryValue>;

/** Low-level options accepted by {@link SecurityHubClient.call}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string>;
  query?: QueryParams;
  body?: unknown;
}

/** Configuration for {@link SecurityHubClient}. */
export interface SecurityHubClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Positional argument tuple generated for one operation's SDK method. */
type ArgsFor<K extends string> = K extends `P${infer Rest}`
  ? [pathValue: string, ...ArgsFor<Rest>]
  : K extends `B${infer Rest}`
    ? [body?: JsonObject, ...ArgsFor<Rest>]
    : K extends `Q${infer Rest}`
      ? [query?: QueryParams, ...ArgsFor<Rest>]
      : K extends `T${infer Rest}`
        ? [tagKeys: string[], ...ArgsFor<Rest>]
        : [options?: RequestOptions];

/** The argument kinds declared by an operation row (empty when none). */
type KindsOf<K extends OperationId> = (typeof OPERATIONS)[K] extends readonly [
  string,
  string,
  infer Kinds,
]
  ? Kinds extends string
    ? Kinds
    : ""
  : "";

/** One typed SDK method per operation, derived from the operation table. */
export type SecurityHubOperations = {
  [K in OperationId as Uncapitalize<K>]: (...args: ArgsFor<KindsOf<K>>) => Promise<JsonObject>;
};

/** Builds the call options of one table-driven method invocation. */
function optionsFromArgs(operationId: OperationId, args: unknown[]): CallOptions {
  const template = OPERATIONS[operationId][1];
  const names = pathParamNames(template);
  const call: CallOptions = {};
  let index = 0;
  for (const kind of operationKinds(operationId)) {
    if (kind === "P") {
      const name = names.shift();
      if (name !== undefined && args[index] !== undefined) {
        call.pathParams = { ...call.pathParams, [name]: String(args[index]) };
      }
      index += 1;
    } else if (kind === "B") {
      call.body = args[index];
      index += 1;
    } else if (kind === "Q") {
      call.query = args[index] as QueryParams | undefined;
      index += 1;
    } else if (kind === "T") {
      call.query = { tagKeys: (args[index] as readonly string[] | undefined) ?? [] };
      index += 1;
    }
  }
  const options = args[index] as RequestOptions | undefined;
  if (options !== undefined) {
    call.headers = options.headers;
    call.signal = options.signal;
  }
  return call;
}

/**
 * Client for the AWS Security Hub API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so that each endpoint method stays a thin wrapper around
 * {@link SecurityHubClient.call}.
 */
export class SecurityHubClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SecurityHubClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    assertSafeHeaders(config.headers);
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = Math.max(0, config.maxRetries ?? 2);
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Invokes an operation by ID, resolving method and path from the table. */
  call<T = JsonObject>(operationId: string, options: CallOptions = {}): Promise<T> {
    const row = (OPERATIONS as Record<string, readonly [string, string, string?] | undefined>)[
      operationId
    ];
    if (row === undefined) {
      throw new Error(`unknown operation: ${operationId}`);
    }
    let path = expandPath(row[1], options.pathParams ?? {}, PATH_SAFE);
    if (options.query !== undefined) {
      path = appendQuery(path, options.query);
    }
    return this.request<T>(operationId, row[0], path, options);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const external = options.signal ?? this.signal;
    if (options.body !== undefined) {
      assertSafePayload(options.body);
    }
    assertSafeHeaders(options.headers);
    const safeBody = options.body === undefined ? undefined : sanitizeJson(options.body);
    const payload = safeBody === undefined ? undefined : JSON.stringify(safeBody);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw toSafeError(abortError(external));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        if (response.ok) {
          return parseBody(text, contentType) as T;
        }
        let parsed: unknown;
        try {
          parsed = parseBody(text, contentType);
        } catch {
          parsed = text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")), external);
          continue;
        }
        throw new SecurityHubApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SecurityHubApiError || error instanceof ProtocolError) throw error;
        if (isAborted(external)) throw toSafeError(abortError(external));
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null), external);
          continue;
        }
        throw toSafeError(error);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw toSafeError(lastError);
  }
}

/** The client exposes one typed method per operation of the table. */
export interface SecurityHubClient extends SecurityHubOperations {}

/** Prototype slot used to install the generated methods. */
type Forwarder = (this: SecurityHubClient, ...args: unknown[]) => Promise<JsonObject>;

const forwarders = SecurityHubClient.prototype as unknown as Record<string, Forwarder>;

for (const operationId of Object.keys(OPERATIONS) as OperationId[]) {
  forwarders[methodName(operationId)] = function (this: SecurityHubClient, ...args: unknown[]) {
    return this.call(operationId, optionsFromArgs(operationId, args));
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: SecurityHubClientConfig = {}): SecurityHubClient {
  return new SecurityHubClient(config);
}
