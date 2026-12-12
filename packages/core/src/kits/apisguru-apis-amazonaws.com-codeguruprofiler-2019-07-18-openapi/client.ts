/**
 * Transport and typed endpoint surface of the Amazon CodeGuru Profiler SDK,
 * shared through @factory/core.
 *
 * A zero-dependency client over the route table: origin locking, header
 * validation, timeouts, abort signals, retry with exponential backoff and a
 * single-flight auth refresh live in one `send` method, and every typed
 * endpoint method is generated from one route-table row.
 */
import {
  appendQuery,
  assertSafeHeader,
  assertSafeHeaders,
  fillPath,
  normalizeBaseUrl,
  resolveSameOrigin,
  type QueryParams,
} from "./url";
import { methodName, pathNames, ROUTE_ROWS, type Row } from "./routes";
import type { CodeGuruProfilerEndpoints, EndpointSpec, RequestOptions } from "./models";

export type { QueryParams, QueryValue } from "./url";

/** Configuration for the client. */
export interface CodeGuruProfilerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
  getAuthHeader?: () => string | undefined | Promise<string | undefined>;
}

/** Error thrown for every non-2xx response. */
export class CodeGuruProfilerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodeGuruProfilerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Service endpoint host for one AWS region. */
export function serviceHost(region: string): string {
  return `https://codeguru-profiler.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = serviceHost(DEFAULT_REGION);

/** Every (method, path) pair exposed by this SDK, in spec order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_ROWS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Arguments of one dispatched request. */
export interface CallInit {
  p?: Record<string, string | number | boolean>;
  q?: QueryParams;
  b?: unknown;
  o?: RequestOptions;
}

/** Maximum number of characters kept from an upstream error body. */
const MAX_ERROR_BODY_CHARS = 4096;
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const REGION_PATTERN = /^[a-z0-9-]{1,64}$/;

/**
 * Redacts anything that looks like a credential from `text`, so tokens can
 * never leak through error messages or parsed error bodies.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/(AWS4-HMAC-SHA256\s+)[^\s"',;]+/gi, "$1[redacted]")
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]")
    .replace(
      /\b(X-Amz-(?:Security-Token|Signature|Credential)|Authorization|Cookie|Set-Cookie|X-Api-Key)(["']?\s*[:=]\s*["']?)[^\s"',;]+/gi,
      "$1$2[redacted]"
    );
}

/** Parses a response body, keeping redacted text for non-JSON payloads. */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return redactSecrets(text.slice(0, MAX_ERROR_BODY_CHARS));
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for Amazon CodeGuru Profiler.
 *
 * Transport concerns (origin locking, header validation, timeouts, abort
 * signals, retry with exponential backoff and single-flight auth refresh) live
 * in {@link CodeGuruProfilerClient.send}, so each endpoint method stays a thin
 * typed wrapper around one route-table row.
 */
export class CodeGuruProfilerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly getAuthHeader:
    | (() => string | undefined | Promise<string | undefined>)
    | undefined;
  private pendingAuth: Promise<string | undefined> | null = null;

  constructor(config: CodeGuruProfilerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    if (!REGION_PATTERN.test(region)) {
      throw new Error("Invalid AWS region");
    }
    this.baseUrl = normalizeBaseUrl(config.baseUrl ?? serviceHost(region));
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
    this.getAuthHeader = config.getAuthHeader;
  }

  /**
   * Builds the absolute request URL for an endpoint path.
   *
   * Path placeholders are filled from `pathParams`, query values are appended,
   * and a spec path fragment (for example `#clientToken`) is dropped because it
   * is never sent on the wire.
   */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: QueryParams = {}
  ): string {
    const withQuery = appendQuery(fillPath(path, pathParams), query);
    const hashAt = withQuery.indexOf("#");
    return resolveSameOrigin(this.baseUrl, hashAt < 0 ? withQuery : withQuery.slice(0, hashAt));
  }

  /**
   * Resolves the auth header at most once per in-flight refresh: concurrent
   * callers share the same promise, so a racing refresh can never observe a
   * stale or half-written token.
   */
  authHeader(): Promise<string | undefined> {
    if (this.getAuthHeader === undefined) {
      return Promise.resolve(undefined);
    }
    if (this.pendingAuth === null) {
      this.pendingAuth = Promise.resolve()
        .then(() => this.getAuthHeader?.())
        .then((value) => (value === undefined || value.length === 0 ? undefined : value))
        .finally(() => {
          this.pendingAuth = null;
        });
    }
    return this.pendingAuth;
  }

  /**
   * Dispatches one route-table row by operation id. `params` carries the path
   * placeholders of the row, `init` the body, query and per-call overrides.
   */
  call<T>(
    operationId: string,
    params: Record<string, string | number | boolean> = {},
    init: CallInit = {}
  ): Promise<T> {
    const row = ROUTE_ROWS.find((candidate) => candidate[2] === operationId);
    return row === undefined
      ? Promise.reject(new Error(`Unknown operation: ${operationId}`))
      : this.send<T>(operationId, row, { ...init, p: params });
  }

  async send<T>(operationId: string, row: Row, init: CallInit): Promise<T> {
    const url = this.buildUrl(row[1], init.p, init.q);
    const payload = init.b === undefined ? undefined : JSON.stringify(init.b);
    const extraHeaders = init.o?.headers ?? {};
    assertSafeHeaders(extraHeaders);
    const external = init.o?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const auth = await this.authHeader();
        if (auth !== undefined) {
          assertSafeHeader("Authorization", auth);
          headers.set("Authorization", auth);
        }
        const response = await this.fetchImpl(url, {
          method: row[0],
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeGuruProfilerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof CodeGuruProfilerApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, this.baseDelayMs, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** The client also exposes every typed endpoint method. */
export interface CodeGuruProfilerClient extends CodeGuruProfilerEndpoints {}

/** Creates a client with the given configuration. */
export function createClient(config: CodeGuruProfilerClientConfig = {}): CodeGuruProfilerClient {
  return new CodeGuruProfilerClient(config);
}

type EndpointMethod = (this: CodeGuruProfilerClient, ...args: unknown[]) => Promise<unknown>;

/**
 * Attaches one typed method per route-table row, so the whole endpoint surface
 * is generated from the table instead of being written out by hand.
 *
 * Every method accepts, in order: the path placeholders of its row, then the
 * client token / tag keys / JSON body / query object enabled by the row's
 * slots, and finally the per-call {@link RequestOptions}.
 */
const prototype = CodeGuruProfilerClient.prototype as unknown as Record<string, EndpointMethod>;

for (const [, path, id, slots = "", header] of ROUTE_ROWS) {
  const names = pathNames(path);
  prototype[methodName(id)] = function (
    this: CodeGuruProfilerClient,
    ...args: unknown[]
  ): Promise<unknown> {
    let index = 0;
    const params: Record<string, string | number | boolean> = {};
    for (const name of names) {
      params[name] = args[index++] as string;
    }
    const init: CallInit = {};
    if (slots.includes("t")) init.q = { clientToken: args[index++] as string };
    if (slots.includes("k")) init.q = { tagKeys: args[index++] as string[] };
    if (slots.includes("b")) init.b = args[index++];
    if (slots.includes("q")) init.q = args[index++] as QueryParams;
    let overrides = args[index] as RequestOptions | undefined;
    if (header === "a") {
      const { accept, ...rest } = (init.q ?? {}) as Record<string, unknown>;
      init.q = rest;
      if (accept !== undefined) {
        overrides = { ...overrides, headers: { Accept: accept as string, ...overrides?.headers } };
      }
    }
    if (header === "c") {
      overrides = {
        ...overrides,
        headers: { "Content-Type": "application/json", ...overrides?.headers },
      };
    }
    init.o = overrides;
    return this.call(id, params, init);
  };
}
