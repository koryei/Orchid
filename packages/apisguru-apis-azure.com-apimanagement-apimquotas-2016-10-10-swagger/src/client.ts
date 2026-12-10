/**
 * Zero-dependency TypeScript SDK for the Azure API Management quotas service
 * (`apisguru-apis-azure.com-apimanagement-apimquotas-2016-10-10-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const QUOTAS_BASE = `${SERVICE_BASE}/quotas/{quotaCounterKey}`;

const QUOTA_PERIOD_BASE = `${QUOTAS_BASE}/{quotaPeriodKey}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: QUOTAS_BASE,
    operationId: "QuotaByCounterKeys_ListByService",
  },
  {
    method: "PATCH",
    path: QUOTAS_BASE,
    operationId: "QuotaByCounterKeys_Update",
  },
  {
    method: "GET",
    path: QUOTA_PERIOD_BASE,
    operationId: "QuotaByPeriodKeys_Get",
  },
  {
    method: "PATCH",
    path: QUOTA_PERIOD_BASE,
    operationId: "QuotaByPeriodKeys_Update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Quota counter value details. */
export interface QuotaCounterValueContract {
  /** Number of times Counter was called. */
  readonly callsCount?: number;
  /** Data Transferred in KiloBytes. */
  readonly kbTransferred?: number;
}

/** Quota counter details. */
export interface QuotaCounterContract extends QuotaCounterValueContract {
  /** The Key value of the Counter. Must not be empty. */
  readonly counterKey: string;
  /** Identifier of the Period for which the counter was collected. Must not be empty. */
  readonly periodKey: string;
  /** The date of the start of Counter Period (ISO 8601). */
  readonly periodStartTime: string;
  /** The date of the end of Counter Period (ISO 8601). */
  readonly periodEndTime: string;
}

/** Paged Quota Counter list representation. */
export interface QuotaCounterCollection {
  /** Total record count number across all pages. */
  readonly count?: number;
  /** Next page link if any. */
  readonly nextLink?: string;
  /** Quota counter values. */
  readonly value?: readonly QuotaCounterContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for routes addressing a single quota counter key. */
export interface QuotaCounterKeyParams extends ServiceParams {
  quotaCounterKey: string;
}

/** Parameters for routes addressing a single quota counter period. */
export interface QuotaPeriodKeyParams extends QuotaCounterKeyParams {
  quotaPeriodKey: string;
}

/** Parameters for {@link OrchidClient.quotaByCounterKeysUpdate}. */
export interface QuotaCounterKeysUpdateParams extends QuotaCounterKeyParams {
  /** The value of the quota counter to be applied to all quota counter periods. */
  body: QuotaCounterValueContract;
}

/** Parameters for {@link OrchidClient.quotaByPeriodKeysUpdate}. */
export interface QuotaPeriodKeysUpdateParams extends QuotaPeriodKeyParams {
  /** The value of the quota counter to be applied on the specified period. */
  body: QuotaCounterValueContract;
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
const DEFAULT_API_VERSION = "2016-10-10";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure API Management quotas service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const quotas = await client.quotaByCounterKeysListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 *   quotaCounterKey: "quota-a",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET .../quotas/{quotaCounterKey}` — lists the current quota counter periods
   * associated with the counter-key configured in the policy on the service instance.
   */
  async quotaByCounterKeysListByService(
    params: QuotaCounterKeyParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    return this.request<QuotaCounterCollection>(
      "GET",
      QUOTAS_BASE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        quotaCounterKey: params.quotaCounterKey,
      },
      {},
      options
    );
  }

  /**
   * `PATCH .../quotas/{quotaCounterKey}` — updates all quota counter values of the
   * existing counter key. Used to reset the quota counter values.
   */
  async quotaByCounterKeysUpdate(
    params: QuotaCounterKeysUpdateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      QUOTAS_BASE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        quotaCounterKey: params.quotaCounterKey,
      },
      {},
      options,
      {},
      params.body
    );
  }

  /**
   * `GET .../quotas/{quotaCounterKey}/{quotaPeriodKey}` — gets the value of the quota
   * counter associated with the counter-key for a specific period.
   */
  async quotaByPeriodKeysGet(
    params: QuotaPeriodKeyParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    return this.request<QuotaCounterContract>(
      "GET",
      QUOTA_PERIOD_BASE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        quotaCounterKey: params.quotaCounterKey,
        quotaPeriodKey: params.quotaPeriodKey,
      },
      {},
      options
    );
  }

  /** `PATCH .../quotas/{quotaCounterKey}/{quotaPeriodKey}` — updates one quota counter value. */
  async quotaByPeriodKeysUpdate(
    params: QuotaPeriodKeysUpdateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      QUOTA_PERIOD_BASE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        quotaCounterKey: params.quotaCounterKey,
        quotaPeriodKey: params.quotaPeriodKey,
      },
      {},
      options,
      {},
      params.body
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
