/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Compute Quotas API
 * (`apisguru-apis-azure.com-azsadmin-quotas-2015-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas",
    operationId: "Quotas_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}",
    operationId: "Quotas_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}",
    operationId: "Quotas_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas/{quotaName}",
    operationId: "Quotas_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Holds quota information used to control resource allocation. */
export interface QuotaProperties {
  /** Maximum number of availability sets allowed. */
  readonly availabilitySetCount?: number;
  /** Maximum number of core allowed. */
  readonly coresLimit?: number;
  /** Maximum number of virtual machines allowed. */
  readonly virtualMachineCount?: number;
  /** Maximum number of scale sets allowed. */
  readonly vmScaleSetCount?: number;
}

/** Holds quota information used to control resource allocation. */
export interface Quota {
  /** ID of the resource. */
  readonly id?: string;
  /** Location of the resource. */
  readonly location?: string;
  /** Name of the resource. */
  readonly name?: string;
  /** Type of Resource. */
  readonly type?: string;
  /** Properties for a Quota. */
  readonly properties?: QuotaProperties;
}

/** List of quotas. */
export interface QuotaList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of quotas. */
  readonly value?: readonly Quota[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2015-12-01-preview`. */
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
  readonly signal?: AbortSignal;
}

/** Parameters shared by every quota operation. */
export interface QuotaScopeParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Location of the resource. */
  readonly location: string;
  /** Client API version overriding the client default. */
  readonly apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.quotasList}. */
export type QuotasListParams = QuotaScopeParams;

/** Parameters accepted by {@link OrchidClient.quotasGet} and {@link OrchidClient.quotasDelete}. */
export interface QuotaNameParams extends QuotaScopeParams {
  /** Name of the quota. */
  readonly quotaName: string;
}

/** Parameters accepted by {@link OrchidClient.quotasCreateOrUpdate}. */
export interface QuotasCreateOrUpdateParams extends QuotaNameParams {
  /** New quota to create. */
  readonly body: Quota;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2015-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const QUOTA_COLLECTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas";
const QUOTA_ITEM = `${QUOTA_COLLECTION}/{quotaName}`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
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
 * Typed client for the Azure Stack Admin Compute Quotas API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const quotas = await client.quotasList({ subscriptionId, location: "local" });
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas` — lists all quotas. */
  async quotasList(params: QuotasListParams, options: RequestOptions = {}): Promise<QuotaList> {
    const path = fillPath(QUOTA_COLLECTION, {
      subscriptionId: params.subscriptionId,
      location: params.location,
    });
    return this.request<QuotaList>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET .../quotas/{quotaName}` — returns the requested quota. */
  async quotasGet(params: QuotaNameParams, options: RequestOptions = {}): Promise<Quota> {
    return this.request<Quota>("GET", this.quotaItemPath(params), this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `DELETE .../quotas/{quotaName}` — deletes the specified quota. */
  async quotasDelete(params: QuotaNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.quotaItemPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../quotas/{quotaName}` — creates or updates a quota. */
  async quotasCreateOrUpdate(params: QuotasCreateOrUpdateParams, options: RequestOptions = {}): Promise<Quota> {
    return this.request<Quota>(
      "PUT",
      this.quotaItemPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  private quotaItemPath(params: QuotaNameParams): string {
    return fillPath(QUOTA_ITEM, {
      subscriptionId: params.subscriptionId,
      location: params.location,
      quotaName: params.quotaName,
    });
  }

  private versionQuery(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
