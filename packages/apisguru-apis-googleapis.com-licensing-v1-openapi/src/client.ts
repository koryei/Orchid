/**
 * Zero-dependency TypeScript SDK for the Google Enterprise License Manager API
 * (`apisguru-apis-googleapis.com-licensing-v1-openapi`, version v1).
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
    method: "POST",
    path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user",
    operationId: "licensing.licenseAssignments.insert",
  },
  {
    method: "DELETE",
    path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
    operationId: "licensing.licenseAssignments.delete",
  },
  {
    method: "GET",
    path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
    operationId: "licensing.licenseAssignments.get",
  },
  {
    method: "PATCH",
    path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
    operationId: "licensing.licenseAssignments.patch",
  },
  {
    method: "PUT",
    path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
    operationId: "licensing.licenseAssignments.update",
  },
  {
    method: "GET",
    path: "/apps/licensing/v1/product/{productId}/sku/{skuId}/users",
    operationId: "licensing.licenseAssignments.listForProductAndSku",
  },
  {
    method: "GET",
    path: "/apps/licensing/v1/product/{productId}/users",
    operationId: "licensing.licenseAssignments.listForProduct",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Representation of a license assignment. */
export interface LicenseAssignment {
  etags?: string;
  kind?: string;
  productId?: string;
  productName?: string;
  selfLink?: string;
  skuId?: string;
  skuName?: string;
  userId?: string;
}

/** Representation of a license assignment to insert. */
export interface LicenseAssignmentInsert {
  userId?: string;
}

/** Collection of license assignments. */
export interface LicenseAssignmentList {
  etag?: string;
  items?: readonly LicenseAssignment[];
  kind?: string;
  nextPageToken?: string;
}

/** Generic empty message returned by revoke operations. */
export type Empty = Record<string, never>;

/** Pagination and customer filter shared by the list operations. */
export interface ListParams {
  /** The customer's unique ID as defined in the Admin console, e.g. `C00000000`. */
  customerId: string;
  /** Positive page size, between 1 and 1000. */
  maxResults?: number;
  /** Token to fetch the next page of data. */
  pageToken?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Extra query parameters (Google common parameters such as `alt` or `fields`). */
  query?: Record<string, QueryValue>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://licensing.googleapis.com`. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as the `access_token` query parameter. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://licensing.googleapis.com";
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

function encodePathValue(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Google Enterprise License Manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const list = await client.listForProduct("Google-Apps", { customerId: "C00000000" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand an OpenAPI path template and resolve it against the configured base URL. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const expanded = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodePathValue(value, name);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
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

  /** `POST …/user` — assign a license. */
  async assignLicense(
    productId: string,
    skuId: string,
    body: LicenseAssignmentInsert,
    options: RequestOptions = {}
  ): Promise<LicenseAssignment> {
    return this.request<LicenseAssignment>(
      "POST",
      "/apps/licensing/v1/product/{productId}/sku/{skuId}/user",
      { productId, skuId },
      body,
      options
    );
  }

  /** `DELETE …/user/{userId}` — revoke a license. */
  async revokeLicense(
    productId: string,
    skuId: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      { productId, skuId, userId },
      undefined,
      options
    );
  }

  /** `GET …/user/{userId}` — get a specific user's license by product SKU. */
  async getLicense(
    productId: string,
    skuId: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<LicenseAssignment> {
    return this.request<LicenseAssignment>(
      "GET",
      "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      { productId, skuId, userId },
      undefined,
      options
    );
  }

  /** `PATCH …/user/{userId}` — reassign a user's product SKU (patch semantics). */
  async patchLicense(
    productId: string,
    skuId: string,
    userId: string,
    body: LicenseAssignment,
    options: RequestOptions = {}
  ): Promise<LicenseAssignment> {
    return this.request<LicenseAssignment>(
      "PATCH",
      "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      { productId, skuId, userId },
      body,
      options
    );
  }

  /** `PUT …/user/{userId}` — reassign a user's product SKU with a different SKU. */
  async updateLicense(
    productId: string,
    skuId: string,
    userId: string,
    body: LicenseAssignment,
    options: RequestOptions = {}
  ): Promise<LicenseAssignment> {
    return this.request<LicenseAssignment>(
      "PUT",
      "/apps/licensing/v1/product/{productId}/sku/{skuId}/user/{userId}",
      { productId, skuId, userId },
      body,
      options
    );
  }

  /** `GET …/sku/{skuId}/users` — list all users assigned licenses for a product SKU. */
  async listForProductAndSku(
    productId: string,
    skuId: string,
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<LicenseAssignmentList> {
    return this.request<LicenseAssignmentList>(
      "GET",
      "/apps/licensing/v1/product/{productId}/sku/{skuId}/users",
      { productId, skuId },
      undefined,
      { ...options, query: { ...listQuery(params), ...options.query } }
    );
  }

  /** `GET …/users` — list all users assigned licenses for a product. */
  async listForProduct(
    productId: string,
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<LicenseAssignmentList> {
    return this.request<LicenseAssignmentList>(
      "GET",
      "/apps/licensing/v1/product/{productId}/users",
      { productId },
      undefined,
      { ...options, query: { ...listQuery(params), ...options.query } }
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const query: Record<string, QueryValue> = { ...options.query };
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    if (this.accessToken !== undefined && query["access_token"] === undefined) {
      query["access_token"] = this.accessToken;
    }
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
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

function listQuery(params: ListParams): Record<string, QueryValue> {
  return {
    customerId: params.customerId,
    maxResults: params.maxResults,
    pageToken: params.pageToken,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
