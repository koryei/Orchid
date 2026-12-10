/**
 * Zero-dependency TypeScript SDK for the Azure Marketplace RP Service
 * (`apisguru-apis-azure.com-marketplace-marketplace-2020-01-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Marketplace/operations", operationId: "Operations_List" },
  { method: "GET", path: "/providers/Microsoft.Marketplace/privateStores", operationId: "PrivateStore_List" },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}",
    operationId: "PrivateStore_Delete",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}",
    operationId: "PrivateStore_Get",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}",
    operationId: "PrivateStore_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers",
    operationId: "PrivateStoreOffers_List",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}",
    operationId: "PrivateStoreOffer_Delete",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}",
    operationId: "PrivateStoreOffer_Get",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}",
    operationId: "PrivateStoreOffer_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Display information of a Marketplace operation. */
export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

/** A Marketplace REST API operation. */
export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

/** Result of the request to list Marketplace operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Describes whether the private store is enabled for a given tenant. */
export interface PrivateStoreProperties {
  availability?: "enabled" | "disabled";
  name?: string;
}

/** Describes the JSON payload for the list of available private stores. */
export interface PrivateStoreList {
  value?: PrivateStoreProperties[];
  nextLink?: string;
}

/** A marketplace plan of an offer. */
export interface Plan {
  displayName?: string;
  planId?: string;
}

/** A marketplace offer. */
export interface Offer {
  description?: string;
  displayName?: string;
  eTag?: string;
  id?: string;
  longSummary?: string;
  plans?: Plan[];
  publisherDisplayName?: string;
  summary?: string;
}

/** A page of marketplace offers. */
export interface OfferListResponse {
  value?: Offer[];
  nextLink?: string;
}

/** Error detail returned by the Marketplace service. */
export interface MarketplaceErrorDetail {
  code?: string;
  message?: string;
}

/** Error envelope returned by the Marketplace service. */
export interface ErrorResponse {
  error?: MarketplaceErrorDetail;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Bearer token sent as the `Authorization` header. */
  bearerToken?: string;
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
const DEFAULT_API_VERSION = "2020-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Marketplace RP Service.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const stores = await client.listPrivateStores();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly bearerToken: string | undefined;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.bearerToken = options.bearerToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  /** `GET /providers/Microsoft.Marketplace/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Marketplace/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Marketplace/privateStores` — list available private stores. */
  async listPrivateStores(options: RequestOptions = {}): Promise<PrivateStoreList> {
    return this.request<PrivateStoreList>(
      "GET",
      "/providers/Microsoft.Marketplace/privateStores",
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}`. */
  async getPrivateStore(privateStoreId: string, options: RequestOptions = {}): Promise<PrivateStoreProperties> {
    return this.request<PrivateStoreProperties>(
      "GET",
      `/providers/Microsoft.Marketplace/privateStores/${encodeSegment(privateStoreId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}`. */
  async createOrUpdatePrivateStore(
    privateStoreId: string,
    body: PrivateStoreProperties,
    options: RequestOptions = {}
  ): Promise<PrivateStoreProperties> {
    return this.request<PrivateStoreProperties>(
      "PUT",
      `/providers/Microsoft.Marketplace/privateStores/${encodeSegment(privateStoreId)}`,
      {},
      body,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}`. */
  async deletePrivateStore(privateStoreId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `/providers/Microsoft.Marketplace/privateStores/${encodeSegment(privateStoreId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers`. */
  async listPrivateStoreOffers(privateStoreId: string, options: RequestOptions = {}): Promise<OfferListResponse> {
    return this.request<OfferListResponse>(
      "GET",
      `/providers/Microsoft.Marketplace/privateStores/${encodeSegment(privateStoreId)}/offers`,
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}`. */
  async getPrivateStoreOffer(
    privateStoreId: string,
    offerId: string,
    options: RequestOptions = {}
  ): Promise<Offer> {
    return this.request<Offer>("GET", this.offerPath(privateStoreId, offerId), {}, undefined, options);
  }

  /** `PUT /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}`. */
  async createOrUpdatePrivateStoreOffer(
    privateStoreId: string,
    offerId: string,
    body: Offer,
    options: RequestOptions = {}
  ): Promise<Offer> {
    return this.request<Offer>("PUT", this.offerPath(privateStoreId, offerId), {}, body, options);
  }

  /** `DELETE /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}`. */
  async deletePrivateStoreOffer(
    privateStoreId: string,
    offerId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", this.offerPath(privateStoreId, offerId), {}, undefined, options);
  }

  private offerPath(privateStoreId: string, offerId: string): string {
    return `/providers/Microsoft.Marketplace/privateStores/${encodeSegment(privateStoreId)}/offers/${encodeSegment(
      offerId
    )}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.bearerToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        headers.set("Accept", "application/json");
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
