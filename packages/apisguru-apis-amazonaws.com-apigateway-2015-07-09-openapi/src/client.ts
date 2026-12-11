/**
 * Zero-dependency TypeScript SDK for Amazon API Gateway (2015-07-09).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-apigateway-2015-07-09-openapi.json`
 * is listed in {@link SDK_ENDPOINTS} and dispatchable through
 * {@link ApiGatewayClient.call}.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryValue } from "./url";
import { ENDPOINT_ROWS_PART_1 } from "./endpoints/part-1";
import { ENDPOINT_ROWS_PART_2 } from "./endpoints/part-2";

/** Loose JSON object shape used for free-form payloads and responses. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request overrides accepted by {@link ApiGatewayClient.call}. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Arguments of one {@link ApiGatewayClient.call} invocation. */
export interface CallArgs {
  /** Path parameters, substituted into `{name}` placeholders. */
  p?: Record<string, string | number | boolean | undefined>;
  /** Query string parameters. */
  q?: Record<string, QueryValue>;
  /** JSON request body. */
  b?: unknown;
  /** Per-request overrides. */
  o?: RequestOptions;
}

/** Configuration for {@link ApiGatewayClient}. */
export interface ApiGatewayClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ApiGatewayError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiGatewayError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a request is aborted (by caller, timeout or backoff). */
export class ApiGatewayAbortError extends Error {
  constructor(message = "Request aborted") {
    super(message);
    this.name = "ApiGatewayAbortError";
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://apigateway.${DEFAULT_REGION}.amazonaws.com`;

/**
 * Every (method, path) pair exposed by this SDK, in OpenAPI order, encoded as
 * compact `"METHOD path operationId"` rows. This table is the single source of
 * truth: nothing else repeats a path, verb or operation id.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  `${ENDPOINT_ROWS_PART_1};${ENDPOINT_ROWS_PART_2}`
)
  .split(";")
  .map((row) => {
    const [method = "", path = "", operationId = ""] = row.split(" ");
    return { method, path, operationId };
  });

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

/** Drops the synthetic `#fragment` marker used to name query-only parameters. */
export function templateOf(path: string): string {
  const hashAt = path.indexOf("#");
  return hashAt < 0 ? path : path.slice(0, hashAt);
}

/** The `{name}` path parameter names of an endpoint path, in order. */
export function pathParamsOf(path: string): string[] {
  const names: string[] = [];
  for (const match of templateOf(path).matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Finds the endpoint row for `operationId`, if any. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

function parseBody(text: string): unknown {
  if (text === "") {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Waits `ms`, rejecting early with {@link ApiGatewayAbortError} if `signal`
 * aborts, so an abort during retry backoff is never ignored.
 */
function delay(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted === true) {
    return Promise.reject(new ApiGatewayAbortError());
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new ApiGatewayAbortError());
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2e3);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for Amazon API Gateway.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in {@link ApiGatewayClient.request}; endpoint dispatch is one
 * generic function driven by {@link SDK_ENDPOINTS}.
 */
export class ApiGatewayClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ApiGatewayClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL.replace(DEFAULT_REGION, region)).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** The configured service origin. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, templateOf(path));
  }

  /** Dispatches an endpoint by `operationId` with its path, query and body. */
  call<T = JsonObject>(operationId: string, args: CallArgs = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint, args);
  }

  /** Dispatches the endpoint at `index` of {@link SDK_ENDPOINTS}. */
  callAt<T = JsonObject>(index: number, args: CallArgs = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS[index];
    if (endpoint === undefined) {
      throw new Error(`Unknown operation index: ${index}`);
    }
    return this.request<T>(endpoint, args);
  }

  private async request<T>(endpoint: EndpointSpec, args: CallArgs): Promise<T> {
    const withParams = fillPath(templateOf(endpoint.path), args.p ?? {});
    const url = resolveSameOrigin(this.baseUrl, appendQuery(withParams, args.q ?? {}));
    const external = args.o?.signal ?? this.signal;
    const payload = args.b === undefined ? undefined : JSON.stringify(args.b);
    const extraHeaders = args.o?.headers ?? {};
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        const response = await this.fetchImpl(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          clearTimeout(timer);
          external?.removeEventListener("abort", onAbort);
          await delay(
            backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")),
            external
          );
          continue;
        }
        throw new ApiGatewayError(
          `HTTP ${response.status} for ${endpoint.operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ApiGatewayError || error instanceof ApiGatewayAbortError) {
          throw error;
        }
        if (external?.aborted === true) {
          throw new ApiGatewayAbortError();
        }
        if (controller.signal.aborted) {
          throw new ApiGatewayAbortError("Request timed out");
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await delay(backoffMs(attempt, this.baseDelayMs, null), external);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ApiGatewayClientConfig = {}): ApiGatewayClient {
  return new ApiGatewayClient(config);
}
