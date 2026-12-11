/**
 * Zero-dependency TypeScript SDK for the Azure API Management quotas API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-40`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const QUOTA_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTA_PATH}/periods/{quotaPeriodKey}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: QUOTA_PATH, operationId: "QuotaByCounterKeys_ListByService" },
  { method: "PATCH", path: QUOTA_PATH, operationId: "QuotaByCounterKeys_Update" },
  { method: "GET", path: QUOTA_PERIOD_PATH, operationId: "QuotaByPeriodKeys_Get" },
  { method: "PATCH", path: QUOTA_PERIOD_PATH, operationId: "QuotaByPeriodKeys_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every quota operation. */
export type QuotaPathParams = {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  quotaCounterKey: string;
};

/** Path parameters of the per-period quota operations. */
export type QuotaPeriodPathParams = QuotaPathParams & {
  quotaPeriodKey: string;
};

/** A single quota counter period. */
export interface QuotaCounterValueContractProperties {
  readonly callsCount?: number;
  readonly kbTransferred?: number;
}

/** One quota counter period entry. */
export interface QuotaCounterContract {
  readonly counterKey?: string;
  readonly periodKey?: string;
  readonly periodStartTime?: string;
  readonly periodEndTime?: string;
  readonly value?: QuotaCounterValueContractProperties;
}

/** Paged collection of quota counter values. */
export interface QuotaCounterCollection {
  readonly value?: readonly QuotaCounterContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Request body used to update quota counter values. */
export interface QuotaCounterValueUpdateContract {
  readonly properties?: QuotaCounterValueContractProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** API version query parameter (default `2022-09-01-preview`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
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

function encodePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Invalid path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function expand(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Typed client for the Azure API Management quotas API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const counters = await client.quotaByCounterKeysListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 *   quotaCounterKey: "key",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` quota counter periods for a counter key. */
  async quotaByCounterKeysListByService(
    params: QuotaPathParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    return this.request<QuotaCounterCollection>("GET", QUOTA_PATH, params, undefined, options);
  }

  /** `PATCH` every quota counter value of a counter key. */
  async quotaByCounterKeysUpdate(
    params: QuotaPathParams,
    body: QuotaCounterValueUpdateContract,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    return this.request<QuotaCounterCollection>("PATCH", QUOTA_PATH, params, body, options);
  }

  /** `GET` one quota counter period. */
  async quotaByPeriodKeysGet(
    params: QuotaPeriodPathParams,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    return this.request<QuotaCounterContract>("GET", QUOTA_PERIOD_PATH, params, undefined, options);
  }

  /** `PATCH` one quota counter period value. */
  async quotaByPeriodKeysUpdate(
    params: QuotaPeriodPathParams,
    body: QuotaCounterValueUpdateContract,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    return this.request<QuotaCounterContract>("PATCH", QUOTA_PERIOD_PATH, params, body, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string | undefined>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = expand(pathTemplate, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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
