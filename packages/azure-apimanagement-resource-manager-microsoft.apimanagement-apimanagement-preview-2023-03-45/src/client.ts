/**
 * Zero-dependency TypeScript SDK for the Azure API Management product API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-45`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All caller-controlled values pass through the hardened guards in this file:
 * path segments, query keys, header names/values and JSON bodies are validated
 * before they can influence a request.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PREFIX}/products`, operationId: "Product_ListByService" },
  { method: "HEAD", path: `${SERVICE_PREFIX}/products/{productId}`, operationId: "Product_GetEntityTag" },
  { method: "GET", path: `${SERVICE_PREFIX}/products/{productId}`, operationId: "Product_Get" },
  { method: "PUT", path: `${SERVICE_PREFIX}/products/{productId}`, operationId: "Product_CreateOrUpdate" },
  { method: "PATCH", path: `${SERVICE_PREFIX}/products/{productId}`, operationId: "Product_Update" },
  { method: "DELETE", path: `${SERVICE_PREFIX}/products/{productId}`, operationId: "Product_Delete" },
  { method: "GET", path: `${SERVICE_PREFIX}/products/{productId}/apis`, operationId: "ProductApi_ListByProduct" },
  {
    method: "HEAD",
    path: `${SERVICE_PREFIX}/products/{productId}/apis/{apiId}`,
    operationId: "ProductApi_CheckEntityExists",
  },
  {
    method: "PUT",
    path: `${SERVICE_PREFIX}/products/{productId}/apis/{apiId}`,
    operationId: "ProductApi_CreateOrUpdate",
  },
  { method: "DELETE", path: `${SERVICE_PREFIX}/products/{productId}/apis/{apiId}`, operationId: "ProductApi_Delete" },
  { method: "GET", path: `${SERVICE_PREFIX}/products/{productId}/groups`, operationId: "ProductGroup_ListByProduct" },
  {
    method: "HEAD",
    path: `${SERVICE_PREFIX}/products/{productId}/groups/{groupId}`,
    operationId: "ProductGroup_CheckEntityExists",
  },
  {
    method: "PUT",
    path: `${SERVICE_PREFIX}/products/{productId}/groups/{groupId}`,
    operationId: "ProductGroup_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${SERVICE_PREFIX}/products/{productId}/groups/{groupId}`,
    operationId: "ProductGroup_Delete",
  },
  {
    method: "GET",
    path: `${SERVICE_PREFIX}/products/{productId}/subscriptions`,
    operationId: "ProductSubscriptions_List",
  },
  {
    method: "GET",
    path: `${SERVICE_PREFIX}/products/{productId}/policies`,
    operationId: "ProductPolicy_ListByProduct",
  },
  {
    method: "HEAD",
    path: `${SERVICE_PREFIX}/products/{productId}/policies/{policyId}`,
    operationId: "ProductPolicy_GetEntityTag",
  },
  {
    method: "GET",
    path: `${SERVICE_PREFIX}/products/{productId}/policies/{policyId}`,
    operationId: "ProductPolicy_Get",
  },
  {
    method: "PUT",
    path: `${SERVICE_PREFIX}/products/{productId}/policies/{policyId}`,
    operationId: "ProductPolicy_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${SERVICE_PREFIX}/products/{productId}/policies/{policyId}`,
    operationId: "ProductPolicy_Delete",
  },
  { method: "GET", path: `${SERVICE_PREFIX}/products/{productId}/tags`, operationId: "Tag_ListByProduct" },
  {
    method: "HEAD",
    path: `${SERVICE_PREFIX}/products/{productId}/tags/{tagId}`,
    operationId: "Tag_GetEntityStateByProduct",
  },
  { method: "GET", path: `${SERVICE_PREFIX}/products/{productId}/tags/{tagId}`, operationId: "Tag_GetByProduct" },
  { method: "PUT", path: `${SERVICE_PREFIX}/products/{productId}/tags/{tagId}`, operationId: "Tag_AssignToProduct" },
  {
    method: "DELETE",
    path: `${SERVICE_PREFIX}/products/{productId}/tags/{tagId}`,
    operationId: "Tag_DetachFromProduct",
  },
  {
    method: "HEAD",
    path: `${SERVICE_PREFIX}/products/{productId}/wikis/default`,
    operationId: "ProductWiki_GetEntityTag",
  },
  { method: "GET", path: `${SERVICE_PREFIX}/products/{productId}/wikis/default`, operationId: "ProductWiki_Get" },
  {
    method: "PUT",
    path: `${SERVICE_PREFIX}/products/{productId}/wikis/default`,
    operationId: "ProductWiki_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: `${SERVICE_PREFIX}/products/{productId}/wikis/default`,
    operationId: "ProductWiki_Update",
  },
  {
    method: "DELETE",
    path: `${SERVICE_PREFIX}/products/{productId}/wikis/default`,
    operationId: "ProductWiki_Delete",
  },
  { method: "GET", path: `${SERVICE_PREFIX}/products/{productId}/wikis`, operationId: "ProductWikis_list" },
  {
    method: "GET",
    path: `${SERVICE_PREFIX}/products/{productId}/apiLinks`,
    operationId: "ProductApiLink_ListByProduct",
  },
  {
    method: "GET",
    path: `${SERVICE_PREFIX}/products/{productId}/apiLinks/{apiLinkId}`,
    operationId: "ProductApiLink_Get",
  },
  {
    method: "PUT",
    path: `${SERVICE_PREFIX}/products/{productId}/apiLinks/{apiLinkId}`,
    operationId: "ProductApiLink_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${SERVICE_PREFIX}/products/{productId}/apiLinks/{apiLinkId}`,
    operationId: "ProductApiLink_Delete",
  },
  {
    method: "GET",
    path: `${SERVICE_PREFIX}/products/{productId}/groupLinks`,
    operationId: "ProductGroupLink_ListByProduct",
  },
  {
    method: "GET",
    path: `${SERVICE_PREFIX}/products/{productId}/groupLinks/{groupLinkId}`,
    operationId: "ProductGroupLink_Get",
  },
  {
    method: "PUT",
    path: `${SERVICE_PREFIX}/products/{productId}/groupLinks/{groupLinkId}`,
    operationId: "ProductGroupLink_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${SERVICE_PREFIX}/products/{productId}/groupLinks/{groupLinkId}`,
    operationId: "ProductGroupLink_Delete",
  },
];

/** Path parameters shared by every operation. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Scope plus the product identifier. */
export interface ProductScope extends ServiceScope {
  productId: string;
}

/** Scope plus a product and a nested child identifier. */
export interface ChildScope extends ProductScope {
  childId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object used for resource payloads. */
export type JsonObject = Record<string, unknown>;

/** Generic paged collection returned by list operations. */
export interface PagedCollection<T = JsonObject> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Parameters accepted by list operations. */
export interface ListParams {
  filter?: string;
  top?: number;
  skip?: number;
  tags?: string;
  expandGroups?: boolean;
}

/** Result of a HEAD (entity-tag) operation. */
export interface EntityTagResult {
  readonly exists: boolean;
  readonly etag: string | null;
  readonly status: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Management API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /**
   * Async bearer-token source. Concurrent requests share a single in-flight
   * refresh (single-flight mutex) so an OAuth refresh race can never fan out.
   */
  accessTokenProvider?: () => Promise<string>;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_PAYLOAD_DEPTH = 32;
const MAX_PAYLOAD_NODES = 50_000;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_PATH_PARAM_LENGTH = 256;
const FORBIDDEN_HEADER_NAMES = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "upgrade",
  "te",
  "trailer",
  "proxy-authorization",
  "proxy-connection",
]);
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/** Reject CR/LF and other control characters in anything sent as a header value. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a header name so it cannot smuggle a second header. */
function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADER_NAMES.has(name.toLowerCase())) {
    throw new Error(`Forbidden header name: ${name.toLowerCase()}`);
  }
  return name;
}

/**
 * Validate one path parameter: no traversal, no encoded traversal, no encoded
 * slash, no separator characters and a bounded length.
 */
function assertSafePathParam(value: string): void {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter exceeds the maximum length");
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error("Path parameter contains malformed percent-encoding");
  }
  for (const candidate of [value, decoded]) {
    if (/[\u0000-\u001f\u007f]/.test(candidate)) {
      throw new Error("Path parameter contains control characters");
    }
    if (/[/\\]/.test(candidate)) {
      throw new Error("Path parameter must not contain path separators");
    }
    if (/(^|[/\\.])\.\.($|[/\\.])/.test(candidate)) {
      throw new Error("Path parameter must not contain path traversal");
    }
  }
}

/** Encode a validated path parameter. */
function encodeSegment(value: string): string {
  assertSafePathParam(value);
  return encodeURIComponent(value);
}

/** Reject dangerous query-parameter names. */
function assertSafeQueryKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter name: ${key}`);
  }
  if (!/^[A-Za-z0-9_$.-]+$/.test(key)) {
    throw new Error("Invalid query parameter name");
  }
}

/** Reject prototype-pollution keys inside a JSON payload (iteratively). */
function assertNoPrototypePollution(value: unknown): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  const stack: unknown[] = [value];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Payload exceeds the maximum node count");
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    for (const key of Object.keys(current)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Prototype pollution attempt detected: ${key}`);
      }
      stack.push((current as Record<string, unknown>)[key]);
    }
  }
}

/** Bounded-depth, bounded-size validation of a JSON payload before serialisation. */
function assertPayloadWithinLimits(value: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    if (entry.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload exceeds the maximum nesting depth");
    }
    const current = entry.value;
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else {
      for (const key of Object.keys(current)) {
        stack.push({ value: (current as Record<string, unknown>)[key], depth: entry.depth + 1 });
      }
    }
  }
}

/** Serialise a payload after the pollution/limit guards pass. */
function serializePayload(body: JsonObject): string {
  assertNoPrototypePollution(body);
  assertPayloadWithinLimits(body);
  const text = JSON.stringify(body);
  if (text === undefined) {
    throw new Error("Payload is not serialisable");
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("Payload exceeds the maximum size");
  }
  return text;
}

/** Redact bearer material from anything that can reach an error message. */
function redactSecrets(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length > 0) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(/Bearer\s+[^\s,;"']+/gi, "Bearer [redacted]");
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
 * Typed client for the Azure API Management product API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const products = await client.listProducts({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private cachedToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private refreshPromise: Promise<string> | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.cachedToken = options.accessToken;
    this.tokenProvider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Drop the cached bearer token so the next request refreshes it. */
  invalidateToken(): void {
    this.cachedToken = undefined;
  }

  /**
   * Resolve the bearer token. Concurrent callers share one in-flight refresh
   * so a token refresh race cannot issue duplicate refreshes.
   */
  async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.cachedToken === undefined ? undefined : sanitizeHeaderValue(this.cachedToken);
    }
    if (this.cachedToken !== undefined) {
      return sanitizeHeaderValue(this.cachedToken);
    }
    if (this.refreshPromise === undefined) {
      const pending: Promise<string> = this.tokenProvider().then((token) => {
        this.cachedToken = token;
        return token;
      });
      this.refreshPromise = pending.finally(() => {
        this.refreshPromise = undefined;
      });
    }
    const token = await this.refreshPromise;
    return sanitizeHeaderValue(token);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.length === 0) {
      throw new Error("Path must not be empty");
    }
    if (/[\u0000-\u001f\u007f]/.test(path)) {
      throw new Error("Path contains control characters");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseParsed = new URL(base);
    if (baseParsed.protocol !== "https:" && baseParsed.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseParsed.protocol}`);
    }
    if (baseParsed.username !== "" || baseParsed.password !== "") {
      throw new Error("Base URL must not embed credentials");
    }
    if (baseParsed.search !== "" || baseParsed.hash !== "") {
      throw new Error("Base URL must not contain a query or fragment");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Path must not be protocol-relative");
    }
    for (const segment of relative.split("/")) {
      const lower = segment.toLowerCase();
      if (segment === "." || segment === ".." || lower === "%2e" || lower === "%2e%2e" || lower === ".%2e") {
        throw new Error("Path must not contain traversal segments");
      }
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseParsed.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = baseParsed.pathname.replace(/\/$/, "");
    if (basePath !== "" && !url.pathname.startsWith(basePath)) {
      throw new Error("URL path escaped the configured base path (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeQueryKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private servicePath(scope: ServiceScope): string {
    const subscription = encodeSegment(scope.subscriptionId);
    const group = encodeSegment(scope.resourceGroupName);
    const service = encodeSegment(scope.serviceName);
    return `/subscriptions/${subscription}/resourceGroups/${group}/providers/Microsoft.ApiManagement/service/${service}`;
  }

  private productPath(scope: ProductScope): string {
    return `${this.servicePath(scope)}/products/${encodeSegment(scope.productId)}`;
  }

  private childPath(scope: ChildScope, collection: string): string {
    return `${this.productPath(scope)}/${collection}/${encodeSegment(scope.childId)}`;
  }

  private listQuery(params: ListParams): Record<string, QueryValue> {
    return {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
      tags: params.tags,
      expandGroups: params.expandGroups,
    };
  }

  /** `GET /products` — lists products of the service instance. */
  async listProducts(
    scope: ServiceScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedCollection> {
    return this.request<PagedCollection>("GET", `${this.servicePath(scope)}/products`, this.listQuery(params), options);
  }

  /** `HEAD /products/{productId}` — entity tag of a product. */
  async getProductEntityTag(scope: ProductScope, options: RequestOptions = {}): Promise<EntityTagResult> {
    return this.head(this.productPath(scope), options);
  }

  /** `GET /products/{productId}` — details of a product. */
  async getProduct(scope: ProductScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.productPath(scope), {}, options);
  }

  /** `PUT /products/{productId}` — creates or updates a product. */
  async createOrUpdateProduct(
    scope: ProductScope,
    body: JsonObject,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.productPath(scope), {}, options, body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PATCH /products/{productId}` — updates an existing product. */
  async updateProduct(
    scope: ProductScope,
    body: JsonObject,
    params: { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", this.productPath(scope), {}, options, body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `DELETE /products/{productId}` — deletes a product. */
  async deleteProduct(
    scope: ProductScope,
    params: { ifMatch: string; deleteSubscriptions?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.productPath(scope),
      { deleteSubscriptions: params.deleteSubscriptions },
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `GET /products/{productId}/apis` — APIs associated with a product. */
  async listProductApis(
    scope: ProductScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedCollection> {
    return this.request<PagedCollection>("GET", `${this.productPath(scope)}/apis`, this.listQuery(params), options);
  }

  /** `HEAD /products/{productId}/apis/{apiId}` — checks the API association. */
  async checkProductApiExists(scope: ChildScope, options: RequestOptions = {}): Promise<EntityTagResult> {
    return this.head(this.childPath(scope, "apis"), options);
  }

  /** `PUT /products/{productId}/apis/{apiId}` — adds an API to the product. */
  async addApiToProduct(scope: ChildScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.childPath(scope, "apis"), {}, options);
  }

  /** `DELETE /products/{productId}/apis/{apiId}` — removes an API from the product. */
  async removeApiFromProduct(scope: ChildScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.childPath(scope, "apis"), {}, options);
  }

  /** `GET /products/{productId}/groups` — groups associated with a product. */
  async listProductGroups(
    scope: ProductScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedCollection> {
    return this.request<PagedCollection>("GET", `${this.productPath(scope)}/groups`, this.listQuery(params), options);
  }

  /** `HEAD /products/{productId}/groups/{groupId}` — checks the group association. */
  async checkProductGroupExists(scope: ChildScope, options: RequestOptions = {}): Promise<EntityTagResult> {
    return this.head(this.childPath(scope, "groups"), options);
  }

  /** `PUT /products/{productId}/groups/{groupId}` — associates a group with the product. */
  async addGroupToProduct(scope: ChildScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.childPath(scope, "groups"), {}, options);
  }

  /** `DELETE /products/{productId}/groups/{groupId}` — disassociates a group from the product. */
  async removeGroupFromProduct(scope: ChildScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.childPath(scope, "groups"), {}, options);
  }

  /** `GET /products/{productId}/subscriptions` — subscriptions to a product. */
  async listProductSubscriptions(
    scope: ProductScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedCollection> {
    return this.request<PagedCollection>(
      "GET",
      `${this.productPath(scope)}/subscriptions`,
      this.listQuery(params),
      options
    );
  }

  /** `GET /products/{productId}/policies` — policy configurations at the product level. */
  async listProductPolicies(scope: ProductScope, options: RequestOptions = {}): Promise<PagedCollection> {
    return this.request<PagedCollection>("GET", `${this.productPath(scope)}/policies`, {}, options);
  }

  /** `HEAD /products/{productId}/policies/{policyId}` — entity tag of a product policy. */
  async getProductPolicyEntityTag(scope: ChildScope, options: RequestOptions = {}): Promise<EntityTagResult> {
    return this.head(this.childPath(scope, "policies"), options);
  }

  /** `GET /products/{productId}/policies/{policyId}` — a product policy. */
  async getProductPolicy(
    scope: ChildScope,
    params: { format?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.childPath(scope, "policies"), { format: params.format }, options);
  }

  /** `PUT /products/{productId}/policies/{policyId}` — creates or updates a product policy. */
  async createOrUpdateProductPolicy(
    scope: ChildScope,
    body: JsonObject,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.childPath(scope, "policies"), {}, options, body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `DELETE /products/{productId}/policies/{policyId}` — deletes a product policy. */
  async deleteProductPolicy(
    scope: ChildScope,
    params: { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", this.childPath(scope, "policies"), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `GET /products/{productId}/tags` — tags associated with a product. */
  async listProductTags(
    scope: ProductScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedCollection> {
    return this.request<PagedCollection>("GET", `${this.productPath(scope)}/tags`, this.listQuery(params), options);
  }

  /** `HEAD /products/{productId}/tags/{tagId}` — entity state of a product tag. */
  async getProductTagEntityState(scope: ChildScope, options: RequestOptions = {}): Promise<EntityTagResult> {
    return this.head(this.childPath(scope, "tags"), options);
  }

  /** `GET /products/{productId}/tags/{tagId}` — a tag associated with a product. */
  async getProductTag(scope: ChildScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.childPath(scope, "tags"), {}, options);
  }

  /** `PUT /products/{productId}/tags/{tagId}` — assigns a tag to a product. */
  async assignTagToProduct(scope: ChildScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.childPath(scope, "tags"), {}, options);
  }

  /** `DELETE /products/{productId}/tags/{tagId}` — detaches a tag from a product. */
  async detachTagFromProduct(scope: ChildScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.childPath(scope, "tags"), {}, options);
  }

  /** `HEAD /products/{productId}/wikis/default` — entity tag of the product wiki. */
  async getProductWikiEntityTag(scope: ProductScope, options: RequestOptions = {}): Promise<EntityTagResult> {
    return this.head(`${this.productPath(scope)}/wikis/default`, options);
  }

  /** `GET /products/{productId}/wikis/default` — the product wiki. */
  async getProductWiki(scope: ProductScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${this.productPath(scope)}/wikis/default`, {}, options);
  }

  /** `PUT /products/{productId}/wikis/default` — creates or updates the product wiki. */
  async createOrUpdateProductWiki(
    scope: ProductScope,
    body: JsonObject,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", `${this.productPath(scope)}/wikis/default`, {}, options, body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PATCH /products/{productId}/wikis/default` — updates the product wiki. */
  async updateProductWiki(
    scope: ProductScope,
    body: JsonObject,
    params: { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", `${this.productPath(scope)}/wikis/default`, {}, options, body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `DELETE /products/{productId}/wikis/default` — deletes the product wiki. */
  async deleteProductWiki(
    scope: ProductScope,
    params: { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", `${this.productPath(scope)}/wikis/default`, {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `GET /products/{productId}/wikis` — collection of wikis of a product. */
  async listProductWikis(
    scope: ProductScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedCollection> {
    return this.request<PagedCollection>("GET", `${this.productPath(scope)}/wikis`, this.listQuery(params), options);
  }

  /** `GET /products/{productId}/apiLinks` — API links associated with a product. */
  async listProductApiLinks(
    scope: ProductScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedCollection> {
    return this.request<PagedCollection>(
      "GET",
      `${this.productPath(scope)}/apiLinks`,
      this.listQuery(params),
      options
    );
  }

  /** `GET /products/{productId}/apiLinks/{apiLinkId}` — a single product API link. */
  async getProductApiLink(scope: ChildScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.childPath(scope, "apiLinks"), {}, options);
  }

  /** `PUT /products/{productId}/apiLinks/{apiLinkId}` — creates or updates a product API link. */
  async createOrUpdateProductApiLink(
    scope: ChildScope,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.childPath(scope, "apiLinks"), {}, options, body);
  }

  /** `DELETE /products/{productId}/apiLinks/{apiLinkId}` — deletes a product API link. */
  async deleteProductApiLink(scope: ChildScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.childPath(scope, "apiLinks"), {}, options);
  }

  /** `GET /products/{productId}/groupLinks` — group links associated with a product. */
  async listProductGroupLinks(
    scope: ProductScope,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedCollection> {
    return this.request<PagedCollection>(
      "GET",
      `${this.productPath(scope)}/groupLinks`,
      this.listQuery(params),
      options
    );
  }

  /** `GET /products/{productId}/groupLinks/{groupLinkId}` — a single product group link. */
  async getProductGroupLink(scope: ChildScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.childPath(scope, "groupLinks"), {}, options);
  }

  /** `PUT /products/{productId}/groupLinks/{groupLinkId}` — creates or updates a product group link. */
  async createOrUpdateProductGroupLink(
    scope: ChildScope,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.childPath(scope, "groupLinks"), {}, options, body);
  }

  /** `DELETE /products/{productId}/groupLinks/{groupLinkId}` — deletes a product group link. */
  async deleteProductGroupLink(scope: ChildScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.childPath(scope, "groupLinks"), {}, options);
  }

  private async head(path: string, options: RequestOptions): Promise<EntityTagResult> {
    const response = await this.send("HEAD", path, {}, options, undefined, {});
    return {
      exists: response.status === 200 || response.status === 204,
      etag: response.headers.get("ETag"),
      status: response.status,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: JsonObject,
    extraHeaders: Record<string, string | undefined> = {}
  ): Promise<T> {
    const response = await this.send(method, path, query, options, body, extraHeaders);
    const text = await response.text();
    return parseBody(text, response.ok) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body: JsonObject | undefined,
    extraHeaders: Record<string, string | undefined>
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serializePayload(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        token = await this.resolveToken();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined) {
            headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
        if (response.ok) {
          return response;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, token === undefined ? [] : [token]),
          response.status,
          parseBody(text, false)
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
        throw this.redactError(error, token);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.redactError(lastError, undefined);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Re-throw an error with any bearer material scrubbed from its message. */
  private redactError(error: unknown, token: string | undefined): Error {
    const secrets = token === undefined ? [] : [token];
    if (error instanceof Error) {
      const message = redactSecrets(error.message, secrets);
      if (message === error.message) {
        return error;
      }
      const copy = new Error(message);
      copy.name = error.name;
      return copy;
    }
    return new Error("Request failed");
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
