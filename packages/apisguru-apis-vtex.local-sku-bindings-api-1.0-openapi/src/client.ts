/**
 * Zero-dependency TypeScript SDK for the VTEX SKU Bindings API (1.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-vtex.local-sku-bindings-api-1.0-openapi.json`.
 */
import type {
  AdminFilters,
  BindToAnotherSkuRequest,
  InsertSkuBindingRequest,
  PagedBySellerIdParams,
  SkuBinding,
  SkuBindingAdmin,
  SkuBindingBySeller,
  SkuSeller,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link SkuBindingsClient}. */
export interface SkuBindingsClientOptions {
  /** API root, defaults to `https://vtex.local/api`. */
  baseUrl?: string;
  /** VTEX application key, sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token, sent as `X-VTEX-API-AppToken`. */
  appToken?: string;
  /** Async credential supplier, invoked before every request. */
  getCredentials?: () =>
    | Promise<{ appKey?: string; appToken?: string } | undefined>
    | { appKey?: string; appToken?: string }
    | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class SkuBindingsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SkuBindingsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://vtex.local/api";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof SkuBindingsApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the VTEX SKU Bindings API. */
export class SkuBindingsClient {
  readonly baseUrl: string;
  private readonly appKey?: string;
  private readonly appToken?: string;
  private readonly getCredentials?: SkuBindingsClientOptions["getCredentials"];
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: SkuBindingsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appToken = options.appToken;
    this.getCredentials = options.getCredentials;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof SkuBindingsApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const supplied = this.getCredentials ? await this.getCredentials() : undefined;
    const appKey = supplied?.appKey ?? this.appKey;
    const appToken = supplied?.appToken ?? this.appToken;
    if (appKey) {
      headers.set("X-VTEX-API-AppKey", rejectHeaderInjection(appKey));
    }
    if (appToken) {
      headers.set("X-VTEX-API-AppToken", rejectHeaderInjection(appToken));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new SkuBindingsApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `GET /catalog/pvt/skusellers/{skuId}` - Get SKU Bindings by SKU ID. */
  getBySkuId(skuId: string): Promise<SkuBinding[]> {
    return this.request<SkuBinding[]>("GET", "/catalog/pvt/skusellers/{skuId}", { pathParams: { skuId } });
  }

  /** `POST /sku-binding/pvt/skuseller/activate/{sellerId}/{skuSellerId}` - Activate SKU Binding. */
  async activateSkuBinding(sellerId: string, skuSellerId: string): Promise<void> {
    await this.request<void>("POST", "/sku-binding/pvt/skuseller/activate/{sellerId}/{skuSellerId}", {
      pathParams: { sellerId, skuSellerId },
    });
  }

  /** `GET /sku-binding/pvt/skuseller/admin` - Get SKU Bindings information. */
  getPagedAdmin(filters: AdminFilters = {}): Promise<SkuBindingAdmin[]> {
    return this.request<SkuBindingAdmin[]>("GET", "/sku-binding/pvt/skuseller/admin", {
      query: {
        sellerId: filters.sellerId,
        skuId: filters.skuId,
        sellerSkuId: filters.sellerSkuId,
        isActive: filters.isActive,
        size: filters.size,
      },
    });
  }

  /** `POST /sku-binding/pvt/skuseller/changenotification/{sellerId}/{sellerSkuId}` - Change Notification with Seller ID and Seller SKU ID. */
  async changeNotificationWithSellerSku(sellerId: string, sellerSkuId: string): Promise<void> {
    await this.request<void>("POST", "/sku-binding/pvt/skuseller/changenotification/{sellerId}/{sellerSkuId}", {
      pathParams: { sellerId, sellerSkuId },
    });
  }

  /** `POST /sku-binding/pvt/skuseller/changenotification/{skuId}` - Change Notification with SKU ID. */
  async changeNotification(skuId: string): Promise<void> {
    await this.request<void>("POST", "/sku-binding/pvt/skuseller/changenotification/{skuId}", {
      pathParams: { skuId },
    });
  }

  /** `POST /sku-binding/pvt/skuseller/inactivate/{sellerId}/{skuSellerId}` - Deactivate SKU Binding. */
  async deactivateSkuBinding(sellerId: string, skuSellerId: string): Promise<void> {
    await this.request<void>("POST", "/sku-binding/pvt/skuseller/inactivate/{sellerId}/{skuSellerId}", {
      pathParams: { sellerId, skuSellerId },
    });
  }

  /** `POST /sku-binding/pvt/skuseller/insertion` - Insert SKU Binding. */
  async insertSkuBinding(body: InsertSkuBindingRequest): Promise<void> {
    await this.request<void>("POST", "/sku-binding/pvt/skuseller/insertion", { body });
  }

  /** `GET /sku-binding/pvt/skuseller/list/bysellerId/{sellerId}` - Get all SKU Bindings by Seller ID. */
  getAllBySellerId(sellerId: string): Promise<SkuBindingBySeller[]> {
    return this.request<SkuBindingBySeller[]>("GET", "/sku-binding/pvt/skuseller/list/bysellerId/{sellerId}", {
      pathParams: { sellerId },
    });
  }

  /** `GET /sku-binding/pvt/skuseller/paged/sellerid/{sellerId}` - Get paged SKU Bindings by Seller ID. */
  getPagedBySellerId(sellerId: string, params: PagedBySellerIdParams): Promise<SkuBindingBySeller[]> {
    return this.request<SkuBindingBySeller[]>("GET", "/sku-binding/pvt/skuseller/paged/sellerid/{sellerId}", {
      pathParams: { sellerId },
      query: { page: params.page, size: params.size },
    });
  }

  /** `POST /sku-binding/pvt/skuseller/remove/{sellerId}/{sellerSkuId}` - Remove a seller's SKU Binding. */
  async deleteSkuSellerAssociation(sellerId: string, sellerSkuId: string): Promise<void> {
    await this.request<void>("POST", "/sku-binding/pvt/skuseller/remove/{sellerId}/{sellerSkuId}", {
      pathParams: { sellerId, sellerSkuId },
    });
  }

  /** `GET /sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}` - Get details of a seller's SKU. */
  getSkuSeller(sellerId: string, sellerSkuId: string): Promise<SkuSeller> {
    return this.request<SkuSeller>("GET", "/sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}", {
      pathParams: { sellerId, sellerSkuId },
    });
  }

  /** `PUT /sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}` - Bind a seller's SKU to another SKU. */
  async bindToAnotherSku(sellerId: string, sellerSkuId: string, body: BindToAnotherSkuRequest): Promise<void> {
    await this.request<void>("PUT", "/sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}", {
      pathParams: { sellerId, sellerSkuId },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/catalog/pvt/skusellers/{skuId}", operationId: "GetbySkuId" },
  {
    method: "POST",
    path: "/sku-binding/pvt/skuseller/activate/{sellerId}/{skuSellerId}",
    operationId: "ActivateSKUBinding",
  },
  { method: "GET", path: "/sku-binding/pvt/skuseller/admin", operationId: "Getpagedadmin" },
  {
    method: "POST",
    path: "/sku-binding/pvt/skuseller/changenotification/{sellerId}/{sellerSkuId}",
    operationId: "ChangeNotificationWithSellerId",
  },
  { method: "POST", path: "/sku-binding/pvt/skuseller/changenotification/{skuId}", operationId: "ChangeNotification" },
  {
    method: "POST",
    path: "/sku-binding/pvt/skuseller/inactivate/{sellerId}/{skuSellerId}",
    operationId: "DeactivateSKUBinding",
  },
  { method: "POST", path: "/sku-binding/pvt/skuseller/insertion", operationId: "InsertSKUBinding" },
  { method: "GET", path: "/sku-binding/pvt/skuseller/list/bysellerId/{sellerId}", operationId: "GetallbySellerId" },
  {
    method: "GET",
    path: "/sku-binding/pvt/skuseller/paged/sellerid/{sellerId}",
    operationId: "GetpagedbySellerId",
  },
  {
    method: "POST",
    path: "/sku-binding/pvt/skuseller/remove/{sellerId}/{sellerSkuId}",
    operationId: "DeleteSKUsellerassociation",
  },
  { method: "GET", path: "/sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}", operationId: "GetSKUseller" },
  { method: "PUT", path: "/sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}", operationId: "Bindtoanothersku" },
];
