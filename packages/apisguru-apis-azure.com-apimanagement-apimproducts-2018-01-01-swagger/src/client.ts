/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Products" API
 * (`apisguru-apis-azure.com-apimanagement-apimproducts-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every path parameter, query value, header and JSON payload is validated
 * before it reaches the network so hostile input cannot escape the origin,
 * traverse the path, pollute prototypes, inject headers or exhaust memory.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const PRODUCTS = `${SERVICE}/products`;
const PRODUCT = `${PRODUCTS}/{productId}`;
const PRODUCT_APIS = `${PRODUCT}/apis`;
const PRODUCT_API = `${PRODUCT_APIS}/{apiId}`;
const PRODUCT_GROUPS = `${PRODUCT}/groups`;
const PRODUCT_GROUP = `${PRODUCT_GROUPS}/{groupId}`;
const PRODUCT_POLICIES = `${PRODUCT}/policies`;
const PRODUCT_POLICY = `${PRODUCT_POLICIES}/{policyId}`;
const PRODUCT_SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCTS, operationId: "Product_ListByService" },
  { method: "DELETE", path: PRODUCT, operationId: "Product_Delete" },
  { method: "GET", path: PRODUCT, operationId: "Product_Get" },
  { method: "HEAD", path: PRODUCT, operationId: "Product_GetEntityTag" },
  { method: "PATCH", path: PRODUCT, operationId: "Product_Update" },
  { method: "PUT", path: PRODUCT, operationId: "Product_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_APIS, operationId: "ProductApi_ListByProduct" },
  { method: "DELETE", path: PRODUCT_API, operationId: "ProductApi_Delete" },
  { method: "HEAD", path: PRODUCT_API, operationId: "ProductApi_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_API, operationId: "ProductApi_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_GROUPS, operationId: "ProductGroup_ListByProduct" },
  { method: "DELETE", path: PRODUCT_GROUP, operationId: "ProductGroup_Delete" },
  { method: "HEAD", path: PRODUCT_GROUP, operationId: "ProductGroup_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_GROUP, operationId: "ProductGroup_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_POLICIES, operationId: "ProductPolicy_ListByProduct" },
  { method: "DELETE", path: PRODUCT_POLICY, operationId: "ProductPolicy_Delete" },
  { method: "GET", path: PRODUCT_POLICY, operationId: "ProductPolicy_Get" },
  { method: "HEAD", path: PRODUCT_POLICY, operationId: "ProductPolicy_GetEntityTag" },
  { method: "PUT", path: PRODUCT_POLICY, operationId: "ProductPolicy_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_SUBSCRIPTIONS, operationId: "ProductSubscriptions_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Product publication state. */
export type ProductState = "notPublished" | "published";

/** Policy content format. */
export type PolicyContentFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** Subscription state. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** The Resource definition shared by API Management entities. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Product entity base parameters. */
export interface ProductEntityBaseParameters {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly state?: ProductState;
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Product profile. */
export interface ProductContractProperties extends ProductEntityBaseParameters {
  readonly displayName?: string;
}

/** Product details. */
export interface ProductContract extends ResourceContract {
  readonly properties?: ProductContractProperties;
}

/** Paged Products list representation. */
export interface ProductCollection {
  readonly nextLink?: string;
  readonly value?: readonly ProductContract[];
}

/** Parameters supplied to the Update Product operation. */
export interface ProductUpdateProperties extends ProductEntityBaseParameters {
  readonly displayName?: string;
}

/** Product Update parameters. */
export interface ProductUpdateParameters {
  readonly properties?: ProductUpdateProperties;
}

/** Common API fields returned by the Api Management API. */
export interface ApiContractProperties {
  readonly apiRevision?: string;
  readonly apiRevisionDescription?: string;
  readonly apiVersion?: string;
  readonly apiVersionDescription?: string;
  readonly apiVersionSetId?: string;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly displayName?: string;
  readonly path?: string;
  readonly protocols?: readonly string[];
  readonly serviceUrl?: string;
  readonly type?: string;
}

/** API details. */
export interface ApiContract extends ResourceContract {
  readonly properties?: ApiContractProperties;
}

/** Paged Api list representation. */
export interface ApiCollection {
  readonly nextLink?: string;
  readonly value?: readonly ApiContract[];
}

/** Group contract properties. */
export interface GroupContractProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName?: string;
  readonly externalId?: string;
  readonly type?: string;
}

/** Contract details of a group. */
export interface GroupContract extends ResourceContract {
  readonly properties?: GroupContractProperties;
}

/** Paged Group list representation. */
export interface GroupCollection {
  readonly nextLink?: string;
  readonly value?: readonly GroupContract[];
}

/** Policy contract properties. */
export interface PolicyContractProperties {
  readonly contentFormat?: PolicyContentFormat;
  readonly policyContent?: string;
}

/** Policy Contract details. */
export interface PolicyContract extends ResourceContract {
  readonly properties?: PolicyContractProperties;
}

/** The response of the list policy operation. */
export interface PolicyCollection {
  readonly nextLink?: string;
  readonly value?: readonly PolicyContract[];
}

/** Subscription details. */
export interface SubscriptionContractProperties {
  readonly createdDate?: string;
  readonly displayName?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly notificationDate?: string;
  readonly primaryKey?: string;
  readonly productId?: string;
  readonly secondaryKey?: string;
  readonly startDate?: string;
  readonly state?: SubscriptionState;
  readonly stateComment?: string;
  readonly userId?: string;
}

/** Subscription details entity. */
export interface SubscriptionContract extends ResourceContract {
  readonly properties?: SubscriptionContractProperties;
}

/** Paged Subscriptions list representation. */
export interface SubscriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly SubscriptionContract[];
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Hard limits applied to untrusted input before it reaches the network. */
export interface ClientLimits {
  /** Maximum serialized JSON body size in bytes (default 1048576). */
  readonly maxBodyBytes?: number;
  /** Maximum nesting depth of a JSON body (default 32). */
  readonly maxDepth?: number;
  /** Maximum serialized query/path parameter length (default 2048). */
  readonly maxParamLength?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends ClientLimits {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /**
   * Supplies the bearer token per request. Concurrent callers share one
   * in-flight refresh so a token refresh never races against itself.
   */
  tokenProvider?: () => string | Promise<string>;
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
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single product. */
export interface ProductParams extends ServiceParams {
  /** Identifier of the product. */
  readonly productId: string;
}

/** Parameters identifying an API associated with a product. */
export interface ProductApiParams extends ProductParams {
  /** Identifier of the API. */
  readonly apiId: string;
}

/** Parameters identifying a group associated with a product. */
export interface ProductGroupParams extends ProductParams {
  /** Identifier of the group. */
  readonly groupId: string;
}

/** Parameters identifying a policy of a product. */
export interface ProductPolicyParams extends ProductParams {
  /** Identifier of the policy (always `policy`). */
  readonly policyId: "policy";
}

/** OData paging options shared by the list operations. */
export interface PagingParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `Product_ListByService` operation. */
export interface ListProductsParams extends ServiceParams, PagingParams {
  /** When true, the response contains the groups with visibility to the product. */
  readonly expandGroups?: boolean;
}

/** Parameters of the `ProductApi_ListByProduct` operation. */
export type ListProductApisParams = ProductParams & PagingParams;

/** Parameters of the `ProductGroup_ListByProduct` operation. */
export type ListProductGroupsParams = ProductParams & PagingParams;

/** Parameters of the `ProductSubscriptions_List` operation. */
export type ListProductSubscriptionsParams = ProductParams & PagingParams;

/** Parameters of the `Product_GetEntityTag` operation. */
export type GetProductEntityTagParams = ProductParams;

/** Parameters of the `Product_Get` operation. */
export type GetProductParams = ProductParams;

/** Parameters of the `Product_Delete` operation. */
export interface DeleteProductParams extends ProductParams {
  /** ETag of the entity (`*` for unconditional delete). */
  readonly ifMatch: string;
  /** Delete existing subscriptions associated with the product. */
  readonly deleteSubscriptions?: boolean;
}

/** Parameters of the `Product_Update` operation. */
export interface UpdateProductParams extends ProductParams {
  /** ETag of the entity (`*` for unconditional update). */
  readonly ifMatch: string;
  /** Update parameters. */
  readonly body: ProductUpdateParameters;
}

/** Parameters of the `Product_CreateOrUpdate` operation. */
export interface CreateOrUpdateProductParams extends ProductParams {
  /** ETag of the entity; required only when updating. */
  readonly ifMatch?: string;
  /** Create or update parameters. */
  readonly body: ProductContract;
}

/** Parameters of the `ProductApi_CheckEntityExists` operation. */
export type CheckProductApiParams = ProductApiParams;

/** Parameters of the `ProductApi_Delete` operation. */
export type DeleteProductApiParams = ProductApiParams;

/** Parameters of the `ProductApi_CreateOrUpdate` operation. */
export type CreateProductApiParams = ProductApiParams;

/** Parameters of the `ProductGroup_CheckEntityExists` operation. */
export type CheckProductGroupParams = ProductGroupParams;

/** Parameters of the `ProductGroup_Delete` operation. */
export type DeleteProductGroupParams = ProductGroupParams;

/** Parameters of the `ProductGroup_CreateOrUpdate` operation. */
export type CreateProductGroupParams = ProductGroupParams;

/** Parameters of the `ProductPolicy_Get` operation. */
export type GetProductPolicyParams = ProductPolicyParams;

/** Parameters of the `ProductPolicy_GetEntityTag` operation. */
export type GetProductPolicyEntityTagParams = ProductPolicyParams;

/** Parameters of the `ProductPolicy_Delete` operation. */
export interface DeleteProductPolicyParams extends ProductPolicyParams {
  /** ETag of the entity (`*` for unconditional delete). */
  readonly ifMatch: string;
}

/** Parameters of the `ProductPolicy_CreateOrUpdate` operation. */
export interface CreateOrUpdateProductPolicyParams extends ProductPolicyParams {
  /** ETag of the entity; required only when updating. */
  readonly ifMatch?: string;
  /** The policy contents to apply. */
  readonly body: PolicyContract;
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

/** Error thrown when hostile or out-of-spec input is rejected before sending. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
const DEFAULT_MAX_BODY_BYTES = 1_048_576;
const DEFAULT_MAX_DEPTH = 32;
const DEFAULT_MAX_PARAM_LENGTH = 2_048;
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const ENTITY_ID_PATTERN = /^(?:[\w]+|[\w][\w-]+[\w])$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const REDACTED = "[REDACTED]";
const HOSTILE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_PATH_CHARS = /[/\\?#\s]/;
const TRAVERSAL_SEQUENCE = /(?:^|[./\\])(?:\.\.|%2e|%252e)/i;
const CRLF_SEQUENCE = /[\r\n\u0000-\u001f\u007f]/;
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const BEARER_PATTERN = /(bearer\s+)[^\s,;]+/gi;
const PEM_PATTERN = /-----BEGIN [A-Z ]+-----[\s\S]*?-----END [A-Z ]+-----/g;
const TOKEN_QUERY_PATTERN = /((?:sig|token|code|key|secret|password)=)[^&\s"']+/gi;
const JWT_PATTERN = /eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g;

function reject(message: string): never {
  throw new ValidationError(message);
}

/** Remove bearer tokens, PEM blocks, JWTs and secret query values from text. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      output = output.split(secret).join(REDACTED);
    }
  }
  return output
    .replace(PEM_PATTERN, REDACTED)
    .replace(BEARER_PATTERN, `$1${REDACTED}`)
    .replace(TOKEN_QUERY_PATTERN, `$1${REDACTED}`)
    .replace(JWT_PATTERN, REDACTED);
}

/** Recursively redact secrets from parsed JSON values. */
export function redactValue(value: unknown, secrets: readonly string[]): unknown {
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secrets));
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      output[key] = redactValue(item, secrets);
    }
    return output;
  }
  return value;
}

function checkString(value: string, label: string, maxLength: number): string {
  if (typeof value !== "string") {
    return reject(`Invalid ${label}: expected a string of 1..${maxLength} characters`);
  }
  if (value.length === 0 || value.length > maxLength) {
    return reject(`Invalid ${label}: length must be 1..${maxLength}`);
  }
  if (CRLF_SEQUENCE.test(value)) {
    return reject(`Invalid ${label}: control characters are not allowed`);
  }
  if (UNSAFE_PATH_CHARS.test(value) || TRAVERSAL_SEQUENCE.test(value)) {
    return reject(
      `Invalid ${label}: path separators, traversal sequences and query delimiters are not allowed`
    );
  }
  return value;
}

function segment(value: string, label: string, maxLength: number): string {
  return encodeURIComponent(checkString(value, label, maxLength));
}

function serviceSegment(raw: string): string {
  const value = checkString(raw, "serviceName", 50);
  if (!SERVICE_NAME_PATTERN.test(value)) {
    return reject("Invalid serviceName: must match the OpenAPI pattern");
  }
  return encodeURIComponent(value);
}

function entityIdSegment(raw: string, label: string): string {
  const value = checkString(raw, label, 80);
  if (!ENTITY_ID_PATTERN.test(value)) {
    return reject(`Invalid ${label}: must match the OpenAPI pattern`);
  }
  return encodeURIComponent(value);
}

function apiIdSegment(raw: string): string {
  const value = checkString(raw, "apiId", 256);
  if (/[*#&+:<>?]/.test(value)) {
    return reject("Invalid apiId: must match the OpenAPI pattern");
  }
  return encodeURIComponent(value);
}

function safeInteger(value: number, label: string, min: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    return reject(`Invalid ${label}: must be a finite integer`);
  }
  if (value < min || value > max) {
    return reject(`Invalid ${label}: must be between ${min} and ${max}`);
  }
  return value;
}

function queryValue(key: string, value: QueryValue, maxLength: number): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (typeof value === "number") {
    return String(safeInteger(value, key, 0, Number.MAX_SAFE_INTEGER));
  }
  if (typeof value !== "string") {
    return reject(`Invalid ${key}: unsupported query value type`);
  }
  if (value.length > maxLength) {
    return reject(`Invalid ${key}: value exceeds ${maxLength} characters`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    return reject(`Invalid ${key}: control characters are not allowed`);
  }
  return value;
}

function sanitizeHeader(name: string, value: string): [string, string] {
  if (!HEADER_NAME_PATTERN.test(name)) {
    return reject(`Invalid header name: ${redactSecrets(name).slice(0, 64)}`);
  }
  if (typeof value !== "string") {
    return reject(`Invalid header value for ${name}`);
  }
  if (CRLF_SEQUENCE.test(value)) {
    return reject(`Invalid CRLF sequence in header value for ${name}`);
  }
  return [name, value];
}

function checkDepth(value: unknown, depth: number, maxDepth: number): void {
  if (depth > maxDepth) {
    return reject(`Payload nesting exceeds the maximum depth of ${maxDepth}`);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      checkDepth(item, depth + 1, maxDepth);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (HOSTILE_KEYS.has(key)) {
        return reject(`Prototype pollution attempt rejected: key "${key}" is not allowed`);
      }
      checkDepth((value as Record<string, unknown>)[key], depth + 1, maxDepth);
    }
  }
}

function serializeBody(body: unknown, maxBytes: number, maxDepth: number): string {
  checkDepth(body, 1, maxDepth);
  const serialized = JSON.stringify(body);
  if (serialized === undefined) {
    return reject("Invalid body: value is not JSON serializable");
  }
  if (Buffer.byteLength(serialized, "utf8") > maxBytes) {
    return reject(`Payload exceeds the maximum size of ${maxBytes} bytes`);
  }
  return serialized;
}

function parseBody(text: string, ok: boolean, secrets: readonly string[]): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return redactValue(JSON.parse(text), secrets);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactSecrets(text.slice(0, 256), secrets));
    }
    return redactSecrets(text, secrets);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure API Management "Products" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly maxBodyBytes: number;
  private readonly maxDepth: number;
  private readonly maxParamLength: number;
  private cachedToken: string | null = null;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
    this.maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
    this.maxParamLength = options.maxParamLength ?? DEFAULT_MAX_PARAM_LENGTH;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (TRAVERSAL_SEQUENCE.test(path) || /[\r\n\\]/.test(path)) {
      return reject("Invalid request path: traversal or control characters detected");
    }
    let base: URL;
    try {
      base = new URL(this.baseUrl);
    } catch {
      return reject("Invalid baseUrl: not an absolute URL");
    }
    const localhost = base.hostname === "localhost" || base.hostname === "127.0.0.1";
    if (base.protocol !== "https:" && !(base.protocol === "http:" && localhost)) {
      return reject(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      return reject("Invalid baseUrl: embedded credentials are not allowed");
    }
    if (base.search.length > 0 || base.hash.length > 0) {
      return reject("Invalid baseUrl: query strings and fragments are not allowed");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin) {
      return reject("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      const encoded = queryValue(key, value, this.maxParamLength);
      if (encoded !== null) {
        url.searchParams.set(key, encoded);
      }
    }
    return url;
  }

  private base(params: ServiceParams): string {
    const sub = segment(params.subscriptionId, "subscriptionId", 64);
    const rg = segment(params.resourceGroupName, "resourceGroupName", 90);
    return `${BASE.replace("{subscriptionId}", sub).replace(
      "{resourceGroupName}",
      rg
    )}/providers/Microsoft.ApiManagement/service/${serviceSegment(params.serviceName)}`;
  }

  /** Concrete collection path for the given API Management service. */
  productsPath(params: ServiceParams): string {
    return `${this.base(params)}/products`;
  }

  /** Concrete entity path for the given product. */
  productPath(params: ProductParams): string {
    return `${this.productsPath(params)}/${entityIdSegment(params.productId, "productId")}`;
  }

  /** Concrete collection path of the APIs of a product. */
  productApisPath(params: ProductParams): string {
    return `${this.productPath(params)}/apis`;
  }

  /** Concrete entity path of one API of a product. */
  productApiPath(params: ProductApiParams): string {
    return `${this.productApisPath(params)}/${apiIdSegment(params.apiId)}`;
  }

  /** Concrete collection path of the groups of a product. */
  productGroupsPath(params: ProductParams): string {
    return `${this.productPath(params)}/groups`;
  }

  /** Concrete entity path of one group of a product. */
  productGroupPath(params: ProductGroupParams): string {
    return `${this.productGroupsPath(params)}/${entityIdSegment(params.groupId, "groupId")}`;
  }

  /** Concrete collection path of the policies of a product. */
  productPoliciesPath(params: ProductParams): string {
    return `${this.productPath(params)}/policies`;
  }

  /** Concrete entity path of one policy of a product. */
  productPolicyPath(params: ProductPolicyParams): string {
    if (params.policyId !== "policy") {
      return reject("Invalid policyId: the only supported value is `policy`");
    }
    return `${this.productPoliciesPath(params)}/policy`;
  }

  /** Concrete collection path of the subscriptions of a product. */
  productSubscriptionsPath(params: ProductParams): string {
    return `${this.productPath(params)}/subscriptions`;
  }

  /**
   * Resolve the bearer token exactly once per refresh window: concurrent
   * callers share the same in-flight promise, so a refresh never races.
   */
  async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.cachedToken !== null) {
      return this.cachedToken;
    }
    if (this.pendingToken === null) {
      this.pendingToken = Promise.resolve()
        .then(() => this.tokenProvider?.() ?? "")
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : "token refresh failed";
          throw new Error(redactSecrets(`Token refresh failed: ${message}`));
        })
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.cachedToken = null;
  }

  /** `GET .../products` */
  async listByService(
    params: ListProductsParams,
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.request<ProductCollection>(
      "GET",
      this.productsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip, expandGroups: params.expandGroups },
      options
    );
  }

  /** `GET .../products/{productId}` */
  async get(params: GetProductParams, options: RequestOptions = {}): Promise<ProductContract> {
    return this.request<ProductContract>("GET", this.productPath(params), {}, options);
  }

  /** `HEAD .../products/{productId}` */
  async getEntityTag(params: GetProductEntityTagParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("HEAD", this.productPath(params), {}, options);
  }

  /** `DELETE .../products/{productId}` */
  async delete(params: DeleteProductParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.productPath(params),
      { deleteSubscriptions: params.deleteSubscriptions },
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../products/{productId}` */
  async update(params: UpdateProductParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("PATCH", this.productPath(params), {}, options, params.body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PUT .../products/{productId}` */
  async createOrUpdate(
    params: CreateOrUpdateProductParams,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    return this.request<ProductContract>(
      "PUT",
      this.productPath(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../products/{productId}/apis` */
  async listApis(params: ListProductApisParams, options: RequestOptions = {}): Promise<ApiCollection> {
    return this.request<ApiCollection>(
      "GET",
      this.productApisPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `PUT .../products/{productId}/apis/{apiId}` */
  async addApi(params: CreateProductApiParams, options: RequestOptions = {}): Promise<ApiContract> {
    return this.request<ApiContract>("PUT", this.productApiPath(params), {}, options);
  }

  /** `HEAD .../products/{productId}/apis/{apiId}` */
  async checkApi(params: CheckProductApiParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("HEAD", this.productApiPath(params), {}, options);
  }

  /** `DELETE .../products/{productId}/apis/{apiId}` */
  async removeApi(params: DeleteProductApiParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.productApiPath(params), {}, options);
  }

  /** `GET .../products/{productId}/groups` */
  async listGroups(
    params: ListProductGroupsParams,
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>(
      "GET",
      this.productGroupsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `PUT .../products/{productId}/groups/{groupId}` */
  async addGroup(params: CreateProductGroupParams, options: RequestOptions = {}): Promise<GroupContract> {
    return this.request<GroupContract>("PUT", this.productGroupPath(params), {}, options);
  }

  /** `HEAD .../products/{productId}/groups/{groupId}` */
  async checkGroup(params: CheckProductGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("HEAD", this.productGroupPath(params), {}, options);
  }

  /** `DELETE .../products/{productId}/groups/{groupId}` */
  async removeGroup(params: DeleteProductGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.productGroupPath(params), {}, options);
  }

  /** `GET .../products/{productId}/policies` */
  async listPolicies(params: ProductParams, options: RequestOptions = {}): Promise<PolicyCollection> {
    return this.request<PolicyCollection>("GET", this.productPoliciesPath(params), {}, options);
  }

  /** `GET .../products/{productId}/policies/{policyId}` */
  async getPolicy(
    params: GetProductPolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>("GET", this.productPolicyPath(params), {}, options);
  }

  /** `HEAD .../products/{productId}/policies/{policyId}` */
  async getPolicyEntityTag(
    params: GetProductPolicyEntityTagParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("HEAD", this.productPolicyPath(params), {}, options);
  }

  /** `DELETE .../products/{productId}/policies/{policyId}` */
  async deletePolicy(params: DeleteProductPolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.productPolicyPath(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PUT .../products/{productId}/policies/{policyId}` */
  async createOrUpdatePolicy(
    params: CreateOrUpdateProductPolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>(
      "PUT",
      this.productPolicyPath(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../products/{productId}/subscriptions` */
  async listSubscriptions(
    params: ListProductSubscriptionsParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>(
      "GET",
      this.productSubscriptionsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    headerParams: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : serializeBody(body, this.maxBodyBytes, this.maxDepth);
    const token = await this.resolveToken();
    const secrets: readonly string[] = token === undefined ? [] : [token];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const [name, safe] = sanitizeHeader(key, value);
          headers.set(name, safe);
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeader("Authorization", token)[1]}`);
        }
        for (const [key, value] of Object.entries(headerParams)) {
          const [name, safe] = sanitizeHeader(key, value);
          headers.set(name, safe);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, secrets);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof ValidationError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "network failure";
        throw new Error(redactSecrets(`Request failed for ${method} ${path}: ${message}`, secrets));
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
    const raw = Number(response.headers.get("Retry-After") ?? "0");
    const retryAfter = Number.isFinite(raw) && raw > 0 ? Math.min(raw * 1000, 2_000) : 0;
    return retryAfter > 0 ? retryAfter : this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
