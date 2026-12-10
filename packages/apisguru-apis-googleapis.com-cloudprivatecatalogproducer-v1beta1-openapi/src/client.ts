/**
 * Zero-dependency TypeScript SDK for the Cloud Private Catalog Producer API
 * (`apisguru-apis-googleapis.com-cloudprivatecatalogproducer-v1beta1-openapi`).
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
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "GET", path: "/v1beta1/catalogs", operationId: "cloudprivatecatalogproducer.catalogs.list" },
  { method: "POST", path: "/v1beta1/catalogs", operationId: "cloudprivatecatalogproducer.catalogs.create" },
  { method: "GET", path: "/v1beta1/operations", operationId: "cloudprivatecatalogproducer.operations.list" },
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "cloudprivatecatalogproducer.catalogs.products.versions.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "cloudprivatecatalogproducer.catalogs.products.versions.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "cloudprivatecatalogproducer.catalogs.products.versions.patch" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "cloudprivatecatalogproducer.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:copy", operationId: "cloudprivatecatalogproducer.catalogs.products.copy" },
  { method: "POST", path: "/v1beta1/{name}:undelete", operationId: "cloudprivatecatalogproducer.catalogs.undelete" },
  { method: "GET", path: "/v1beta1/{parent}/associations", operationId: "cloudprivatecatalogproducer.catalogs.associations.list" },
  { method: "POST", path: "/v1beta1/{parent}/associations", operationId: "cloudprivatecatalogproducer.catalogs.associations.create" },
  { method: "GET", path: "/v1beta1/{parent}/products", operationId: "cloudprivatecatalogproducer.catalogs.products.list" },
  { method: "POST", path: "/v1beta1/{parent}/products", operationId: "cloudprivatecatalogproducer.catalogs.products.create" },
  { method: "GET", path: "/v1beta1/{parent}/versions", operationId: "cloudprivatecatalogproducer.catalogs.products.versions.list" },
  { method: "POST", path: "/v1beta1/{parent}/versions", operationId: "cloudprivatecatalogproducer.catalogs.products.versions.create" },
  { method: "POST", path: "/v1beta1/{product}/icons:upload", operationId: "cloudprivatecatalogproducer.catalogs.products.icons.upload" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "cloudprivatecatalogproducer.catalogs.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "cloudprivatecatalogproducer.catalogs.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "cloudprivatecatalogproducer.catalogs.testIamPermissions" },
];

/** JSON primitive value. */
export type JsonPrimitive = string | number | boolean | null;
/** Arbitrary JSON object, as returned by Google APIs for free-form maps. */
export interface JsonObject {
  [key: string]: JsonValue;
}
/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The producer representation of a catalog. */
export interface Catalog {
  createTime?: string;
  description?: string;
  displayName?: string;
  name?: string;
  parent?: string;
  updateTime?: string;
}

/** An association pairing a `Catalog` to a resource that can use it. */
export interface Association {
  createTime?: string;
  name?: string;
  resource?: string;
}

/** The producer representation of a product. */
export interface Product {
  assetType?: string;
  createTime?: string;
  displayMetadata?: JsonObject;
  iconUri?: string;
  name?: string;
  updateTime?: string;
}

/** The producer representation of a version. */
export interface Version {
  asset?: JsonObject;
  createTime?: string;
  description?: string;
  name?: string;
  originalAsset?: JsonObject;
  updateTime?: string;
}

/** Response of `catalogs.list`. */
export interface ListCatalogsResponse {
  catalogs?: Catalog[];
  nextPageToken?: string;
}

/** Response of `catalogs.associations.list`. */
export interface ListAssociationsResponse {
  associations?: Association[];
  nextPageToken?: string;
}

/** Response of `catalogs.products.list`. */
export interface ListProductsResponse {
  nextPageToken?: string;
  products?: Product[];
}

/** Response of `catalogs.products.versions.list`. */
export interface ListVersionsResponse {
  nextPageToken?: string;
  versions?: Version[];
}

/** A google.rpc.Status error payload. */
export interface RpcStatus {
  code?: number;
  details?: JsonObject[];
  message?: string;
}

/** A long-running operation. */
export interface Operation {
  done?: boolean;
  error?: RpcStatus;
  metadata?: JsonObject;
  name?: string;
  response?: JsonObject;
}

/** Response of `operations.list`. */
export interface ListOperationsResponse {
  nextPageToken?: string;
  operations?: Operation[];
}

/** A CEL expression, used by IAM conditions. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Associates members with a role. */
export interface Binding {
  condition?: Expr;
  members?: string[];
  role?: string;
}

/** Configuration for logging one permission type. */
export interface AuditLogConfig {
  exemptedMembers?: string[];
  logType?: string;
}

/** Audit configuration for a service. */
export interface AuditConfig {
  auditLogConfigs?: AuditLogConfig[];
  service?: string;
}

/** An IAM policy. */
export interface Policy {
  auditConfigs?: AuditConfig[];
  bindings?: Binding[];
  etag?: string;
  version?: number;
}

/** Request body of `catalogs.setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request body of `catalogs.testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response of `catalogs.testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Request body of `catalogs.products.copy`. */
export interface CopyProductRequest {
  destinationProductName?: string;
}

/** Request body of `catalogs.associations.create`. */
export interface CreateAssociationRequest {
  association?: Association;
}

/** Request body of `catalogs.products.icons.upload`. */
export interface UploadIconRequest {
  icon?: string;
}

/** Empty message body used by several operations. */
export type Empty = Record<string, never>;

/** Request body of `catalogs.undelete`. */
export type UndeleteCatalogRequest = Record<string, never>;

/** Request body of `operations.cancel`. */
export type CancelOperationRequest = Record<string, never>;

/** Query parameters shared by every operation of this API. */
export interface CommonParams {
  alt?: "json" | "media" | "proto";
  key?: string;
  accessToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  fields?: string;
  uploadProtocol?: string;
  uploadType?: string;
  xgafv?: "1" | "2";
  oauthToken?: string;
  callback?: string;
}

/** Pagination parameters shared by the list operations. */
export interface ListParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `catalogs.list`. */
export interface ListCatalogsParams extends ListParams {
  parent?: string;
}

/** Parameters of `operations.list`. */
export interface ListOperationsParams extends ListParams {
  filter?: string;
  name?: string;
}

/** Parameters of the association listing operation. */
export interface ListAssociationsParams extends ListParams {}

/** Parameters of the product listing operation. */
export interface ListProductsParams extends ListParams {
  filter?: string;
}

/** Parameters of `catalogs.products.versions.list`. */
export interface ListVersionsParams extends ListParams {}

/** Parameters of `catalogs.getIamPolicy`. */
export interface GetIamPolicyParams {
  requestedPolicyVersion?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://cloudprivatecatalogproducer.googleapis.com";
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

/** Expand `{param}` placeholders, keeping `/` separators of resource names. */
function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

/** Translate {@link CommonParams} into their wire-level query names. */
function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    alt: params.alt,
    key: params.key,
    access_token: params.accessToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    fields: params.fields,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
    "$.xgafv": params.xgafv,
    oauth_token: params.oauthToken,
    callback: params.callback,
  };
}

/**
 * Typed client for the Cloud Private Catalog Producer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const catalogs = await client.listCatalogs({ pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `GET /v1beta1/catalogs` — lists catalogs visible to the producer. */
  async listCatalogs(params: ListCatalogsParams & CommonParams = {}, options: RequestOptions = {}): Promise<ListCatalogsResponse> {
    return this.request("GET", "/v1beta1/catalogs", { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken, parent: params.parent }, undefined, options);
  }

  /** `POST /v1beta1/catalogs` — creates a new catalog. */
  async createCatalog(body: Catalog, params: CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request("POST", "/v1beta1/catalogs", commonQuery(params), body, options);
  }

  /** `GET /v1beta1/operations` — lists long-running operations. */
  async listOperations(params: ListOperationsParams & CommonParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request("GET", "/v1beta1/operations", { ...commonQuery(params), filter: params.filter, name: params.name, pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `DELETE /v1beta1/{name}` — hard deletes a version. */
  async deleteVersion(name: string, params: { force?: boolean } & CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request("DELETE", expandPath("/v1beta1/{name}", { name }), { ...commonQuery(params), force: params.force }, undefined, options);
  }

  /** `GET /v1beta1/{name}` — returns the requested version. */
  async getVersion(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Version> {
    return this.request("GET", expandPath("/v1beta1/{name}", { name }), commonQuery(params), undefined, options);
  }

  /** `PATCH /v1beta1/{name}` — updates a version. */
  async patchVersion(name: string, body: Version, params: { updateMask?: string } & CommonParams = {}, options: RequestOptions = {}): Promise<Version> {
    return this.request("PATCH", expandPath("/v1beta1/{name}", { name }), { ...commonQuery(params), updateMask: params.updateMask }, body, options);
  }

  /** `POST /v1beta1/{name}:cancel` — cancels a long-running operation. */
  async cancelOperation(name: string, body: CancelOperationRequest = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request("POST", expandPath("/v1beta1/{name}:cancel", { name }), commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{name}:copy` — copies a product under another catalog. */
  async copyProduct(name: string, body: CopyProductRequest, params: CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request("POST", expandPath("/v1beta1/{name}:copy", { name }), commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{name}:undelete` — undeletes a catalog and its resources. */
  async undeleteCatalog(name: string, body: UndeleteCatalogRequest = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<Catalog> {
    return this.request("POST", expandPath("/v1beta1/{name}:undelete", { name }), commonQuery(params), body, options);
  }

  /** `GET /v1beta1/{parent}/associations` — lists associations of a catalog. */
  async listAssociations(parent: string, params: ListAssociationsParams & CommonParams = {}, options: RequestOptions = {}): Promise<ListAssociationsResponse> {
    return this.request("GET", expandPath("/v1beta1/{parent}/associations", { parent }), { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `POST /v1beta1/{parent}/associations` — creates an association. */
  async createAssociation(parent: string, body: CreateAssociationRequest, params: CommonParams = {}, options: RequestOptions = {}): Promise<Association> {
    return this.request("POST", expandPath("/v1beta1/{parent}/associations", { parent }), commonQuery(params), body, options);
  }

  /** `GET /v1beta1/{parent}/products` — lists products of a catalog. */
  async listProducts(parent: string, params: ListProductsParams & CommonParams = {}, options: RequestOptions = {}): Promise<ListProductsResponse> {
    return this.request("GET", expandPath("/v1beta1/{parent}/products", { parent }), { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `POST /v1beta1/{parent}/products` — creates a product. */
  async createProduct(parent: string, body: Product, params: CommonParams = {}, options: RequestOptions = {}): Promise<Product> {
    return this.request("POST", expandPath("/v1beta1/{parent}/products", { parent }), commonQuery(params), body, options);
  }

  /** `GET /v1beta1/{parent}/versions` — lists versions of a product. */
  async listVersions(parent: string, params: ListVersionsParams & CommonParams = {}, options: RequestOptions = {}): Promise<ListVersionsResponse> {
    return this.request("GET", expandPath("/v1beta1/{parent}/versions", { parent }), { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `POST /v1beta1/{parent}/versions` — creates a version. */
  async createVersion(parent: string, body: Version, params: CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request("POST", expandPath("/v1beta1/{parent}/versions", { parent }), commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{product}/icons:upload` — uploads a product icon. */
  async uploadIcon(product: string, body: UploadIconRequest, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request("POST", expandPath("/v1beta1/{product}/icons:upload", { product }), commonQuery(params), body, options);
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` — reads an IAM policy. */
  async getIamPolicy(resource: string, params: GetIamPolicyParams & CommonParams = {}, options: RequestOptions = {}): Promise<Policy> {
    return this.request("GET", expandPath("/v1beta1/{resource}:getIamPolicy", { resource }), { ...commonQuery(params), "options.requestedPolicyVersion": params.requestedPolicyVersion }, undefined, options);
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` — replaces an IAM policy. */
  async setIamPolicy(resource: string, body: SetIamPolicyRequest, params: CommonParams = {}, options: RequestOptions = {}): Promise<Policy> {
    return this.request("POST", expandPath("/v1beta1/{resource}:setIamPolicy", { resource }), commonQuery(params), body, options);
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` — tests IAM permissions. */
  async testIamPermissions(resource: string, body: TestIamPermissionsRequest, params: CommonParams = {}, options: RequestOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.request("POST", expandPath("/v1beta1/{resource}:testIamPermissions", { resource }), commonQuery(params), body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: object | undefined,
    options: RequestOptions
  ): Promise<T> {
    const keyed = this.apiKey !== undefined && query["key"] === undefined ? { ...query, key: this.apiKey } : query;
    const url = this.buildUrl(path, keyed);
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
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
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
