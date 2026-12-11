/**
 * Zero-dependency TypeScript SDK for the Cloud Elements Ecwid eCommerce API
 * (`apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/bulk/download", operationId: "createBulkDownload" },
  { method: "GET", path: "/bulk/jobs", operationId: "getBulkJobs" },
  { method: "POST", path: "/bulk/query", operationId: "createBulkQuery" },
  { method: "PUT", path: "/bulk/{id}/cancel", operationId: "replaceBulkCancel" },
  { method: "GET", path: "/bulk/{id}/errors", operationId: "getBulkErrors" },
  { method: "GET", path: "/bulk/{id}/status", operationId: "getBulkStatus" },
  { method: "GET", path: "/bulk/{id}/{objectName}", operationId: "getBulkByObjectName" },
  { method: "POST", path: "/bulk/{objectName}", operationId: "createBulkByObjectName" },
  { method: "GET", path: "/customers", operationId: "getCustomers" },
  { method: "POST", path: "/customers", operationId: "createCustomer" },
  { method: "DELETE", path: "/customers/{id}", operationId: "deleteCustomerById" },
  { method: "GET", path: "/customers/{id}", operationId: "getCustomerById" },
  { method: "PATCH", path: "/customers/{id}", operationId: "updateCustomerById" },
  { method: "GET", path: "/customers/{id}/orders", operationId: "getCustomersOrders" },
  { method: "GET", path: "/objects", operationId: "getObjects" },
  { method: "GET", path: "/objects/{objectName}/docs", operationId: "getObjectsObjectNameDocs" },
  { method: "GET", path: "/objects/{objectName}/metadata", operationId: "getObjectsObjectNameMetadata" },
  { method: "GET", path: "/orders", operationId: "getOrders" },
  { method: "POST", path: "/orders", operationId: "createOrder" },
  { method: "DELETE", path: "/orders/{id}", operationId: "deleteOrderById" },
  { method: "GET", path: "/orders/{id}", operationId: "getOrderById" },
  { method: "PATCH", path: "/orders/{id}", operationId: "updateOrderById" },
  { method: "GET", path: "/orders/{orderId}/payments", operationId: "getOrdersPayments" },
  { method: "GET", path: "/orders/{orderId}/refunds", operationId: "getOrdersRefunds" },
  { method: "GET", path: "/ping", operationId: "getPing" },
  { method: "GET", path: "/products", operationId: "getProducts" },
  { method: "POST", path: "/products", operationId: "createProduct" },
  { method: "DELETE", path: "/products/{id}", operationId: "deleteProductById" },
  { method: "GET", path: "/products/{id}", operationId: "getProductById" },
  { method: "PATCH", path: "/products/{id}", operationId: "updateProductById" },
  { method: "GET", path: "/{objectName}", operationId: "getByObjectName" },
  { method: "POST", path: "/{objectName}", operationId: "createByObjectName" },
  { method: "DELETE", path: "/{objectName}/{objectId}", operationId: "deleteObjectNameByObjectId" },
  { method: "GET", path: "/{objectName}/{objectId}", operationId: "getObjectNameByObjectId" },
  { method: "PATCH", path: "/{objectName}/{objectId}", operationId: "updateObjectNameByObjectId" },
  { method: "PUT", path: "/{objectName}/{objectId}", operationId: "replaceObjectNameByObjectId" },
  { method: "GET", path: "/{objectName}/{objectId}/{childObjectName}", operationId: "getObjectNameByChildObjectName" },
  { method: "POST", path: "/{objectName}/{objectId}/{childObjectName}", operationId: "createObjectNameByChildObjectName" },
  {
    method: "DELETE",
    path: "/{objectName}/{objectId}/{childObjectName}/{childObjectId}",
    operationId: "deleteObjectNameByChildObjectId",
  },
  {
    method: "GET",
    path: "/{objectName}/{objectId}/{childObjectName}/{childObjectId}",
    operationId: "getObjectNameByChildObjectId",
  },
  {
    method: "PATCH",
    path: "/{objectName}/{objectId}/{childObjectName}/{childObjectId}",
    operationId: "updateObjectNameByChildObjectId",
  },
  {
    method: "PUT",
    path: "/{objectName}/{objectId}/{childObjectName}/{childObjectId}",
    operationId: "replaceObjectNameByChildObjectId",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameter map. */
export type Query = Record<string, QueryValue>;

/** A provider object whose fields are defined by the endpoint metadata. */
export interface JsonRecord {
  readonly [key: string]: unknown;
}

/** Pagination and projection parameters shared by the list operations. */
export interface PageQuery {
  readonly where?: string;
  readonly pageSize?: number;
  readonly nextPage?: string;
  readonly fields?: string;
}

/** Body of `POST /bulk/download`. */
export interface BulkDownloadRequest extends JsonRecord {
  readonly objectName?: string;
  readonly format?: "application/json" | "txt/csv" | "application/jsonl";
  readonly where?: string;
  readonly selectFields?: string;
  readonly from?: string;
  readonly to?: string;
  readonly pageSize?: number;
  readonly limit?: number;
  readonly apiLimit?: number;
  readonly continueFromJobId?: number;
  readonly filterDateField?: string;
  readonly filterNulls?: boolean;
  readonly notificationUrl?: string;
}

/** Bulk job descriptor returned by `POST /bulk/download` and `POST /bulk/query`. */
export interface BulkQuery extends JsonRecord {
  readonly id?: string;
  readonly instance_id?: number;
  readonly status?: string;
}

/** Status of a bulk job. */
export interface BulkStatus extends JsonRecord {
  readonly batchId?: number;
  readonly message?: string;
  readonly numOfLeadsProcessed?: number;
  readonly numOfRowsFailed?: number;
  readonly numOfRowsWithWarning?: number;
  readonly status?: string;
}

/** One entry of `GET /bulk/jobs`. */
export interface BulkJob extends JsonRecord {
  readonly id?: number;
  readonly object_name?: string;
  readonly job_direction?: string;
  readonly job_state?: string;
  readonly status?: string;
  readonly record_count?: number;
  readonly error_count?: number;
}

/** List of bulk jobs. */
export interface BulkJobList extends JsonRecord {
  readonly jobs?: readonly BulkJob[];
}

/** Response of a bulk upload. */
export interface BulkUploadResponse extends JsonRecord {
  readonly id?: string;
  readonly instanceId?: number;
  readonly status?: string;
}

/** Customer resource. */
export interface Customer extends JsonRecord {
  readonly id?: number;
  readonly email?: string;
  readonly name?: string;
  readonly customerGroupId?: number;
  readonly taxExempt?: boolean;
}

/** Order resource. */
export interface Order extends JsonRecord {
  readonly orderNumber?: number;
  readonly email?: string;
  readonly total?: number;
  readonly paymentStatus?: string;
  readonly fulfillmentStatus?: string;
}

/** Product resource. */
export interface Product extends JsonRecord {
  readonly id?: number;
  readonly sku?: string;
  readonly name?: string;
  readonly price?: number;
  readonly quantity?: number;
  readonly enabled?: boolean;
}

/** Payment resource. */
export interface Payment extends JsonRecord {
  readonly paymentMethod?: string;
  readonly paymentStatus?: string;
}

/** Generic object resource. */
export interface ObjectRecord extends JsonRecord {
  readonly objectField?: string;
}

/** Heartbeat response of `GET /ping`. */
export interface Pong extends JsonRecord {
  readonly valid?: boolean;
  readonly dateTime?: string;
  readonly endpoint?: string;
}

/** Swagger document returned by `GET /objects/{objectName}/docs`. */
export interface SwaggerDocs extends JsonRecord {
  readonly swagger?: string;
  readonly basePath?: string;
  readonly host?: string;
}

/** Metadata document returned by `GET /objects/{objectName}/metadata`. */
export interface ObjectsMetadata extends JsonRecord {
  readonly fields?: readonly JsonRecord[];
}

/** Non-JSON payload returned by the bulk download result endpoint. */
export interface RawResponse {
  readonly status: number;
  readonly contentType: string;
  readonly text: string;
}

/** Tokens granted by the OAuth endpoint. */
export interface OAuthToken {
  /** Bearer access token. */
  readonly access_token: string;
  /** Token type, normally `Bearer`. */
  readonly token_type?: string;
  /** Lifetime of the access token in seconds. */
  readonly expires_in?: number;
  /** Refresh token, when the provider rotates it. */
  readonly refresh_token?: string;
  /** Space separated scopes. */
  readonly scope?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the `Authorization` header (`Element <token>, User <secret>`). */
  authorization?: string;
  /** Element token used to compose the `Authorization` header. */
  elementToken?: string;
  /** User secret used to compose the `Authorization` header. */
  userSecret?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** OAuth token endpoint, enables bearer authentication when set. */
  oauthTokenUrl?: string;
  /** OAuth client id sent to the token endpoint. */
  oauthClientId?: string;
  /** OAuth client secret sent to the token endpoint. */
  oauthClientSecret?: string;
  /** OAuth refresh token sent to the token endpoint. */
  oauthRefreshToken?: string;
  /** Clock used for token expiry, defaults to `Date.now` (injectable for tests). */
  now?: () => number;
  /** Safety margin in milliseconds before expiry (default 30000). */
  oauthExpirySkewMs?: number;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string>;
}

/** Options accepted by the bulk query and bulk upload operations. */
export interface BulkCallOptions extends RequestOptions {
  /** URL notified when the asynchronous job completes. */
  readonly callbackUrl?: string;
  /** Optional JSON metadata describing the job payload. */
  readonly metaData?: string;
  /** File content uploaded by `POST /bulk/{objectName}`. */
  readonly file?: string;
}

/** Error thrown for non-2xx responses, malformed payloads or timeouts. */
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

interface CallOptions {
  readonly query?: Query;
  readonly body?: unknown;
  readonly form?: Record<string, string>;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

/** A response whose body text was read under the request timeout. */
interface Fetched {
  readonly response: Response;
  readonly text: string;
}

const DEFAULT_BASE_URL = "https://api.cloud-elements.com/elements/api-v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function timeoutError(timeoutMs: number): ApiError {
  return new ApiError(`Request timed out after ${timeoutMs}ms`, 408, null);
}

/** Promise that settles after `ms`, or rejects as soon as `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal !== undefined && signal.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Race `work` against the abort signal, so a stalled body read cannot hang
 * past the request deadline.
 */
function guard<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(abortError());
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => {
      reject(abortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });
    work.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (whole: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${key}" for ${template}`);
    }
    return encodeURIComponent(value);
  });
}

function pageQuery(params: PageQuery): Query {
  return {
    where: params.where,
    pageSize: params.pageSize,
    nextPage: params.nextPage,
    fields: params.fields,
  };
}

function headerQuery(callbackUrl: string | undefined): Record<string, string> {
  return callbackUrl === undefined ? {} : { "Elements-Async-Callback-Url": callbackUrl };
}

/**
 * Typed client for the Cloud Elements Ecwid API.
 *
 * @example
 * const client = new OrchidClient({ elementToken: process.env.ELEMENT_TOKEN });
 * const ping = await client.getPing();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly now: () => number;
  private readonly oauthExpirySkewMs: number;
  private readonly oauthTokenUrl: string | undefined;
  private readonly oauthClientId: string | undefined;
  private readonly oauthClientSecret: string | undefined;
  private oauthRefreshToken: string | undefined;
  private token: OAuthToken | null = null;
  private expiresAt = 0;
  private refreshing: Promise<OAuthToken> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    const authorization =
      options.authorization ??
      (options.elementToken !== undefined && options.userSecret !== undefined
        ? `Element ${options.elementToken}, User ${options.userSecret}`
        : undefined);
    if (authorization !== undefined) {
      headers.Authorization = authorization;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? Date.now;
    this.oauthExpirySkewMs = options.oauthExpirySkewMs ?? 30_000;
    this.oauthTokenUrl = options.oauthTokenUrl;
    this.oauthClientId = options.oauthClientId;
    this.oauthClientSecret = options.oauthClientSecret;
    this.oauthRefreshToken = options.oauthRefreshToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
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

  /** Current bearer token, refreshing it first when it is missing or stale. */
  async getAccessToken(): Promise<OAuthToken> {
    if (this.token !== null && this.now() < this.expiresAt) {
      return this.token;
    }
    return this.refreshToken();
  }

  /**
   * Refresh the OAuth token exactly once for all concurrent callers
   * (single-flight): every caller awaits the same in-flight promise.
   */
  refreshToken(): Promise<OAuthToken> {
    if (this.refreshing !== null) {
      return this.refreshing;
    }
    const pending = this.requestToken().finally(() => {
      this.refreshing = null;
    });
    this.refreshing = pending;
    return pending;
  }

  private async requestToken(): Promise<OAuthToken> {
    const url = this.oauthTokenUrl;
    if (url === undefined) {
      throw new Error("OAuth token endpoint is not configured");
    }
    const form = new URLSearchParams();
    form.set("grant_type", "refresh_token");
    if (this.oauthRefreshToken !== undefined) {
      form.set("refresh_token", this.oauthRefreshToken);
    }
    if (this.oauthClientId !== undefined) {
      form.set("client_id", this.oauthClientId);
    }
    if (this.oauthClientSecret !== undefined) {
      form.set("client_secret", this.oauthClientSecret);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let text = "";
    let status = 0;
    let ok = false;
    try {
      const response = await this.fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body: form.toString(),
        signal: controller.signal,
      });
      status = response.status;
      ok = response.ok;
      text = await guard(response.text(), controller.signal);
    } catch (error) {
      if (controller.signal.aborted) {
        throw timeoutError(this.timeoutMs);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
    if (!ok) {
      throw new ApiError(`OAuth token request failed with HTTP ${status}`, status, parseBody(text, false));
    }
    const parsed = parseBody(text, true);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new ApiError("Malformed OAuth token response", status, text);
    }
    const record = parsed as Record<string, unknown>;
    const accessToken = record.access_token;
    if (typeof accessToken !== "string" || accessToken.length === 0) {
      throw new ApiError("OAuth token response is missing access_token", status, text);
    }
    const expiresIn = typeof record.expires_in === "number" ? record.expires_in : 3600;
    const refreshToken = record.refresh_token;
    if (typeof refreshToken === "string" && refreshToken.length > 0) {
      this.oauthRefreshToken = refreshToken;
    }
    const token = parsed as OAuthToken;
    this.token = token;
    this.expiresAt = this.now() + expiresIn * 1000 - this.oauthExpirySkewMs;
    return token;
  }

  /** `POST /bulk/download` — create an asynchronous bulk download job. */
  createBulkDownload(body: BulkDownloadRequest, options: RequestOptions = {}): Promise<BulkQuery> {
    return this.json<BulkQuery>("POST", "/bulk/download", { body, ...options });
  }

  /** `GET /bulk/jobs` — fetch all bulk jobs for the instance. */
  getBulkJobs(params: PageQuery = {}, options: RequestOptions = {}): Promise<BulkJobList> {
    return this.json<BulkJobList>("GET", "/bulk/jobs", { query: pageQuery(params), ...options });
  }

  /** `POST /bulk/query` — create an asynchronous bulk query job. */
  createBulkQuery(
    params: { q?: string; lastRunDate?: string; from?: string; to?: string } = {},
    options: BulkCallOptions = {}
  ): Promise<BulkQuery> {
    const form: Record<string, string> = {};
    if (options.metaData !== undefined) {
      form.metaData = options.metaData;
    }
    return this.json<BulkQuery>("POST", "/bulk/query", {
      query: { q: params.q, lastRunDate: params.lastRunDate, from: params.from, to: params.to },
      form: Object.keys(form).length > 0 ? form : undefined,
      headers: { ...headerQuery(options.callbackUrl), ...(options.headers ?? {}) },
      signal: options.signal,
    });
  }

  /** `PUT /bulk/{id}/cancel` — cancel an asynchronous bulk job. */
  replaceBulkCancel(id: string, options: RequestOptions = {}): Promise<BulkStatus> {
    return this.json<BulkStatus>("PUT", fillPath("/bulk/{id}/cancel", { id }), { ...options });
  }

  /** `GET /bulk/{id}/errors` — retrieve the errors of a bulk job. */
  getBulkErrors(id: string, params: PageQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.json<string[]>("GET", fillPath("/bulk/{id}/errors", { id }), {
      query: pageQuery(params),
      ...options,
    });
  }

  /** `GET /bulk/{id}/status` — retrieve the status of a bulk job. */
  getBulkStatus(id: string, options: RequestOptions = {}): Promise<BulkStatus> {
    return this.json<BulkStatus>("GET", fillPath("/bulk/{id}/status", { id }), { ...options });
  }

  /** `GET /bulk/{id}/{objectName}` — retrieve the results of a bulk query. */
  getBulkByObjectName(id: string, objectName: string, options: RequestOptions = {}): Promise<RawResponse> {
    return this.raw("GET", fillPath("/bulk/{id}/{objectName}", { id, objectName }), { ...options });
  }

  /** `POST /bulk/{objectName}` — upload a file of objects to the provider. */
  createBulkByObjectName(objectName: string, options: BulkCallOptions = {}): Promise<BulkUploadResponse> {
    const form: Record<string, string> = {};
    if (options.metaData !== undefined) {
      form.metaData = options.metaData;
    }
    if (options.file !== undefined) {
      form.file = options.file;
    }
    return this.json<BulkUploadResponse>("POST", fillPath("/bulk/{objectName}", { objectName }), {
      form: Object.keys(form).length > 0 ? form : undefined,
      headers: { ...headerQuery(options.callbackUrl), ...(options.headers ?? {}) },
      signal: options.signal,
    });
  }

  /** `GET /customers` — find customers using a CEQL search expression. */
  getCustomers(params: PageQuery = {}, options: RequestOptions = {}): Promise<Customer[]> {
    return this.json<Customer[]>("GET", "/customers", { query: pageQuery(params), ...options });
  }

  /** `POST /customers` — create a customer. */
  createCustomer(body: JsonRecord, options: RequestOptions = {}): Promise<Customer> {
    return this.json<Customer>("POST", "/customers", { body, ...options });
  }

  /** `DELETE /customers/{id}` — delete a customer by ID. */
  async deleteCustomerById(id: string, options: RequestOptions = {}): Promise<void> {
    await this.json<unknown>("DELETE", fillPath("/customers/{id}", { id }), { ...options });
  }

  /** `GET /customers/{id}` — retrieve a customer by ID. */
  getCustomerById(id: string, options: RequestOptions = {}): Promise<Customer> {
    return this.json<Customer>("GET", fillPath("/customers/{id}", { id }), { ...options });
  }

  /** `PATCH /customers/{id}` — partially update a customer. */
  updateCustomerById(id: string, body: JsonRecord, options: RequestOptions = {}): Promise<Customer> {
    return this.json<Customer>("PATCH", fillPath("/customers/{id}", { id }), { body, ...options });
  }

  /** `GET /customers/{id}/orders` — list the orders of a customer. */
  getCustomersOrders(id: string, params: PageQuery = {}, options: RequestOptions = {}): Promise<Order[]> {
    return this.json<Order[]>("GET", fillPath("/customers/{id}/orders", { id }), {
      query: pageQuery(params),
      ...options,
    });
  }

  /** `GET /objects` — list the available objects. */
  getObjects(version?: "Hydrogen" | "Helium", options: RequestOptions = {}): Promise<string[]> {
    return this.json<string[]>("GET", "/objects", {
      headers: { ...(version === undefined ? {} : { "Elements-Version": version }), ...(options.headers ?? {}) },
      signal: options.signal,
    });
  }

  /** `GET /objects/{objectName}/docs` — swagger documentation of an object. */
  getObjectsObjectNameDocs(
    objectName: string,
    params: { discovery?: boolean; resolveReferences?: boolean; basic?: boolean; version?: string } = {},
    options: RequestOptions = {}
  ): Promise<SwaggerDocs> {
    return this.json<SwaggerDocs>("GET", fillPath("/objects/{objectName}/docs", { objectName }), {
      query: {
        discovery: params.discovery,
        resolveReferences: params.resolveReferences,
        basic: params.basic,
        version: params.version,
      },
      ...options,
    });
  }

  /** `GET /objects/{objectName}/metadata` — field metadata of an object. */
  getObjectsObjectNameMetadata(
    objectName: string,
    version?: "Hydrogen" | "Helium",
    options: RequestOptions = {}
  ): Promise<ObjectsMetadata> {
    return this.json<ObjectsMetadata>("GET", fillPath("/objects/{objectName}/metadata", { objectName }), {
      headers: { ...(version === undefined ? {} : { "Elements-Version": version }), ...(options.headers ?? {}) },
      signal: options.signal,
    });
  }

  /** `GET /orders` — find orders using a CEQL search expression. */
  getOrders(params: PageQuery = {}, options: RequestOptions = {}): Promise<Order[]> {
    return this.json<Order[]>("GET", "/orders", { query: pageQuery(params), ...options });
  }

  /** `POST /orders` — create an order. */
  createOrder(body: JsonRecord, options: RequestOptions = {}): Promise<Order> {
    return this.json<Order>("POST", "/orders", { body, ...options });
  }

  /** `DELETE /orders/{id}` — delete an order by ID. */
  async deleteOrderById(id: string, options: RequestOptions = {}): Promise<void> {
    await this.json<unknown>("DELETE", fillPath("/orders/{id}", { id }), { ...options });
  }

  /** `GET /orders/{id}` — retrieve an order by ID. */
  getOrderById(id: string, options: RequestOptions = {}): Promise<Order> {
    return this.json<Order>("GET", fillPath("/orders/{id}", { id }), { ...options });
  }

  /** `PATCH /orders/{id}` — partially update an order, optionally with an action. */
  updateOrderById(id: string, body: JsonRecord, action?: string, options: RequestOptions = {}): Promise<Order> {
    return this.json<Order>("PATCH", fillPath("/orders/{id}", { id }), { query: { action }, body, ...options });
  }

  /** `GET /orders/{orderId}/payments` — payments of an order. */
  getOrdersPayments(orderId: string, params: PageQuery = {}, options: RequestOptions = {}): Promise<Payment[]> {
    return this.json<Payment[]>("GET", fillPath("/orders/{orderId}/payments", { orderId }), {
      query: pageQuery(params),
      ...options,
    });
  }

  /** `GET /orders/{orderId}/refunds` — refunds of an order. */
  getOrdersRefunds(orderId: string, params: PageQuery = {}, options: RequestOptions = {}): Promise<Payment[]> {
    return this.json<Payment[]>("GET", fillPath("/orders/{orderId}/refunds", { orderId }), {
      query: pageQuery(params),
      ...options,
    });
  }

  /** `GET /ping` — confirm the element has a heartbeat. */
  getPing(options: RequestOptions = {}): Promise<Pong> {
    return this.json<Pong>("GET", "/ping", { ...options });
  }

  /** `GET /products` — find products using a CEQL search expression. */
  getProducts(params: PageQuery = {}, options: RequestOptions = {}): Promise<Product[]> {
    return this.json<Product[]>("GET", "/products", { query: pageQuery(params), ...options });
  }

  /** `POST /products` — create a product. */
  createProduct(body: JsonRecord, options: RequestOptions = {}): Promise<Product> {
    return this.json<Product>("POST", "/products", { body, ...options });
  }

  /** `DELETE /products/{id}` — delete a product by ID. */
  async deleteProductById(id: string, options: RequestOptions = {}): Promise<void> {
    await this.json<unknown>("DELETE", fillPath("/products/{id}", { id }), { ...options });
  }

  /** `GET /products/{id}` — retrieve a product by ID. */
  getProductById(id: string, options: RequestOptions = {}): Promise<Product> {
    return this.json<Product>("GET", fillPath("/products/{id}", { id }), { ...options });
  }

  /** `PATCH /products/{id}` — partially update a product. */
  updateProductById(id: string, body: JsonRecord, options: RequestOptions = {}): Promise<Product> {
    return this.json<Product>("PATCH", fillPath("/products/{id}", { id }), { body, ...options });
  }

  /** `GET /{objectName}` — search a generic object. */
  getByObjectName(objectName: string, params: PageQuery = {}, options: RequestOptions = {}): Promise<ObjectRecord[]> {
    return this.json<ObjectRecord[]>("GET", fillPath("/{objectName}", { objectName }), {
      query: pageQuery(params),
      ...options,
    });
  }

  /** `POST /{objectName}` — create a generic object. */
  async createByObjectName(objectName: string, body: JsonRecord, options: RequestOptions = {}): Promise<void> {
    await this.json<unknown>("POST", fillPath("/{objectName}", { objectName }), { body, ...options });
  }

  /** `DELETE /{objectName}/{objectId}` — delete a generic object. */
  async deleteObjectNameByObjectId(
    objectName: string,
    objectId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.json<unknown>("DELETE", fillPath("/{objectName}/{objectId}", { objectName, objectId }), { ...options });
  }

  /** `GET /{objectName}/{objectId}` — retrieve a generic object. */
  getObjectNameByObjectId(
    objectName: string,
    objectId: string,
    options: RequestOptions = {}
  ): Promise<ObjectRecord> {
    return this.json<ObjectRecord>("GET", fillPath("/{objectName}/{objectId}", { objectName, objectId }), {
      ...options,
    });
  }

  /** `PATCH /{objectName}/{objectId}` — partially update a generic object. */
  updateObjectNameByObjectId(
    objectName: string,
    objectId: string,
    body: JsonRecord,
    options: RequestOptions = {}
  ): Promise<ObjectRecord> {
    return this.json<ObjectRecord>("PATCH", fillPath("/{objectName}/{objectId}", { objectName, objectId }), {
      body,
      ...options,
    });
  }

  /** `PUT /{objectName}/{objectId}` — replace a generic object. */
  replaceObjectNameByObjectId(
    objectName: string,
    objectId: string,
    body: JsonRecord,
    options: RequestOptions = {}
  ): Promise<ObjectRecord> {
    return this.json<ObjectRecord>("PUT", fillPath("/{objectName}/{objectId}", { objectName, objectId }), {
      body,
      ...options,
    });
  }

  /** `GET /{objectName}/{objectId}/{childObjectName}` — search a child object. */
  getObjectNameByChildObjectName(
    objectName: string,
    objectId: string,
    childObjectName: string,
    params: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<ObjectRecord[]> {
    const path = fillPath("/{objectName}/{objectId}/{childObjectName}", { objectName, objectId, childObjectName });
    return this.json<ObjectRecord[]>("GET", path, { query: pageQuery(params), ...options });
  }

  /** `POST /{objectName}/{objectId}/{childObjectName}` — create a child object. */
  async createObjectNameByChildObjectName(
    objectName: string,
    objectId: string,
    childObjectName: string,
    body: JsonRecord,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/{objectName}/{objectId}/{childObjectName}", { objectName, objectId, childObjectName });
    await this.json<unknown>("POST", path, { body, ...options });
  }

  /** `DELETE /{objectName}/{objectId}/{childObjectName}/{childObjectId}` — delete a child object. */
  async deleteObjectNameByChildObjectId(
    objectName: string,
    objectId: string,
    childObjectName: string,
    childObjectId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/{objectName}/{objectId}/{childObjectName}/{childObjectId}", {
      objectName,
      objectId,
      childObjectName,
      childObjectId,
    });
    await this.json<unknown>("DELETE", path, { ...options });
  }

  /** `GET /{objectName}/{objectId}/{childObjectName}/{childObjectId}` — retrieve a child object. */
  getObjectNameByChildObjectId(
    objectName: string,
    objectId: string,
    childObjectName: string,
    childObjectId: string,
    options: RequestOptions = {}
  ): Promise<ObjectRecord> {
    const path = fillPath("/{objectName}/{objectId}/{childObjectName}/{childObjectId}", {
      objectName,
      objectId,
      childObjectName,
      childObjectId,
    });
    return this.json<ObjectRecord>("GET", path, { ...options });
  }

  /** `PATCH /{objectName}/{objectId}/{childObjectName}/{childObjectId}` — update a child object. */
  updateObjectNameByChildObjectId(
    objectName: string,
    objectId: string,
    childObjectName: string,
    childObjectId: string,
    body: JsonRecord,
    options: RequestOptions = {}
  ): Promise<ObjectRecord> {
    const path = fillPath("/{objectName}/{objectId}/{childObjectName}/{childObjectId}", {
      objectName,
      objectId,
      childObjectName,
      childObjectId,
    });
    return this.json<ObjectRecord>("PATCH", path, { body, ...options });
  }

  /** `PUT /{objectName}/{objectId}/{childObjectName}/{childObjectId}` — replace a child object. */
  replaceObjectNameByChildObjectId(
    objectName: string,
    objectId: string,
    childObjectName: string,
    childObjectId: string,
    body: JsonRecord,
    options: RequestOptions = {}
  ): Promise<ObjectRecord> {
    const path = fillPath("/{objectName}/{objectId}/{childObjectName}/{childObjectId}", {
      objectName,
      objectId,
      childObjectName,
      childObjectId,
    });
    return this.json<ObjectRecord>("PUT", path, { body, ...options });
  }

  private async authHeaders(extra: Record<string, string> | undefined): Promise<Record<string, string>> {
    const merged: Record<string, string> = { ...this.headers, ...(extra ?? {}) };
    if (this.oauthTokenUrl !== undefined && merged.Authorization === undefined) {
      const token = await this.getAccessToken();
      merged.Authorization = `${token.token_type ?? "Bearer"} ${token.access_token}`;
    }
    return merged;
  }

  private async call(method: string, path: string, options: CallOptions): Promise<Fetched> {
    const url = this.buildUrl(path, options.query);
    const baseHeaders = await this.authHeaders(options.headers);

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      if (options.signal !== undefined && options.signal.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(baseHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }

        let payload: BodyInit | undefined;
        if (options.form !== undefined) {
          const form = new FormData();
          for (const [key, value] of Object.entries(options.form)) {
            form.append(key, value);
          }
          payload = form;
        } else if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          const delay = this.retryDelay(response, attempt);
          await response.text().catch(() => "");
          await sleep(delay, options.signal);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && response.headers.has("Retry-After")) {
          response.headers.set("Retry-After-Ms", String(this.retryDelay(response, attempt)));
        }
        const text = response.status === 204 ? "" : await guard(response.text(), controller.signal);
        return { response, text };
      } catch (error) {
        if (options.signal !== undefined && options.signal.aborted) {
          throw abortError();
        }
        if (controller.signal.aborted) {
          if (!canRetry) {
            throw timeoutError(this.timeoutMs);
          }
          await sleep(this.backoff(attempt), options.signal);
          continue;
        }
        if (!canRetry) {
          throw error;
        }
        await sleep(this.backoff(attempt), options.signal);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private async json<T>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const { response, text } = await this.call(method, path, options);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text, false));
    }
    return parseBody(text, true) as T;
  }

  private async raw(method: string, path: string, options: CallOptions = {}): Promise<RawResponse> {
    const { response, text } = await this.call(method, path, options);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text, false));
    }
    return {
      status: response.status,
      contentType: response.headers.get("Content-Type") ?? "",
      text,
    };
  }

  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After");
    if (raw !== null) {
      const seconds = Number(raw);
      if (raw.trim().length > 0 && Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, this.maxDelayMs);
      }
      const date = Date.parse(raw);
      if (!Number.isNaN(date)) {
        return Math.min(Math.max(date - this.now(), 0), this.maxDelayMs);
      }
    }
    return this.backoff(attempt);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
