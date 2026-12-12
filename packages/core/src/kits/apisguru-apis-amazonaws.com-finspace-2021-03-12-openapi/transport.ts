/**
 * FinSpace request engine shared through @factory/core.
 *
 * One transport serves every operation of the endpoint table: it resolves the
 * OpenAPI path template, splits one flat input object into path parameters,
 * query parameters and a JSON body, and owns origin locking, header
 * validation, bounded response parsing, timeouts, abort signals, retry with
 * backoff and single-flight credential refresh.
 */
import {
  appendQuery,
  fillPath,
  isUnsafeKey,
  resolveSameOrigin,
  safeAssign,
  splitTemplate,
  assertSafeHeader,
  type QueryParams,
} from "./paths";
import {
  parseJsonBounded,
  redactSecrets,
  safeJsonStringify,
  type JsonLimits,
} from "./security";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Supplies fresh headers when the current credentials are rejected. */
export type CredentialRefresher = () => Promise<Record<string, string>>;

/** Configuration of a FinSpace transport. */
export interface FinSpaceClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  refreshCredentials?: CredentialRefresher;
  jsonLimits?: Partial<JsonLimits>;
}

/** Error thrown for every non-2xx response. */
export class FinSpaceApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "FinSpaceApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://finspace.${DEFAULT_REGION}.amazonaws.com`;

/** Default bounds applied to response bodies. */
export const DEFAULT_JSON_LIMITS: JsonLimits = { maxBytes: 8 * 1024 * 1024, maxDepth: 64 };

const RETRYABLE = [429, 500, 502, 503, 504];
const AUTH = [401, 403];
const JSON_DEPTH = 32;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  if (retryAfter !== null && Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function cleanHeaders(input: Record<string, string>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [name, value] of Object.entries(input)) {
    assertSafeHeader(name, value);
    safeAssign(clean, name, value);
  }
  return clean;
}

/** Reads a possibly absent signal without narrowing it for later checks. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Transport for the Amazon FinSpace API, driven by an endpoint manifest.
 *
 * Every operation method of the SDK is a typed one-liner over {@link call},
 * which keeps the runtime surface a single small loop.
 */
export class FinSpaceTransport {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly refreshCredentials: CredentialRefresher | undefined;
  private readonly jsonLimits: JsonLimits;
  private readonly routes: ReadonlyMap<string, EndpointSpec>;
  private headers: Record<string, string>;
  private refreshInFlight: Promise<void> | null = null;

  constructor(config: FinSpaceClientConfig = {}, routes: readonly EndpointSpec[] = []) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://finspace.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.headers = cleanHeaders({ Accept: "application/json", ...config.headers });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.refreshCredentials = config.refreshCredentials;
    this.jsonLimits = { ...DEFAULT_JSON_LIMITS, ...config.jsonLimits };
    this.routes = new Map(routes.map((route) => [route.operationId, route]));
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /**
   * Refreshes credentials exactly once for any number of concurrent callers:
   * every waiter shares the same in-flight promise, so a burst of 401/403
   * responses can never stampede the identity provider or interleave header
   * mutations.
   */
  private async refreshOnce(): Promise<void> {
    if (this.refreshCredentials === undefined) {
      return;
    }
    this.refreshInFlight ??= (async () => {
      try {
        const fresh = await this.refreshCredentials?.();
        if (fresh !== undefined) {
          this.headers = cleanHeaders({ ...this.headers, ...fresh });
        }
      } finally {
        this.refreshInFlight = null;
      }
    })();
    await this.refreshInFlight;
  }

  /**
   * Dispatches one operation of the manifest: path parameters are substituted
   * and the remaining fields travel either as the query string (GET/DELETE) or
   * as the JSON body (POST/PUT).
   */
  call<T>(
    operationId: string,
    input: object = {},
    options?: RequestOptions
  ): Promise<T> {
    const endpoint = this.routes.get(operationId);
    if (endpoint === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    const parts = splitTemplate(endpoint.path);
    const pathParams: Record<string, string | number | boolean> = {};
    const rest: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
      if (isUnsafeKey(key)) {
        continue;
      }
      if (parts.path.includes(`{${key}}`)) {
        safeAssign(pathParams, key, value);
      } else {
        safeAssign(rest, key, value);
      }
    }
    const hasBody = endpoint.method[0] === "P";
    return this.request<T>(endpoint.method, operationId, parts.path, parts.fragmentKeys, {
      pathParams,
      query: hasBody ? undefined : (rest as QueryParams),
      body: hasBody ? rest : undefined,
      ...options,
    });
  }

  private async request<T>(
    method: string,
    operationId: string,
    path: string,
    fragmentKeys: string[],
    options: {
      pathParams?: Record<string, string | number | boolean | undefined>;
      query?: QueryParams;
      body?: unknown;
      headers?: Record<string, string>;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const query: QueryParams = { ...options.query };
    for (const key of fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(path, options.pathParams ?? {}), query);
    const payload =
      options.body === undefined ? undefined : safeJsonStringify(options.body, JSON_DEPTH);
    const extra = cleanHeaders(options.headers ?? {});
    const external = options.signal ?? this.signal;
    if (isAborted(external)) {
      throw new Error(redactSecrets(`Request aborted before sending ${operationId}`));
    }
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.headers);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extra)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseJsonBounded(await response.text(), this.jsonLimits);
        if (response.ok) {
          return parsed as T;
        }
        if (
          AUTH.includes(response.status) &&
          !refreshed &&
          this.refreshCredentials !== undefined
        ) {
          refreshed = true;
          await this.refreshOnce();
          attempt -= 1;
          continue;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new FinSpaceApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof FinSpaceApiError) {
          throw error;
        }
        const aborted = controller.signal.aborted;
        const reason =
          timedOut && !isAborted(external)
            ? `timed out after ${this.timeoutMs}ms`
            : aborted
              ? "aborted"
              : error instanceof Error
                ? error.message
                : String(error);
        if (attempt < this.maxRetries && !(aborted && isAborted(external))) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw new Error(redactSecrets(`Request failed for ${operationId}: ${reason}`));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(`Request failed for ${operationId}`);
  }
}
