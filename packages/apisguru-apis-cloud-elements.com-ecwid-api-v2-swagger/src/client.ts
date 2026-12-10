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
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

interface CallOptions {
  readonly query?: Query;
  readonly body?: unknown;
  readonly form?: Record<string, string>;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://api.cloud-elements.com/elements/api-v2";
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
  private readonly fetchFn: FetchLike;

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
    this.fetchFn = options.fetch ?? globalThis.fetch;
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
  createByObjectName(objectName: string, body: JsonRecord, options: RequestOptions = {}): Promise<void> {
    return this.json<void>("POST", fillPath("/{objectName}", { objectName }), { body, ...options });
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
  createObjectNameByChildObjectName(
    objectName: string,
    objectId: string,
    childObjectName: string,
    body: JsonRecord,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/{objectName}/{objectId}/{childObjectName}", { objectName, objectId, childObjectName });
    return this.json<void>("POST", path, { body, ...options });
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

  private async call(method: string, path: string, options: CallOptions): Promise<Response> {
    const url = this.buildUrl(path, options.query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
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

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          await response.text().catch(() => "");
          await sleep(delay);
          continue;
        }
        return response;
      } catch (error) {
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

  private async json<T>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const response = await this.call(method, path, options);
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text, false));
    }
    return parseBody(text, true) as T;
  }

  private async raw(method: string, path: string, options: CallOptions = {}): Promise<RawResponse> {
    const response = await this.call(method, path, options);
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text, false));
    }
    return {
      status: response.status,
      contentType: response.headers.get("Content-Type") ?? "",
      text,
    };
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
