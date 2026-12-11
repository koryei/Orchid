/**
 * Zero-dependency TypeScript SDK for the Amazon FinSpace API (2021-03-12).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is one short row of `ENDPOINT_ROWS`
 * dispatched through a single shared transport that resolves the OpenAPI path
 * template, query parameters and optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-finspace-2021-03-12-openapi.json`.
 *
 * The 34 typed operation methods are not written out at runtime: their
 * signatures live in `FinSpaceOperations` (erased at build time) and the
 * implementations are generated once from the endpoint table.
 */
import {
  appendQuery,
  assertSafeHeader,
  fillPath,
  isUnsafeKey,
  resolveSameOrigin,
  safeAssign,
  splitTemplate,
  type QueryParams,
} from "./url";
import {
  parseJsonBounded,
  redactSecrets,
  safeJsonStringify,
  type JsonLimits,
} from "./security";
import type {
  CredentialRefresher,
  EndpointSpec,
  FinSpaceClientConfig,
  RequestOptions,
} from "./types";
import type { FinSpaceOperations } from "./operations";

export * from "./types";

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

/** Free-form operation input: path parameters, query parameters or JSON body fields. */
type OperationInput = object;

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Every operation as one compact row: `METHOD path operationId`. The path may
 * carry a `#key&key` fragment naming query parameters that the OpenAPI document
 * declares alongside the path template.
 */
const ENDPOINT_ROWS = [
  "POST /environment CreateEnvironment",
  "GET /environment ListEnvironments",
  "POST /kx/environments/{environmentId}/databases/{databaseName}/changesets CreateKxChangeset",
  "GET /kx/environments/{environmentId}/databases/{databaseName}/changesets ListKxChangesets",
  "POST /kx/environments/{environmentId}/clusters CreateKxCluster",
  "GET /kx/environments/{environmentId}/clusters ListKxClusters",
  "POST /kx/environments/{environmentId}/databases CreateKxDatabase",
  "GET /kx/environments/{environmentId}/databases ListKxDatabases",
  "POST /kx/environments CreateKxEnvironment",
  "GET /kx/environments ListKxEnvironments",
  "POST /kx/environments/{environmentId}/users CreateKxUser",
  "GET /kx/environments/{environmentId}/users ListKxUsers",
  "DELETE /environment/{environmentId} DeleteEnvironment",
  "GET /environment/{environmentId} GetEnvironment",
  "PUT /environment/{environmentId} UpdateEnvironment",
  "DELETE /kx/environments/{environmentId}/clusters/{clusterName} DeleteKxCluster",
  "GET /kx/environments/{environmentId}/clusters/{clusterName} GetKxCluster",
  "DELETE /kx/environments/{environmentId}/databases/{databaseName}#clientToken DeleteKxDatabase",
  "DELETE /kx/environments/{environmentId} DeleteKxEnvironment",
  "GET /kx/environments/{environmentId} GetKxEnvironment",
  "PUT /kx/environments/{environmentId} UpdateKxEnvironment",
  "DELETE /kx/environments/{environmentId}/users/{userName} DeleteKxUser",
  "GET /kx/environments/{environmentId}/users/{userName} GetKxUser",
  "PUT /kx/environments/{environmentId}/users/{userName} UpdateKxUser",
  "GET /kx/environments/{environmentId}/databases/{databaseName}/changesets/{changesetId} GetKxChangeset",
  "GET /kx/environments/{environmentId}/connectionString#userArn&clusterName GetKxConnectionString",
  "GET /kx/environments/{environmentId}/databases/{databaseName} GetKxDatabase",
  "PUT /kx/environments/{environmentId}/databases/{databaseName} UpdateKxDatabase",
  "GET /kx/environments/{environmentId}/clusters/{clusterName}/nodes ListKxClusterNodes",
  "GET /tags/{resourceArn} ListTagsForResource",
  "POST /tags/{resourceArn} TagResource",
  "DELETE /tags/{resourceArn}#tagKeys UntagResource",
  "PUT /kx/environments/{environmentId}/clusters/{clusterName}/configuration/databases UpdateKxClusterDatabases",
  "PUT /kx/environments/{environmentId}/network UpdateKxEnvironmentNetwork",
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map((row) => {
  const [method, path, operationId] = row.split(" ") as [string, string, string];
  return { method, path, operationId };
});

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Operation table keyed by operation id, so dispatch never scans the list. */
const BY_OPERATION: Record<string, EndpointSpec> = {};
for (const endpoint of SDK_ENDPOINTS) {
  BY_OPERATION[endpoint.operationId] = endpoint;
}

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
 * Client for the Amazon FinSpace API.
 *
 * Transport concerns (origin locking, header validation, bounded parsing,
 * timeouts, abort signals, retry with backoff and single-flight credential
 * refresh) live in one place, and every operation method is a typed one-liner
 * over {@link FinSpaceClient.call}, dispatched from `SDK_ENDPOINTS`.
 */
export class FinSpaceClient {
  /**
   * Installs one typed method per endpoint row on the prototype. The methods
   * are declared by `FinSpaceOperations`; only their bodies are generated,
   * which keeps the runtime surface a single small loop.
   */
  static {
    const proto = FinSpaceClient.prototype as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      const name = endpoint.operationId.replace(/^./, (char) => char.toLowerCase());
      proto[name] = function dispatch(
        this: FinSpaceClient,
        input?: OperationInput,
        options?: RequestOptions
      ): Promise<unknown> {
        return this.call(endpoint.operationId, input ?? {}, options);
      };
    }
  }

  private readonly baseUrl: string;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly refreshCredentials: CredentialRefresher | undefined;
  private readonly jsonLimits: JsonLimits;
  private headers: Record<string, string>;
  private refreshInFlight: Promise<void> | null = null;

  constructor(config: FinSpaceClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://finspace.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.headers = cleanHeaders({ Accept: "application/json", ...config.headers });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.refreshCredentials = config.refreshCredentials;
    this.jsonLimits = { ...DEFAULT_JSON_LIMITS, ...config.jsonLimits };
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
   * Dispatches one operation described by `SDK_ENDPOINTS`: path parameters are
   * substituted, and the remaining fields travel either as the query string
   * (GET/DELETE) or as the JSON body (POST/PUT).
   */
  private call<T>(operationId: string, input: OperationInput = {}, options?: RequestOptions): Promise<T> {
    const endpoint = BY_OPERATION[operationId];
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
    options: CallOptions = {}
  ): Promise<T> {
    const query: QueryParams = { ...options.query };
    for (const key of fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : safeJsonStringify(options.body, JSON_DEPTH);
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
        const response = await this.fetchImpl(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseJsonBounded(await response.text(), this.jsonLimits);
        if (response.ok) {
          return parsed as T;
        }
        if (AUTH.includes(response.status) && !refreshed && this.refreshCredentials !== undefined) {
          refreshed = true;
          await this.refreshOnce();
          attempt -= 1;
          continue;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new FinSpaceApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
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

/**
 * The client exposes the full typed operation surface: the interface merges
 * with the class declaration so callers get one method per endpoint while the
 * implementations stay generated.
 */
export interface FinSpaceClient extends FinSpaceOperations {}

/** Creates a client with the given configuration. */
export function createClient(config: FinSpaceClientConfig = {}): FinSpaceClient {
  return new FinSpaceClient(config);
}
