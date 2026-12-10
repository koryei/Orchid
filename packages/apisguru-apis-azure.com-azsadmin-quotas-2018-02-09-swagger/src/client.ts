/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Compute Quotas
 * Management API (`apisguru-apis-azure.com-azsadmin-quotas-2018-02-09-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const QUOTAS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas";
const QUOTA_PATH = `${QUOTAS_PATH}/{quotaName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: QUOTAS_PATH, operationId: "Quotas_List" },
  { method: "DELETE", path: QUOTA_PATH, operationId: "Quotas_Delete" },
  { method: "GET", path: QUOTA_PATH, operationId: "Quotas_Get" },
  { method: "PUT", path: QUOTA_PATH, operationId: "Quotas_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base Azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties controlling compute resource allocation for a location. */
export interface QuotaProperties {
  readonly availabilitySetCount?: number;
  readonly coresLimit?: number;
  readonly maxAllocationPremiumManagedDisksAndSnapshots?: number;
  readonly maxAllocationStandardManagedDisksAndSnapshots?: number;
  readonly virtualMachineCount?: number;
  readonly vmScaleSetCount?: number;
}

/** Holds Compute quota information used to control resource allocation. */
export interface Quota extends Resource {
  readonly properties?: QuotaProperties;
}

/** List of Compute quotas. */
export interface QuotaList {
  readonly nextLink?: string;
  readonly value?: readonly Quota[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2018-02-09`. */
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

/** Path + query parameters shared by every quota operation. */
export interface QuotaScope {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Location of the resource. */
  readonly location: string;
  /** Client API version overriding the client default. */
  readonly apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.quotasList}. */
export type QuotasListParams = QuotaScope;

/** Parameters accepted by {@link OrchidClient.quotasGet} and {@link OrchidClient.quotasDelete}. */
export interface QuotaNameParams extends QuotaScope {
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
const DEFAULT_API_VERSION = "2018-02-09";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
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

/**
 * Typed client for the Azure Stack Admin Compute Quotas Management API.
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
    if (relative.startsWith("//") || relative.includes("\\") || /^\/+[a-z][a-z0-9+.-]*:/i.test(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** Resolve the collection path for a subscription/location pair. */
  private quotasPath(subscriptionId: string, location: string): string {
    return QUOTAS_PATH.replace("{subscriptionId}", encodeSegment(subscriptionId)).replace(
      "{location}",
      encodeSegment(location)
    );
  }

  /** Resolve the item path for a subscription/location/quota triple. */
  private quotaPath(subscriptionId: string, location: string, quotaName: string): string {
    return `${this.quotasPath(subscriptionId, location)}/${encodeSegment(quotaName)}`;
  }

  /** `GET .../quotas` — lists all Compute quotas. */
  async quotasList(params: QuotasListParams, options: RequestOptions = {}): Promise<QuotaList> {
    return this.request<QuotaList>(
      "GET",
      this.quotasPath(params.subscriptionId, params.location),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../quotas/{quotaName}` — returns the requested Compute quota. */
  async quotasGet(params: QuotaNameParams, options: RequestOptions = {}): Promise<Quota> {
    return this.request<Quota>(
      "GET",
      this.quotaPath(params.subscriptionId, params.location, params.quotaName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `PUT .../quotas/{quotaName}` — creates or updates a Compute quota. */
  async quotasCreateOrUpdate(
    params: QuotasCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Quota> {
    return this.request<Quota>(
      "PUT",
      this.quotaPath(params.subscriptionId, params.location, params.quotaName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  /** `DELETE .../quotas/{quotaName}` — deletes the specified Compute quota. */
  async quotasDelete(params: QuotaNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.quotaPath(params.subscriptionId, params.location, params.quotaName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
