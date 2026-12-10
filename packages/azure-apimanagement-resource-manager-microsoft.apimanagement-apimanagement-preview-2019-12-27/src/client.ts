/**
 * Zero-dependency TypeScript SDK for the Azure API Management quota API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-27`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const QUOTAS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTAS_PATH}/periods/{quotaPeriodKey}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: QUOTAS_PATH, operationId: "QuotaByCounterKeys_ListByService" },
  { method: "PATCH", path: QUOTAS_PATH, operationId: "QuotaByCounterKeys_Update" },
  { method: "GET", path: QUOTA_PERIOD_PATH, operationId: "QuotaByPeriodKeys_Get" },
  { method: "PATCH", path: QUOTA_PERIOD_PATH, operationId: "QuotaByPeriodKeys_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Values substituted into `{placeholder}` segments of an endpoint path. */
export type PathParams = Readonly<Record<string, PathValue>>;

/** Quota counter value contract used by the PATCH operations. */
export interface QuotaCounterValueContractProperties {
  readonly callsCount?: number;
  readonly kbTransferred?: number;
}

/** A single quota counter period. */
export interface QuotaCounterPeriod {
  readonly quotaPeriodKey?: string;
  readonly callsCount?: number;
  readonly kbTransferred?: number;
}

/** Quota counter contract returned by `GET .../quotas/{quotaCounterKey}`. */
export interface QuotaCounterContract {
  readonly counterKey?: string;
  readonly periodKey?: string;
  readonly periodStartTime?: string;
  readonly periodEndTime?: string;
  readonly value?: QuotaCounterValueContractProperties;
}

/** Collection envelope returned by the quota counter list operation. */
export interface QuotaCounterCollection {
  readonly value?: readonly QuotaCounterContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Azure error body returned for failed operations. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** API version query value (default `2019-12-01-preview`). */
  apiVersion?: string;
  /** Optional bearer token sent in the `Authorization` header. */
  token?: string;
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Path values for the quota counter operations. */
export interface QuotaScope {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly quotaCounterKey: string;
}

/** Path values for the quota period operations. */
export interface QuotaPeriodScope extends QuotaScope {
  readonly quotaPeriodKey: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-12-01-preview";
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing path parameter: ${name} (${match})`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Azure API Management quota API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", token: process.env.TOKEN });
 * const counter = await client.quotaByCounterKeysList({
 *   resourceGroupName: "rg",
 *   serviceName: "svc",
 *   quotaCounterKey: "key",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path, params);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../quotas/{quotaCounterKey}` - list quota counter periods. */
  async quotaByCounterKeysList(
    scope: QuotaScope,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    return this.request<QuotaCounterCollection>("GET", QUOTAS_PATH, this.scope(scope), options);
  }

  /** `PATCH .../quotas/{quotaCounterKey}` - reset every quota counter period. */
  async quotaByCounterKeysUpdate(
    scope: QuotaScope,
    body: QuotaCounterValueContractProperties,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", QUOTAS_PATH, this.scope(scope), options, body);
  }

  /** `GET .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}` - read one period. */
  async quotaByPeriodKeysGet(
    scope: QuotaPeriodScope,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    return this.request<QuotaCounterContract>(
      "GET",
      QUOTA_PERIOD_PATH,
      this.scope(scope, scope.quotaPeriodKey),
      options
    );
  }

  /** `PATCH .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}` - update one period. */
  async quotaByPeriodKeysUpdate(
    scope: QuotaPeriodScope,
    body: QuotaCounterValueContractProperties,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      QUOTA_PERIOD_PATH,
      this.scope(scope, scope.quotaPeriodKey),
      options,
      body
    );
  }

  private scope(scope: QuotaScope, quotaPeriodKey?: string): Record<string, string> {
    const subscriptionId = scope.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("Missing subscriptionId: pass it to the constructor or to the call");
    }
    const out: Record<string, string> = {
      subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
      quotaCounterKey: scope.quotaCounterKey,
    };
    if (quotaPeriodKey !== undefined) {
      out["quotaPeriodKey"] = quotaPeriodKey;
    }
    return out;
  }

  private async request<T>(
    method: string,
    path: string,
    params: PathParams,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, params, { "api-version": this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
