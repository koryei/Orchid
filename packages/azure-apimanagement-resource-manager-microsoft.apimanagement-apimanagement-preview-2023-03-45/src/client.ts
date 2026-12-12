/**
 * Zero-dependency TypeScript SDK for the Azure API Management product API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Caller-controlled values pass through the hardened guards below before they
 * can influence a request: path segments, query keys, header names/values and
 * JSON bodies are all validated.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PP = `${P}/products/{productId}`;

/** Route tuple: `METHOD pathBelowScope operationId`. */
type Route = readonly [string, string, string];

/** Operations rooted at the service: `P/<path>`. */
const SERVICE_ROUTES: readonly Route[] = [["GET", "products", "Product_ListByService"]];

/** Operations rooted at a product: `PP[/<path>]`. */
const PRODUCT_ROUTES: readonly Route[] = [
  ["HEAD", "", "Product_GetEntityTag"],
  ["GET", "", "Product_Get"],
  ["PUT", "", "Product_CreateOrUpdate"],
  ["PATCH", "", "Product_Update"],
  ["DELETE", "", "Product_Delete"],
  ["GET", "apis", "ProductApi_ListByProduct"],
  ["HEAD", "apis/{apiId}", "ProductApi_CheckEntityExists"],
  ["PUT", "apis/{apiId}", "ProductApi_CreateOrUpdate"],
  ["DELETE", "apis/{apiId}", "ProductApi_Delete"],
  ["GET", "groups", "ProductGroup_ListByProduct"],
  ["HEAD", "groups/{groupId}", "ProductGroup_CheckEntityExists"],
  ["PUT", "groups/{groupId}", "ProductGroup_CreateOrUpdate"],
  ["DELETE", "groups/{groupId}", "ProductGroup_Delete"],
  ["GET", "subscriptions", "ProductSubscriptions_List"],
  ["GET", "policies", "ProductPolicy_ListByProduct"],
  ["HEAD", "policies/{policyId}", "ProductPolicy_GetEntityTag"],
  ["GET", "policies/{policyId}", "ProductPolicy_Get"],
  ["PUT", "policies/{policyId}", "ProductPolicy_CreateOrUpdate"],
  ["DELETE", "policies/{policyId}", "ProductPolicy_Delete"],
  ["GET", "tags", "Tag_ListByProduct"],
  ["HEAD", "tags/{tagId}", "Tag_GetEntityStateByProduct"],
  ["GET", "tags/{tagId}", "Tag_GetByProduct"],
  ["PUT", "tags/{tagId}", "Tag_AssignToProduct"],
  ["DELETE", "tags/{tagId}", "Tag_DetachFromProduct"],
  ["HEAD", "wikis/default", "ProductWiki_GetEntityTag"],
  ["GET", "wikis/default", "ProductWiki_Get"],
  ["PUT", "wikis/default", "ProductWiki_CreateOrUpdate"],
  ["PATCH", "wikis/default", "ProductWiki_Update"],
  ["DELETE", "wikis/default", "ProductWiki_Delete"],
  ["GET", "wikis", "ProductWikis_list"],
  ["GET", "apiLinks", "ProductApiLink_ListByProduct"],
  ["GET", "apiLinks/{apiLinkId}", "ProductApiLink_Get"],
  ["PUT", "apiLinks/{apiLinkId}", "ProductApiLink_CreateOrUpdate"],
  ["DELETE", "apiLinks/{apiLinkId}", "ProductApiLink_Delete"],
  ["GET", "groupLinks", "ProductGroupLink_ListByProduct"],
  ["GET", "groupLinks/{groupLinkId}", "ProductGroupLink_Get"],
  ["PUT", "groupLinks/{groupLinkId}", "ProductGroupLink_CreateOrUpdate"],
  ["DELETE", "groupLinks/{groupLinkId}", "ProductGroupLink_Delete"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ...SERVICE_ROUTES.map(([method, path, operationId]) => ({ method, path: `${P}/${path}`, operationId })),
  ...PRODUCT_ROUTES.map(([method, path, operationId]) => ({
    method,
    path: path ? `${PP}/${path}` : PP,
    operationId,
  })),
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
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  accessTokenProvider?: () => Promise<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Extra header map; `undefined` values are skipped. */
type HeaderMap = Record<string, string | undefined>;
type O = RequestOptions;
type J = JsonObject;
type PG = PagedCollection;
type ET = EntityTagResult;
type Q = Record<string, QueryValue>;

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
const RETRYABLE = new Set([429, 502, 503, 504]);
const FORBIDDEN_HEADERS = new Set([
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
const UNSAFE_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Reject CR/LF and control characters in anything sent as a header value. */
function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Control character in header value");
  }
  return value;
}

/** Validate a header name so it cannot smuggle a second header. */
function headerName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header name: ${name.toLowerCase()}`);
  }
  return name;
}

/** Validate one path parameter, then percent-encode it. */
function segment(value: string): string {
  if (!value) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.length > 256) {
    throw new Error("Path parameter exceeds the maximum length");
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error("Path parameter contains malformed percent-encoding");
  }
  for (const candidate of [value, decoded]) {
    if (CONTROL.test(candidate)) {
      throw new Error("Path parameter contains control characters");
    }
    if (/[/\\]/.test(candidate) || /(^|[/\\.])\.\.($|[/\\.])/.test(candidate)) {
      throw new Error("Path parameter must not contain separators or traversal");
    }
  }
  return encodeURIComponent(value);
}

/** Iterative payload guard: prototype pollution, node count and nesting depth. */
function assertPayload(value: unknown): void {
  const stack: [unknown, number][] = [[value, 0]];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const [current, depth] = entry;
    if (depth > 32) {
      throw new Error("Payload exceeds the maximum nesting depth");
    }
    nodes += 1;
    if (nodes > 50_000) {
      throw new Error("Payload has too many nodes");
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    for (const key of Object.keys(current)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Prototype pollution attempt detected: ${key}`);
      }
      stack.push([(current as Record<string, unknown>)[key], depth + 1]);
    }
  }
}

/** Serialise a payload after the guards pass. */
function serialize(body: J): string {
  assertPayload(body);
  const text = JSON.stringify(body);
  if (text === undefined) {
    throw new Error("Payload not serialisable");
  }
  if (text.length > 4_194_304) {
    throw new Error("Payload exceeds the maximum size");
  }
  return text;
}

/** Redact bearer material from anything that can reach an error message. */
function redact(message: string, token?: string): string {
  const out = token ? message.split(token).join("[redacted]") : message;
  return out.replace(/Bearer\s+[^\s,;"']+/gi, "Bearer [redacted]");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (!text) {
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
  private token: string | undefined;
  private readonly provider: (() => Promise<string>) | undefined;
  private pending: Promise<string> | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.accessToken;
    this.provider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Drop the cached bearer token so the next request refreshes it. */
  invalidateToken(): void {
    this.token = undefined;
  }

  /** Resolve the bearer token, sharing one in-flight refresh between callers. */
  async resolveToken(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.token === undefined ? undefined : headerValue(this.token);
    }
    if (this.token !== undefined) {
      return headerValue(this.token);
    }
    if (this.pending === undefined) {
      this.pending = this.provider()
        .then((value) => {
          this.token = value;
          return value;
        })
        .finally(() => {
          this.pending = undefined;
        });
    }
    return headerValue(await this.pending);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Q): URL {
    if (!path) {
      throw new Error("Path must not be empty");
    }
    if (CONTROL.test(path)) {
      throw new Error("Path contains control characters");
    }
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Base URL must not embed credentials");
    }
    if (base.search || base.hash) {
      throw new Error("Base URL must not contain a query or fragment");
    }
    const rel = path.startsWith("/") ? path : `/${path}`;
    if (rel.startsWith("//")) {
      throw new Error("Path must not be protocol-relative");
    }
    for (const part of rel.split("/")) {
      const l = part.toLowerCase();
      if (part === "." || part === ".." || l === "%2e" || l === "%2e%2e" || l === ".%2e") {
        throw new Error("Path must not contain traversal segments");
      }
    }
    const url = new URL(`${this.baseUrl.replace(/\/$/, "")}${rel}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = base.pathname.replace(/\/$/, "");
    if (basePath && !url.pathname.startsWith(basePath)) {
      throw new Error("URL path escaped the configured base path (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (!/^[A-Za-z0-9_$.-]+$/.test(key)) {
        throw new Error("Invalid query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Service-scope path prefix with every parameter encoded. */
  private sp(s: ServiceScope): string {
    return `/subscriptions/${segment(s.subscriptionId)}/resourceGroups/${segment(s.resourceGroupName)}/providers/Microsoft.ApiManagement/service/${segment(s.serviceName)}`;
  }

  private pp(s: ProductScope): string {
    return `${this.sp(s)}/products/${segment(s.productId)}`;
  }

  private cp(s: ChildScope, c: string): string {
    return `${this.pp(s)}/${c}/${segment(s.childId)}`;
  }

  private lq(p: ListParams): Q {
    return { $filter: p.filter, $top: p.top, $skip: p.skip, tags: p.tags, expandGroups: p.expandGroups };
  }

  private async g<T>(path: string, query: Q, o: O): Promise<T> {
    return this.rq<T>("GET", path, query, o);
  }

  private async u<T>(path: string, o: O, body?: J, ifMatch?: string): Promise<T> {
    return this.rq<T>("PUT", path, {}, o, body, { "If-Match": ifMatch });
  }

  private async pt<T>(path: string, o: O, body: J, ifMatch: string): Promise<T> {
    return this.rq<T>("PATCH", path, {}, o, body, { "If-Match": ifMatch });
  }

  private async d(path: string, o: O, ifMatch: string, query: Q = {}): Promise<void> {
    return this.rq<void>("DELETE", path, query, o, undefined, { "If-Match": ifMatch });
  }

  private async h(path: string, o: O): Promise<ET> {
    const r = await this.sd("HEAD", path, {}, o, undefined, {});
    return { exists: r.status === 200 || r.status === 204, etag: r.headers.get("ETag"), status: r.status };
  }

  /** `GET /products` */
  async listProducts(s: ServiceScope, p: ListParams = {}, o: O = {}): Promise<PG> {
    return this.g(`${this.sp(s)}/products`, this.lq(p), o);
  }
  /** `HEAD /products/{productId}` */
  async getProductEntityTag(s: ProductScope, o: O = {}): Promise<ET> {
    return this.h(this.pp(s), o);
  }
  /** `GET /products/{productId}` */
  async getProduct(s: ProductScope, o: O = {}): Promise<J> {
    return this.g(this.pp(s), {}, o);
  }
  /** `PUT /products/{productId}` */
  async createOrUpdateProduct(s: ProductScope, body: J, p: { ifMatch?: string } = {}, o: O = {}): Promise<J> {
    return this.u(this.pp(s), o, body, p.ifMatch);
  }
  /** `PATCH /products/{productId}` */
  async updateProduct(s: ProductScope, body: J, p: { ifMatch: string }, o: O = {}): Promise<J> {
    return this.pt(this.pp(s), o, body, p.ifMatch);
  }
  /** `DELETE /products/{productId}` */
  async deleteProduct(
    s: ProductScope,
    p: { ifMatch: string; deleteSubscriptions?: boolean },
    o: O = {}
  ): Promise<void> {
    await this.d(this.pp(s), o, p.ifMatch, { deleteSubscriptions: p.deleteSubscriptions });
  }
  /** `GET /products/{productId}/apis` */
  async listProductApis(s: ProductScope, p: ListParams = {}, o: O = {}): Promise<PG> {
    return this.g(`${this.pp(s)}/apis`, this.lq(p), o);
  }
  /** `HEAD /products/{productId}/apis/{apiId}` */
  async checkProductApiExists(s: ChildScope, o: O = {}): Promise<ET> {
    return this.h(this.cp(s, "apis"), o);
  }
  /** `PUT /products/{productId}/apis/{apiId}` */
  async addApiToProduct(s: ChildScope, o: O = {}): Promise<J> {
    return this.u(this.cp(s, "apis"), o);
  }
  /** `DELETE /products/{productId}/apis/{apiId}` */
  async removeApiFromProduct(s: ChildScope, o: O = {}): Promise<void> {
    await this.d(this.cp(s, "apis"), o, "");
  }
  /** `GET /products/{productId}/groups` */
  async listProductGroups(s: ProductScope, p: ListParams = {}, o: O = {}): Promise<PG> {
    return this.g(`${this.pp(s)}/groups`, this.lq(p), o);
  }
  /** `HEAD /products/{productId}/groups/{groupId}` */
  async checkProductGroupExists(s: ChildScope, o: O = {}): Promise<ET> {
    return this.h(this.cp(s, "groups"), o);
  }
  /** `PUT /products/{productId}/groups/{groupId}` */
  async addGroupToProduct(s: ChildScope, o: O = {}): Promise<J> {
    return this.u(this.cp(s, "groups"), o);
  }
  /** `DELETE /products/{productId}/groups/{groupId}` */
  async removeGroupFromProduct(s: ChildScope, o: O = {}): Promise<void> {
    await this.d(this.cp(s, "groups"), o, "");
  }
  /** `GET /products/{productId}/subscriptions` */
  async listProductSubscriptions(s: ProductScope, p: ListParams = {}, o: O = {}): Promise<PG> {
    return this.g(`${this.pp(s)}/subscriptions`, this.lq(p), o);
  }
  /** `GET /products/{productId}/policies` */
  async listProductPolicies(s: ProductScope, o: O = {}): Promise<PG> {
    return this.g(`${this.pp(s)}/policies`, {}, o);
  }
  /** `HEAD /products/{productId}/policies/{policyId}` */
  async getProductPolicyEntityTag(s: ChildScope, o: O = {}): Promise<ET> {
    return this.h(this.cp(s, "policies"), o);
  }
  /** `GET /products/{productId}/policies/{policyId}` */
  async getProductPolicy(s: ChildScope, p: { format?: string } = {}, o: O = {}): Promise<J> {
    return this.g(this.cp(s, "policies"), { format: p.format }, o);
  }
  /** `PUT /products/{productId}/policies/{policyId}` */
  async createOrUpdateProductPolicy(s: ChildScope, body: J, p: { ifMatch?: string } = {}, o: O = {}): Promise<J> {
    return this.u(this.cp(s, "policies"), o, body, p.ifMatch);
  }
  /** `DELETE /products/{productId}/policies/{policyId}` */
  async deleteProductPolicy(s: ChildScope, p: { ifMatch: string }, o: O = {}): Promise<void> {
    await this.d(this.cp(s, "policies"), o, p.ifMatch);
  }
  /** `GET /products/{productId}/tags` */
  async listProductTags(s: ProductScope, p: ListParams = {}, o: O = {}): Promise<PG> {
    return this.g(`${this.pp(s)}/tags`, this.lq(p), o);
  }
  /** `HEAD /products/{productId}/tags/{tagId}` */
  async getProductTagEntityState(s: ChildScope, o: O = {}): Promise<ET> {
    return this.h(this.cp(s, "tags"), o);
  }
  /** `GET /products/{productId}/tags/{tagId}` */
  async getProductTag(s: ChildScope, o: O = {}): Promise<J> {
    return this.g(this.cp(s, "tags"), {}, o);
  }
  /** `PUT /products/{productId}/tags/{tagId}` */
  async assignTagToProduct(s: ChildScope, o: O = {}): Promise<J> {
    return this.u(this.cp(s, "tags"), o);
  }
  /** `DELETE /products/{productId}/tags/{tagId}` */
  async detachTagFromProduct(s: ChildScope, o: O = {}): Promise<void> {
    await this.d(this.cp(s, "tags"), o, "");
  }
  /** `HEAD /products/{productId}/wikis/default` */
  async getProductWikiEntityTag(s: ProductScope, o: O = {}): Promise<ET> {
    return this.h(`${this.pp(s)}/wikis/default`, o);
  }
  /** `GET /products/{productId}/wikis/default` */
  async getProductWiki(s: ProductScope, o: O = {}): Promise<J> {
    return this.g(`${this.pp(s)}/wikis/default`, {}, o);
  }
  /** `PUT /products/{productId}/wikis/default` */
  async createOrUpdateProductWiki(s: ProductScope, body: J, p: { ifMatch?: string } = {}, o: O = {}): Promise<J> {
    return this.u(`${this.pp(s)}/wikis/default`, o, body, p.ifMatch);
  }
  /** `PATCH /products/{productId}/wikis/default` */
  async updateProductWiki(s: ProductScope, body: J, p: { ifMatch: string }, o: O = {}): Promise<J> {
    return this.pt(`${this.pp(s)}/wikis/default`, o, body, p.ifMatch);
  }
  /** `DELETE /products/{productId}/wikis/default` */
  async deleteProductWiki(s: ProductScope, p: { ifMatch: string }, o: O = {}): Promise<void> {
    await this.d(`${this.pp(s)}/wikis/default`, o, p.ifMatch);
  }
  /** `GET /products/{productId}/wikis` */
  async listProductWikis(s: ProductScope, p: ListParams = {}, o: O = {}): Promise<PG> {
    return this.g(`${this.pp(s)}/wikis`, this.lq(p), o);
  }
  /** `GET /products/{productId}/apiLinks` */
  async listProductApiLinks(s: ProductScope, p: ListParams = {}, o: O = {}): Promise<PG> {
    return this.g(`${this.pp(s)}/apiLinks`, this.lq(p), o);
  }
  /** `GET /products/{productId}/apiLinks/{apiLinkId}` */
  async getProductApiLink(s: ChildScope, o: O = {}): Promise<J> {
    return this.g(this.cp(s, "apiLinks"), {}, o);
  }
  /** `PUT /products/{productId}/apiLinks/{apiLinkId}` */
  async createOrUpdateProductApiLink(s: ChildScope, body: J, o: O = {}): Promise<J> {
    return this.u(this.cp(s, "apiLinks"), o, body);
  }
  /** `DELETE /products/{productId}/apiLinks/{apiLinkId}` */
  async deleteProductApiLink(s: ChildScope, o: O = {}): Promise<void> {
    await this.d(this.cp(s, "apiLinks"), o, "");
  }
  /** `GET /products/{productId}/groupLinks` */
  async listProductGroupLinks(s: ProductScope, p: ListParams = {}, o: O = {}): Promise<PG> {
    return this.g(`${this.pp(s)}/groupLinks`, this.lq(p), o);
  }
  /** `GET /products/{productId}/groupLinks/{groupLinkId}` */
  async getProductGroupLink(s: ChildScope, o: O = {}): Promise<J> {
    return this.g(this.cp(s, "groupLinks"), {}, o);
  }
  /** `PUT /products/{productId}/groupLinks/{groupLinkId}` */
  async createOrUpdateProductGroupLink(s: ChildScope, body: J, o: O = {}): Promise<J> {
    return this.u(this.cp(s, "groupLinks"), o, body);
  }
  /** `DELETE /products/{productId}/groupLinks/{groupLinkId}` */
  async deleteProductGroupLink(s: ChildScope, o: O = {}): Promise<void> {
    await this.d(this.cp(s, "groupLinks"), o, "");
  }

  private async rq<T>(method: string, path: string, query: Q, o: O, body?: J, extra: HeaderMap = {}): Promise<T> {
    const response = await this.sd(method, path, query, o, body, extra);
    return parseBody(await response.text(), response.ok) as T;
  }

  private async sd(
    method: string,
    path: string,
    query: Q,
    o: O,
    body: J | undefined,
    extra: HeaderMap
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serialize(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      let token: string | undefined;
      try {
        token = await this.resolveToken();
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extra })) {
          if (value !== undefined) {
            headers.set(headerName(key), headerValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", `Bearer ${headerValue(token)}`);
        }
        if (payload) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
        if (response.ok) {
          return response;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Math.min(Number(response.headers.get("Retry-After") ?? "0") * 1000, 2_000);
          await sleep(retryAfter > 0 ? retryAfter : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, token),
          response.status,
          parseBody(await response.text(), false)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? redact(error.message, token) : "";
        throw error instanceof Error && message === error.message ? error : new Error(message || "Request failed");
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
