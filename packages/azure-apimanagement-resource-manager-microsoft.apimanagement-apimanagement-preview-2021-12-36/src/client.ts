/**
 * Zero-dependency TypeScript SDK for the Azure API Management quota REST API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-36`).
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

/** Identifier of the service instance the quota belongs to. */
export interface ServiceScope {
  /** Azure subscription id. */
  subscriptionId: string;
  /** Resource group holding the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
  /** Quota counter key configured in the quota policy. */
  quotaCounterKey: string;
}

/** Scope for a single quota counter period. */
export interface PeriodScope extends ServiceScope {
  /** Quota period key, e.g. `2022-01-01`. */
  quotaPeriodKey: string;
}

/** Path template parameters understood by the SDK. */
interface PathParams extends ServiceScope {
  quotaPeriodKey?: string;
}

/** One counter value attached to a quota period. */
export interface QuotaCounterValueContract {
  readonly callsCount?: number;
  readonly kbTransferred?: number;
}

/** Value payload used to reset/update a quota counter. */
export interface QuotaCounterValueUpdateContract {
  readonly callsCount?: number;
  readonly kbTransferred?: number;
}

/** One quota counter period. */
export interface QuotaCounterContract {
  readonly counterKey?: string;
  readonly periodKey?: string;
  readonly periodStartTime?: string;
  readonly periodEndTime?: string;
  readonly value?: QuotaCounterValueContract;
}

/** Paged collection of quota counter periods. */
export interface QuotaCounterCollection {
  readonly value?: readonly QuotaCounterContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_SEGMENT = /^[A-Za-z0-9._~-]+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate a single path parameter (blocks traversal and CRLF injection). */
export function encodePathSegment(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Path parameter must be a non-empty string");
  }
  if (value === "." || value === ".." || !PATH_SEGMENT.test(value)) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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

function paramValue(params: PathParams, name: string): string | undefined {
  switch (name) {
    case "subscriptionId":
      return params.subscriptionId;
    case "resourceGroupName":
      return params.resourceGroupName;
    case "serviceName":
      return params.serviceName;
    case "quotaCounterKey":
      return params.quotaCounterKey;
    case "quotaPeriodKey":
      return params.quotaPeriodKey;
    default:
      return undefined;
  }
}

function expand(template: string, params: PathParams): string {
  return template.replace(/\{([A-Za-z]+)\}/g, (_match, name: string) => {
    const raw = paramValue(params, name);
    if (raw === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathSegment(raw);
  });
}

/**
 * Typed client for the Azure API Management quota API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const counters = await client.listQuotaByCounterKeys({ ...scope });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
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

  /** `GET /quotas/{quotaCounterKey}` — lists quota counter periods. */
  async listQuotaByCounterKeys(
    scope: ServiceScope,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    return this.send<QuotaCounterCollection>("GET", QUOTA_PATH, scope, undefined, options);
  }

  /** `PATCH /quotas/{quotaCounterKey}` — resets every period of a counter. */
  async updateQuotaByCounterKeys(
    scope: ServiceScope,
    body: QuotaCounterValueUpdateContract,
    options: RequestOptions = {}
  ): Promise<QuotaCounterCollection> {
    return this.send<QuotaCounterCollection>("PATCH", QUOTA_PATH, scope, body, options);
  }

  /** `GET /quotas/{quotaCounterKey}/periods/{quotaPeriodKey}` — reads one period. */
  async getQuotaByPeriodKeys(
    scope: PeriodScope,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    return this.send<QuotaCounterContract>("GET", QUOTA_PERIOD_PATH, scope, undefined, options);
  }

  /** `PATCH /quotas/{quotaCounterKey}/periods/{quotaPeriodKey}` — updates one period. */
  async updateQuotaByPeriodKeys(
    scope: PeriodScope,
    body: QuotaCounterValueUpdateContract,
    options: RequestOptions = {}
  ): Promise<QuotaCounterContract> {
    return this.send<QuotaCounterContract>("PATCH", QUOTA_PERIOD_PATH, scope, body, options);
  }

  private async send<T>(
    method: string,
    template: string,
    params: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = expand(template, params);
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
