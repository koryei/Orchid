/**
 * Zero-dependency TypeScript SDK for the Discovery Engine API
 * (`apisguru-apis-googleapis.com-discoveryengine-v1alpha-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Every `(method, path, operationId)` triple of the OpenAPI document.
 * The first element is the HTTP method, the second the templated path and the
 * third the canonical `operationId`.
 */
const OPS = [
  ["GET", "/v1alpha/{dataStore}:completeQuery", "discoveryengine.projects.locations.dataStores.completeQuery"],
  ["POST", "/v1alpha/{dataStore}:trainCustomModel", "discoveryengine.projects.locations.collections.dataStores.trainCustomModel"],
  ["POST", "/v1alpha/{location}/lookupWidgetConfig", "discoveryengine.locations.lookupWidgetConfig"],
  ["POST", "/v1alpha/{location}/widgetCompleteQuery", "discoveryengine.locations.widgetCompleteQuery"],
  ["POST", "/v1alpha/{location}/widgetConverseConversation", "discoveryengine.locations.widgetConverseConversation"],
  ["POST", "/v1alpha/{location}/widgetSearch", "discoveryengine.locations.widgetSearch"],
  ["POST", "/v1alpha/{location}:estimateDataSize", "discoveryengine.projects.locations.estimateDataSize"],
  ["DELETE", "/v1alpha/{name}", "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.delete"],
  ["GET", "/v1alpha/{name}", "discoveryengine.projects.operations.get"],
  ["PATCH", "/v1alpha/{name}", "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.patch"],
  ["GET", "/v1alpha/{name}/operations", "discoveryengine.projects.operations.list"],
  ["POST", "/v1alpha/{name}:converse", "discoveryengine.projects.locations.dataStores.conversations.converse"],
  ["POST", "/v1alpha/{name}:pause", "discoveryengine.projects.locations.collections.engines.pause"],
  ["POST", "/v1alpha/{name}:resume", "discoveryengine.projects.locations.collections.engines.resume"],
  ["POST", "/v1alpha/{name}:tune", "discoveryengine.projects.locations.collections.engines.tune"],
  ["GET", "/v1alpha/{parent}/conversations", "discoveryengine.projects.locations.dataStores.conversations.list"],
  ["POST", "/v1alpha/{parent}/conversations", "discoveryengine.projects.locations.dataStores.conversations.create"],
  ["GET", "/v1alpha/{parent}/dataStores", "discoveryengine.projects.locations.dataStores.list"],
  ["POST", "/v1alpha/{parent}/dataStores", "discoveryengine.projects.locations.dataStores.create"],
  ["GET", "/v1alpha/{parent}/documents", "discoveryengine.projects.locations.dataStores.branches.documents.list"],
  ["POST", "/v1alpha/{parent}/documents", "discoveryengine.projects.locations.dataStores.branches.documents.create"],
  ["POST", "/v1alpha/{parent}/documents:import", "discoveryengine.projects.locations.dataStores.branches.documents.import"],
  ["POST", "/v1alpha/{parent}/documents:purge", "discoveryengine.projects.locations.dataStores.branches.documents.purge"],
  ["GET", "/v1alpha/{parent}/engines", "discoveryengine.projects.locations.collections.engines.list"],
  ["POST", "/v1alpha/{parent}/engines", "discoveryengine.projects.locations.collections.engines.create"],
  ["GET", "/v1alpha/{parent}/schemas", "discoveryengine.projects.locations.dataStores.schemas.list"],
  ["POST", "/v1alpha/{parent}/schemas", "discoveryengine.projects.locations.dataStores.schemas.create"],
  ["GET", "/v1alpha/{parent}/servingConfigs", "discoveryengine.projects.locations.dataStores.servingConfigs.list"],
  ["POST", "/v1alpha/{parent}/suggestionDenyListEntries:import", "discoveryengine.projects.locations.dataStores.suggestionDenyListEntries.import"],
  ["POST", "/v1alpha/{parent}/suggestionDenyListEntries:purge", "discoveryengine.projects.locations.dataStores.suggestionDenyListEntries.purge"],
  ["GET", "/v1alpha/{parent}/targetSites", "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.list"],
  ["POST", "/v1alpha/{parent}/targetSites", "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.create"],
  ["POST", "/v1alpha/{parent}/targetSites:batchCreate", "discoveryengine.projects.locations.dataStores.siteSearchEngine.targetSites.batchCreate"],
  ["GET", "/v1alpha/{parent}/userEvents:collect", "discoveryengine.projects.locations.dataStores.userEvents.collect"],
  ["POST", "/v1alpha/{parent}/userEvents:import", "discoveryengine.projects.locations.dataStores.userEvents.import"],
  ["POST", "/v1alpha/{parent}/userEvents:purge", "discoveryengine.projects.locations.dataStores.userEvents.purge"],
  ["POST", "/v1alpha/{parent}/userEvents:write", "discoveryengine.projects.locations.dataStores.userEvents.write"],
  ["POST", "/v1alpha/{parent}:batchVerifyTargetSites", "discoveryengine.projects.locations.collections.dataStores.siteSearchEngine.batchVerifyTargetSites"],
  ["POST", "/v1alpha/{servingConfig}:recommend", "discoveryengine.projects.locations.dataStores.servingConfigs.recommend"],
  ["POST", "/v1alpha/{servingConfig}:search", "discoveryengine.projects.locations.dataStores.servingConfigs.search"],
  ["POST", "/v1alpha/{siteSearchEngine}:disableAdvancedSiteSearch", "discoveryengine.projects.locations.dataStores.siteSearchEngine.disableAdvancedSiteSearch"],
  ["POST", "/v1alpha/{siteSearchEngine}:enableAdvancedSiteSearch", "discoveryengine.projects.locations.dataStores.siteSearchEngine.enableAdvancedSiteSearch"],
  ["GET", "/v1alpha/{siteSearchEngine}:fetchDomainVerificationStatus", "discoveryengine.projects.locations.collections.dataStores.siteSearchEngine.fetchDomainVerificationStatus"],
  ["POST", "/v1alpha/{siteSearchEngine}:recrawlUris", "discoveryengine.projects.locations.dataStores.siteSearchEngine.recrawlUris"],
] as const;

/** The canonical `operationId` of every supported operation. */
export type OperationId = (typeof OPS)[number][2];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const OPERATION_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((spec) => [spec.operationId, spec])
);

/** The names of the `{placeholder}` segments of a templated path. */
export function pathParamsOf(path: string): string[] {
  return [...path.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by {@link OrchidClient.call} and {@link OrchidClient.request}. */
export interface CallOptions extends RequestOptions {
  /** Values for the `{placeholders}` of the templated path. */
  pathParams?: Record<string, string | number>;
  /** Query-string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON request body (serialised with `JSON.stringify`). */
  body?: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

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

const DEFAULT_BASE_URL = "https://discoveryengine.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Discovery Engine API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer token" } });
 * const engines = await client.call("discoveryengine.projects.locations.collections.engines.list", {
 *   pathParams: { parent: "projects/p/locations/global/collections/default_collection" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Substitute `{placeholders}` in a templated path, preserving `/` hierarchy. */
  fillPath(path: string, params: Record<string, string | number> = {}): string {
    return path.replace(/\{([^{}]+)\}/g, (_match: string, name: string) => {
      const value = params[name];
      if (value === undefined || value === null || String(value) === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return String(value)
        .split("/")
        .map((segment) => encodeURIComponent(sanitizeHeaderValue(segment)))
        .join("/");
    });
  }

  /** The endpoint manifest entry for an `operationId`, if supported. */
  resolve(operationId: string): EndpointSpec | undefined {
    return OPERATION_BY_ID.get(operationId);
  }

  /** Invoke an operation by its canonical `operationId`. */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const spec = OPERATION_BY_ID.get(operationId);
    if (!spec) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(spec.method, this.fillPath(spec.path, options.pathParams), options);
  }

  /** Invoke an arbitrary `(method, path)` pair of the API. */
  async request<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
