/**
 * Zero-dependency TypeScript SDK for the KeyServ API
 * (`apisguru-apis-keyserv.solutions-1.4.5-openapi`).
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
  { method: "GET", path: "/v1/KeysApi/Current/{serial}", operationId: "KeysApi_Current" },
  { method: "GET", path: "/v1/KeysApi/Custom/{serial}", operationId: "KeysApi_Custom" },
  { method: "GET", path: "/v1/KeysApi/Expiry/{serial}", operationId: "KeysApi_Expiry" },
  { method: "GET", path: "/v1/KeysApi/Find/{serial}", operationId: "KeysApi_Find" },
  { method: "PATCH", path: "/v1/ProductsApi", operationId: "ProductsApi_PatchProduct" },
  { method: "POST", path: "/v1/ProductsApi", operationId: "ProductsApi_PatchProduct2" },
  { method: "POST", path: "/v1/ProductsApi/Count", operationId: "ProductsApi_Count" },
  { method: "POST", path: "/v1/ProductsApi/Find", operationId: "ProductsApi_Find" },
  { method: "POST", path: "/v1/ProductsApi/List", operationId: "ProductsApi_List" },
  { method: "POST", path: "/v1/ProductsApi/Save", operationId: "ProductsApi_Save" },
  { method: "DELETE", path: "/v1/ProductsApi/{serial}", operationId: "ProductsApi_DeleteProduct" },
  { method: "POST", path: "/v1/ProductsApi/{serial}", operationId: "ProductsApi_DeleteProduct2" },
  { method: "POST", path: "/v1/SubscriptionsApi", operationId: "SubscriptionsApi_PutSubscription2" },
  { method: "PUT", path: "/v1/SubscriptionsApi", operationId: "SubscriptionsApi_PutSubscription" },
  { method: "POST", path: "/v1/SubscriptionsApi/Count", operationId: "SubscriptionsApi_Count" },
  { method: "PATCH", path: "/v1/SubscriptionsApi/Disable", operationId: "SubscriptionsApi_Disable" },
  { method: "POST", path: "/v1/SubscriptionsApi/Disable", operationId: "SubscriptionsApi_Disable2" },
  { method: "PATCH", path: "/v1/SubscriptionsApi/Enable", operationId: "SubscriptionsApi_Enable" },
  { method: "POST", path: "/v1/SubscriptionsApi/Enable", operationId: "SubscriptionsApi_Enable2" },
  { method: "POST", path: "/v1/SubscriptionsApi/Find", operationId: "SubscriptionsApi_Find" },
  { method: "POST", path: "/v1/SubscriptionsApi/List", operationId: "SubscriptionsApi_List" },
  { method: "POST", path: "/v1/SubscriptionsApi/Save", operationId: "SubscriptionsApi_Save" },
  {
    method: "DELETE",
    path: "/v1/SubscriptionsApi/{serial}",
    operationId: "SubscriptionsApi_DeleteSubscription",
  },
  {
    method: "POST",
    path: "/v1/SubscriptionsApi/{serial}",
    operationId: "SubscriptionsApi_DeleteSubscription2",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** `ApiCredentials` schema. */
export interface ApiCredentials {
  key?: string;
  serial?: string | null;
}

/** `ApiKey` schema. */
export interface ApiKey {
  key?: string;
}

/** `CountOf` schema. */
export interface CountOf {
  count?: number;
}

/** `CurrentKey` schema. */
export interface CurrentKey {
  current?: boolean;
}

/** `Expiry` schema. */
export interface Expiry {
  expires?: string;
  time?: string;
}

/** `FindCredentials` schema. */
export interface FindCredentials {
  key?: string;
  serial?: string;
}

/** `KeyView` schema. */
export interface KeyView {
  action: string;
  callbackOnModify: boolean;
  callbackUrl?: string | null;
  commenced: string;
  created?: string;
  current?: boolean;
  custom?: unknown;
  frequency: string;
  name?: string | null;
  serial?: string;
  updated?: string | null;
}

/** `ProductCreateModify` schema. */
export interface ProductCreateModify {
  custom?: unknown;
  key?: string;
  name?: string | null;
  serial?: string | null;
}

/** `SubscriptionView` schema. */
export interface SubscriptionView {
  action: string;
  callbackOnModify: boolean;
  callbackUrl?: string | null;
  commenced: string;
  created?: string;
  custom?: unknown;
  frequency: string;
  keys?: KeyView[] | null;
  name?: string | null;
  updated?: string | null;
}

/** `ProductView` schema. */
export interface ProductView {
  created?: string;
  custom?: unknown;
  name?: string | null;
  serial?: string;
  subscriptions?: SubscriptionView[] | null;
  updated?: string | null;
}

/** `SubscriptionCreateModify` schema. */
export interface SubscriptionCreateModify {
  action: string;
  callbackOnModify?: boolean | null;
  callbackUrl?: string | null;
  custom?: unknown;
  frequency: string;
  key?: string;
  name?: string | null;
  serial?: string;
  startFrom?: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `X-Api-Key` header value for operations that require it. */
  apiKey?: string;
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

/** Options for operations that take an `X-Api-Key` header. */
export interface ApiKeyOptions extends RequestOptions {
  apiKey?: string;
}

/** Paging options for the list/find operations exposing `page`. */
export interface PageOptions {
  page?: number | null;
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

const DEFAULT_BASE_URL = "https://keyserv.solutions";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface CallSpec {
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly binary?: boolean;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the KeyServ API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.KEYSERV_KEY });
 * const key = await client.keysApiFind("7f1f0a3c-1d2b-4c5e-8a9b-0c1d2e3f4a5b");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /v1/KeysApi/Current/{serial}` */
  keysApiCurrent(serial: string, options: RequestOptions = {}): Promise<CurrentKey | null> {
    return this.call<CurrentKey | null>("GET", "/v1/KeysApi/Current/{serial}", { serial }, {}, options);
  }

  /** `GET /v1/KeysApi/Custom/{serial}` (binary payload). */
  keysApiCustom(serial: string, options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.call<ArrayBuffer>(
      "GET",
      "/v1/KeysApi/Custom/{serial}",
      { serial },
      { binary: true },
      options
    );
  }

  /** `GET /v1/KeysApi/Expiry/{serial}` */
  keysApiExpiry(serial: string, options: RequestOptions = {}): Promise<Expiry | null> {
    return this.call<Expiry | null>("GET", "/v1/KeysApi/Expiry/{serial}", { serial }, {}, options);
  }

  /** `GET /v1/KeysApi/Find/{serial}` */
  keysApiFind(serial: string, options: RequestOptions = {}): Promise<KeyView | null> {
    return this.call<KeyView | null>("GET", "/v1/KeysApi/Find/{serial}", { serial }, {}, options);
  }

  /** `PATCH /v1/ProductsApi` */
  productsApiPatchProduct(
    productJson: ProductCreateModify | null,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("PATCH", "/v1/ProductsApi", {}, { body: productJson }, options);
  }

  /** `POST /v1/ProductsApi` */
  productsApiPatchProduct2(
    productJson: ProductCreateModify | null,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("POST", "/v1/ProductsApi", {}, { body: productJson }, options);
  }

  /** `POST /v1/ProductsApi/Count` */
  productsApiCount(apiCreds: ApiKey | null, options: RequestOptions = {}): Promise<CountOf | null> {
    return this.call<CountOf | null>("POST", "/v1/ProductsApi/Count", {}, { body: apiCreds }, options);
  }

  /** `POST /v1/ProductsApi/Find` */
  productsApiFind(
    apiCreds: FindCredentials | null,
    params: PageOptions = {},
    options: RequestOptions = {}
  ): Promise<ProductView | null> {
    return this.call<ProductView | null>(
      "POST",
      "/v1/ProductsApi/Find",
      {},
      { query: { page: params.page }, body: apiCreds },
      options
    );
  }

  /** `POST /v1/ProductsApi/List` */
  productsApiList(
    apiCreds: ApiKey | null,
    params: PageOptions = {},
    options: RequestOptions = {}
  ): Promise<ProductView[] | null> {
    return this.call<ProductView[] | null>(
      "POST",
      "/v1/ProductsApi/List",
      {},
      { query: { page: params.page }, body: apiCreds },
      options
    );
  }

  /** `POST /v1/ProductsApi/Save` */
  productsApiSave(
    productJson: ProductCreateModify | null,
    options: RequestOptions = {}
  ): Promise<ProductView | null> {
    return this.call<ProductView | null>("POST", "/v1/ProductsApi/Save", {}, { body: productJson }, options);
  }

  /** `DELETE /v1/ProductsApi/{serial}` */
  productsApiDeleteProduct(serial: string, options: ApiKeyOptions = {}): Promise<void> {
    return this.call<void>(
      "DELETE",
      "/v1/ProductsApi/{serial}",
      { serial },
      { headers: this.apiKeyHeader(options.apiKey) },
      options
    );
  }

  /** `POST /v1/ProductsApi/{serial}` */
  productsApiDeleteProduct2(serial: string, options: ApiKeyOptions = {}): Promise<void> {
    return this.call<void>(
      "POST",
      "/v1/ProductsApi/{serial}",
      { serial },
      { headers: this.apiKeyHeader(options.apiKey) },
      options
    );
  }

  /** `POST /v1/SubscriptionsApi` */
  subscriptionsApiPutSubscription2(
    subscriptionJson: SubscriptionCreateModify | null,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("POST", "/v1/SubscriptionsApi", {}, { body: subscriptionJson }, options);
  }

  /** `PUT /v1/SubscriptionsApi` */
  subscriptionsApiPutSubscription(
    subscriptionJson: SubscriptionCreateModify | null,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("PUT", "/v1/SubscriptionsApi", {}, { body: subscriptionJson }, options);
  }

  /** `POST /v1/SubscriptionsApi/Count` */
  subscriptionsApiCount(
    apiCreds: ApiCredentials | null,
    options: RequestOptions = {}
  ): Promise<CountOf | null> {
    return this.call<CountOf | null>("POST", "/v1/SubscriptionsApi/Count", {}, { body: apiCreds }, options);
  }

  /** `PATCH /v1/SubscriptionsApi/Disable` */
  subscriptionsApiDisable(apiCreds: FindCredentials | null, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PATCH", "/v1/SubscriptionsApi/Disable", {}, { body: apiCreds }, options);
  }

  /** `POST /v1/SubscriptionsApi/Disable` */
  subscriptionsApiDisable2(apiCreds: FindCredentials | null, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/v1/SubscriptionsApi/Disable", {}, { body: apiCreds }, options);
  }

  /** `PATCH /v1/SubscriptionsApi/Enable` */
  subscriptionsApiEnable(apiCreds: FindCredentials | null, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PATCH", "/v1/SubscriptionsApi/Enable", {}, { body: apiCreds }, options);
  }

  /** `POST /v1/SubscriptionsApi/Enable` */
  subscriptionsApiEnable2(apiCreds: FindCredentials | null, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/v1/SubscriptionsApi/Enable", {}, { body: apiCreds }, options);
  }

  /** `POST /v1/SubscriptionsApi/Find` */
  subscriptionsApiFind(
    apiCreds: FindCredentials | null,
    options: RequestOptions = {}
  ): Promise<SubscriptionView | null> {
    return this.call<SubscriptionView | null>(
      "POST",
      "/v1/SubscriptionsApi/Find",
      {},
      { body: apiCreds },
      options
    );
  }

  /** `POST /v1/SubscriptionsApi/List` */
  subscriptionsApiList(
    apiCreds: FindCredentials | null,
    params: PageOptions = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionView[] | null> {
    return this.call<SubscriptionView[] | null>(
      "POST",
      "/v1/SubscriptionsApi/List",
      {},
      { query: { page: params.page }, body: apiCreds },
      options
    );
  }

  /** `POST /v1/SubscriptionsApi/Save` */
  subscriptionsApiSave(
    subscriptionJson: SubscriptionCreateModify | null,
    options: RequestOptions = {}
  ): Promise<KeyView | null> {
    return this.call<KeyView | null>(
      "POST",
      "/v1/SubscriptionsApi/Save",
      {},
      { body: subscriptionJson },
      options
    );
  }

  /** `DELETE /v1/SubscriptionsApi/{serial}` */
  subscriptionsApiDeleteSubscription(
    serial: string,
    keep: boolean,
    options: ApiKeyOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "DELETE",
      "/v1/SubscriptionsApi/{serial}",
      { serial },
      { query: { keep }, headers: this.apiKeyHeader(options.apiKey) },
      options
    );
  }

  /** `POST /v1/SubscriptionsApi/{serial}` */
  subscriptionsApiDeleteSubscription2(
    serial: string,
    keep: boolean,
    options: ApiKeyOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "POST",
      "/v1/SubscriptionsApi/{serial}",
      { serial },
      { query: { keep }, headers: this.apiKeyHeader(options.apiKey) },
      options
    );
  }

  private apiKeyHeader(override: string | undefined): Record<string, string> {
    const value = override ?? this.apiKey;
    return value === undefined ? {} : { "X-Api-Key": value };
  }

  private async call<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    spec: CallSpec,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, spec.query);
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
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", spec.binary ? "application/octet-stream" : "application/json");
        let body: string | undefined;
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });

        if (spec.binary) {
          if (response.ok) {
            return (await response.arrayBuffer()) as T;
          }
          const text = await response.text();
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
        }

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
