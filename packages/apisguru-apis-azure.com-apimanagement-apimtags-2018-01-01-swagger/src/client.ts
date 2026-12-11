/**
 * Zero-dependency TypeScript SDK for the Azure API Management **Tag** service
 * (`apisguru-apis-azure.com-apimanagement-apimtags-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value (base URL, path parameter, query value, header value,
 * body key) is validated before it can reach the network, and secrets are
 * redacted from every error, so hostile input is refused or neutralised
 * instead of being smuggled into a request or echoed back.
 */

import { TokenGate, redactDeep, redactText } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const API_PATH = `${SERVICE_BASE}/apis/{apiId}`;
const OP_PATH = `${API_PATH}/operations/{operationId}`;
const PRODUCT_PATH = `${SERVICE_BASE}/products/{productId}`;
const TAG_PATH = `${SERVICE_BASE}/tags/{tagId}`;

const OP_TAGS = `${OP_PATH}/tags`;
const OP_TAG = `${OP_TAGS}/{tagId}`;
const API_TAGS = `${API_PATH}/tags`;
const API_TAG = `${API_TAGS}/{tagId}`;
const API_TAG_DESCS = `${API_PATH}/tagDescriptions`;
const API_TAG_DESC = `${API_TAG_DESCS}/{tagId}`;
const PRODUCT_TAGS = `${PRODUCT_PATH}/tags`;
const PRODUCT_TAG = `${PRODUCT_TAGS}/{tagId}`;
const SERVICE_TAGS = `${SERVICE_BASE}/tags`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OP_TAGS, operationId: "Tag_ListByOperation" },
  { method: "DELETE", path: OP_TAG, operationId: "Tag_DetachFromOperation" },
  { method: "GET", path: OP_TAG, operationId: "Tag_GetByOperation" },
  { method: "HEAD", path: OP_TAG, operationId: "Tag_GetEntityStateByOperation" },
  { method: "PUT", path: OP_TAG, operationId: "Tag_AssignToOperation" },
  { method: "GET", path: `${API_PATH}/operationsByTags`, operationId: "Operation_ListByTags" },
  { method: "GET", path: API_TAG_DESCS, operationId: "TagDescription_ListByApi" },
  { method: "DELETE", path: API_TAG_DESC, operationId: "TagDescription_Delete" },
  { method: "GET", path: API_TAG_DESC, operationId: "TagDescription_Get" },
  { method: "HEAD", path: API_TAG_DESC, operationId: "TagDescription_GetEntityState" },
  { method: "PUT", path: API_TAG_DESC, operationId: "TagDescription_CreateOrUpdate" },
  { method: "GET", path: API_TAGS, operationId: "Tag_ListByApi" },
  { method: "DELETE", path: API_TAG, operationId: "Tag_DetachFromApi" },
  { method: "GET", path: API_TAG, operationId: "Tag_GetByApi" },
  { method: "HEAD", path: API_TAG, operationId: "Tag_GetEntityStateByApi" },
  { method: "PUT", path: API_TAG, operationId: "Tag_AssignToApi" },
  { method: "GET", path: PRODUCT_TAGS, operationId: "Tag_ListByProduct" },
  { method: "DELETE", path: PRODUCT_TAG, operationId: "Tag_DetachFromProduct" },
  { method: "GET", path: PRODUCT_TAG, operationId: "Tag_GetByProduct" },
  { method: "HEAD", path: PRODUCT_TAG, operationId: "Tag_GetEntityStateByProduct" },
  { method: "PUT", path: PRODUCT_TAG, operationId: "Tag_AssignToProduct" },
  { method: "GET", path: SERVICE_TAGS, operationId: "Tag_ListByService" },
  { method: "DELETE", path: TAG_PATH, operationId: "Tag_Delete" },
  { method: "GET", path: TAG_PATH, operationId: "Tag_Get" },
  { method: "HEAD", path: TAG_PATH, operationId: "Tag_GetEntityState" },
  { method: "PATCH", path: TAG_PATH, operationId: "Tag_Update" },
  { method: "PUT", path: TAG_PATH, operationId: "Tag_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** The Resource definition shared by every API Management entity. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Tag contract properties. */
export interface TagContractProperties {
  readonly displayName: string;
}

/** Tag Contract details. */
export interface TagContract extends ResourceContract {
  readonly properties?: TagContractProperties;
}

/** Paged Tag list representation. */
export interface TagCollection {
  readonly nextLink?: string;
  readonly value?: readonly TagContract[];
}

/** Parameters supplied to Create/Update Tag operations. */
export interface TagCreateUpdateParameters {
  readonly properties?: TagContractProperties;
}

/** Parameters supplied to the Create TagDescription operation. */
export interface TagDescriptionBaseProperties {
  readonly description?: string;
  readonly externalDocsDescription?: string;
  readonly externalDocsUrl?: string;
}

/** TagDescription contract Properties. */
export interface TagDescriptionContractProperties extends TagDescriptionBaseProperties {
  readonly displayName?: string;
}

/** Contract details of a tag description. */
export interface TagDescriptionContract extends ResourceContract {
  readonly properties?: TagDescriptionContractProperties;
}

/** Paged TagDescription list representation. */
export interface TagDescriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly TagDescriptionContract[];
}

/** Parameters supplied to the Create TagDescription operation. */
export interface TagDescriptionCreateParameters {
  readonly properties?: TagDescriptionBaseProperties;
}

/** Product profile as embedded in a tag resource. */
export interface TagProductContract {
  readonly id?: string;
  readonly name: string;
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly state?: "notPublished" | "published";
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** API entity as embedded in a tag resource. */
export interface TagApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly path?: string;
  readonly protocols?: readonly string[];
  readonly serviceUrl?: string;
  readonly apiRevision?: string;
  readonly apiRevisionDescription?: string;
  readonly apiVersion?: string;
  readonly apiVersionDescription?: string;
  readonly apiVersionSetId?: string;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly type?: "http" | "soap";
}

/** Operation entity as embedded in a tag resource. */
export interface TagOperationContract {
  readonly id?: string;
  readonly apiName?: string;
  readonly apiRevision?: string;
  readonly apiVersion?: string;
  readonly description?: string;
  readonly method?: string;
  readonly name?: string;
  readonly urlTemplate?: string;
}

/** Contract defining the Tag property in the Tag Resource Contract. */
export interface TagResourceTag {
  readonly id?: string;
  readonly name?: string;
}

/** TagResource contract properties. */
export interface TagResourceContract {
  readonly tag: TagResourceTag;
  readonly api?: TagApiContract;
  readonly operation?: TagOperationContract;
  readonly product?: TagProductContract;
}

/** Paged TagResource list representation. */
export interface TagResourceCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly TagResourceContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the API-scoped routes. */
export interface ApiParams extends ServiceParams {
  readonly apiId: string;
}

/** Parameters for the operation-scoped routes. */
export interface OperationParams extends ApiParams {
  readonly operationId: string;
}

/** Parameters for the product-scoped routes. */
export interface ProductParams extends ServiceParams {
  readonly productId: string;
}

/** Parameters for the service-level tag routes. */
export interface TagParams extends ServiceParams {
  readonly tagId: string;
}

/** Parameters for a tag attached to an operation. */
export interface OperationTagParams extends OperationParams {
  readonly tagId: string;
}

/** Parameters for a tag attached to an API. */
export interface ApiTagParams extends ApiParams {
  readonly tagId: string;
}

/** Parameters for a tag description of an API. */
export interface ApiTagDescriptionParams extends ApiParams {
  readonly tagId: string;
}

/** Parameters for a tag attached to a product. */
export interface ProductTagParams extends ProductParams {
  readonly tagId: string;
}

/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** OData paging parameters accepted by {@link OrchidClient.operationListByTags}. */
export interface OperationByTagsListOptions extends ListOptions {
  readonly tags?: string;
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
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

/** Header names a caller may never override through `headers`. */
const RESERVED_HEADERS = new Set(["authorization", "host", "content-length", "transfer-encoding", "connection"]);
/** Path keys that must be numeric Azure subscription ids. */
const SUBSCRIPTION_KEYS = new Set(["subscriptionId"]);
/** Path keys that carry an ETag / version style identifier. */
const ETAG_KEYS = new Set(["operationId"]);
/** Query keys that must be plain integers. */
const INTEGER_QUERY_KEYS = new Set(["$top", "$skip"]);

const SUBSCRIPTION_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const RESOURCE_GROUP_RE = /^[0-9a-zA-Z._()-]{1,90}$/;
const SERVICE_NAME_RE = /^[a-zA-Z](?:[a-zA-Z0-9-]{0,48}[a-zA-Z0-9])?$/;
const SEGMENT_RE = /^[\w. -]{1,256}$/;
const ETAG_VALUE_RE = /^[\w.:/*+-]{1,256}$/;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;
const MAX_QUERY_LENGTH = 4096;
const MAX_BODY_DEPTH = 16;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
// Linear scan with no backtracking, so a hostile value cannot blow up.
const DOT_SEQUENCE_RE = /[.\u2024\u3002\uff0e]{2,}/;

type ResponseType = "json" | "text" | "empty";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly responseType?: ResponseType;
  readonly options: RequestOptions;
}

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_RE.test(value)) {
    throw new Error("Invalid control or CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(key: string, value: PathValue): string {
  const raw = String(value);
  if (CONTROL_RE.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  if (decoded !== raw || /[/\\]/.test(decoded) || DOT_SEQUENCE_RE.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  if (SUBSCRIPTION_KEYS.has(key)) {
    if (!SUBSCRIPTION_RE.test(decoded)) {
      throw new Error(`Invalid path parameter format: ${key}`);
    }
  } else if (key === "resourceGroupName") {
    if (!RESOURCE_GROUP_RE.test(decoded)) {
      throw new Error(`Invalid path parameter format: ${key}`);
    }
  } else if (key === "serviceName") {
    if (!SERVICE_NAME_RE.test(decoded)) {
      throw new Error(`Invalid path parameter format: ${key}`);
    }
  } else if (ETAG_KEYS.has(key)) {
    if (!ETAG_VALUE_RE.test(decoded)) {
      throw new Error(`Invalid path parameter format: ${key}`);
    }
  } else if (!SEGMENT_RE.test(decoded)) {
    throw new Error(`Invalid path parameter format: ${key}`);
  }
  return encodeURIComponent(decoded);
}

function sanitizeQuery(key: string, value: QueryValue): string {
  const text = String(value);
  if (text.length > MAX_QUERY_LENGTH || CONTROL_RE.test(text)) {
    throw new Error(`Unsafe query parameter: ${key}`);
  }
  if (INTEGER_QUERY_KEYS.has(key) && !/^\d{1,9}$/.test(text)) {
    throw new Error(`Invalid query parameter format: ${key}`);
  }
  return text;
}

function assertSafeStructure(body: unknown): void {
  if (body === null || typeof body !== "object") {
    return;
  }
  const queue: { value: unknown; depth: number }[] = [{ value: body, depth: 0 }];
  while (queue.length > 0) {
    const current = queue.pop();
    if (!current) {
      break;
    }
    if (current.depth > MAX_BODY_DEPTH) {
      throw new Error("Request body nesting too deep");
    }
    const value = current.value;
    if (Array.isArray(value)) {
      for (const item of value) {
        queue.push({ value: item, depth: current.depth + 1 });
      }
      continue;
    }
    if (typeof value !== "object") {
      continue;
    }
    for (const key of Object.getOwnPropertyNames(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Unsafe object key in request body: ${key}`);
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (descriptor && "value" in descriptor) {
        queue.push({ value: descriptor.value, depth: current.depth + 1 });
      }
    }
  }
}

function isIpLiteral(hostname: string): boolean {
  const bare = hostname.replace(/^\[/, "").replace(/\]$/, "");
  if (bare.includes(":")) {
    return true;
  }
  const parts = bare.split(".");
  if (parts.length !== 4) {
    return false;
  }
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

function sanitizeBaseUrl(raw: string): URL {
  let base: URL;
  try {
    base = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Credentials are not allowed in the base URL");
  }
  if (base.search !== "" || base.hash !== "") {
    throw new Error("Query strings and fragments are not allowed in the base URL");
  }
  const host = base.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || isIpLiteral(host) || host.startsWith("0x")) {
    throw new Error("Blocked base URL host (SSRF)");
  }
  return base;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number, responseType: ResponseType): unknown {
  if (responseType === "empty" || text.length === 0) {
    return undefined;
  }
  if (responseType === "text") {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function apiPathParams(params: ApiParams): Record<string, PathValue> {
  return { ...servicePathParams(params), apiId: params.apiId };
}

function operationPathParams(params: OperationParams): Record<string, PathValue> {
  return { ...apiPathParams(params), operationId: params.operationId };
}

function productPathParams(params: ProductParams): Record<string, PathValue> {
  return { ...servicePathParams(params), productId: params.productId };
}

function tagPathParams(params: TagParams): Record<string, PathValue> {
  return { ...servicePathParams(params), tagId: params.tagId };
}

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

/**
 * Typed client for the Azure API Management Tag service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const tags = await client.tagListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly gate: TokenGate | null;
  private lastToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.gate = typeof options.accessToken === "function" ? new TokenGate(options.accessToken) : null;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = sanitizeBaseUrl(this.baseUrl);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = Object.prototype.hasOwnProperty.call(pathParams, key) ? pathParams[key] : undefined;
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    if (resolved.includes("..") || resolved.includes("\\") || CONTROL_RE.test(resolved)) {
      throw new Error("Unsafe path template");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.getOwnPropertyNames(query)) {
      const value = query[key];
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQuery(key, value));
      }
    }
    return url;
  }

  /** `GET .../operations/{operationId}/tags` — lists all tags associated with the operation. */
  async tagListByOperation(
    params: OperationParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.request<TagCollection>("GET", OP_TAGS, {
      pathParams: operationPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../operations/{operationId}/tags/{tagId}` — detaches the tag from the operation. */
  async tagDetachFromOperation(
    params: OperationTagParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", OP_TAG, {
      pathParams: { ...operationPathParams(params), tagId: params.tagId },
      headers: { "If-Match": ifMatch },
      responseType: "empty",
      options,
    });
  }

  /** `GET .../operations/{operationId}/tags/{tagId}` — gets the tag associated with the operation. */
  async tagGetByOperation(params: OperationTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.request<TagContract>("GET", OP_TAG, {
      pathParams: { ...operationPathParams(params), tagId: params.tagId },
      options,
    });
  }

  /** `HEAD .../operations/{operationId}/tags/{tagId}` — entity state version of the operation tag. */
  async tagGetEntityStateByOperation(params: OperationTagParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("HEAD", OP_TAG, {
      pathParams: { ...operationPathParams(params), tagId: params.tagId },
      responseType: "empty",
      options,
    });
  }

  /** `PUT .../operations/{operationId}/tags/{tagId}` — assigns a tag to the operation. */
  async tagAssignToOperation(
    params: OperationTagParams,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.request<TagContract>("PUT", OP_TAG, {
      pathParams: { ...operationPathParams(params), tagId: params.tagId },
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../apis/{apiId}/operationsByTags` — lists operations associated with tags. */
  async operationListByTags(
    params: ApiParams,
    list: OperationByTagsListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagResourceCollection> {
    return this.request<TagResourceCollection>("GET", `${API_PATH}/operationsByTags`, {
      pathParams: apiPathParams(params),
      query: { ...listQuery(list), tags: list.tags },
      options,
    });
  }

  /** `GET .../apis/{apiId}/tagDescriptions` — lists all tag descriptions in scope of the API. */
  async tagDescriptionListByApi(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagDescriptionCollection> {
    return this.request<TagDescriptionCollection>("GET", API_TAG_DESCS, {
      pathParams: apiPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../apis/{apiId}/tagDescriptions/{tagId}` — deletes a tag description for the API. */
  async tagDescriptionDelete(
    params: ApiTagDescriptionParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", API_TAG_DESC, {
      pathParams: { ...apiPathParams(params), tagId: params.tagId },
      headers: { "If-Match": ifMatch },
      responseType: "empty",
      options,
    });
  }

  /** `GET .../apis/{apiId}/tagDescriptions/{tagId}` — gets a tag description of the API. */
  async tagDescriptionGet(
    params: ApiTagDescriptionParams,
    options: RequestOptions = {}
  ): Promise<TagDescriptionContract> {
    return this.request<TagDescriptionContract>("GET", API_TAG_DESC, {
      pathParams: { ...apiPathParams(params), tagId: params.tagId },
      options,
    });
  }

  /** `HEAD .../apis/{apiId}/tagDescriptions/{tagId}` — entity state version of the tag description. */
  async tagDescriptionGetEntityState(
    params: ApiTagDescriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("HEAD", API_TAG_DESC, {
      pathParams: { ...apiPathParams(params), tagId: params.tagId },
      responseType: "empty",
      options,
    });
  }

  /** `PUT .../apis/{apiId}/tagDescriptions/{tagId}` — creates or updates a tag description. */
  async tagDescriptionCreateOrUpdate(
    params: ApiTagDescriptionParams,
    body: TagDescriptionCreateParameters,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<TagDescriptionContract> {
    return this.request<TagDescriptionContract>("PUT", API_TAG_DESC, {
      pathParams: { ...apiPathParams(params), tagId: params.tagId },
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `GET .../apis/{apiId}/tags` — lists all tags associated with the API. */
  async tagListByApi(params: ApiParams, list: ListOptions = {}, options: RequestOptions = {}): Promise<TagCollection> {
    return this.request<TagCollection>("GET", API_TAGS, {
      pathParams: apiPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../apis/{apiId}/tags/{tagId}` — detaches the tag from the API. */
  async tagDetachFromApi(params: ApiTagParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", API_TAG, {
      pathParams: { ...apiPathParams(params), tagId: params.tagId },
      headers: { "If-Match": ifMatch },
      responseType: "empty",
      options,
    });
  }

  /** `GET .../apis/{apiId}/tags/{tagId}` — gets the tag associated with the API. */
  async tagGetByApi(params: ApiTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.request<TagContract>("GET", API_TAG, {
      pathParams: { ...apiPathParams(params), tagId: params.tagId },
      options,
    });
  }

  /** `HEAD .../apis/{apiId}/tags/{tagId}` — entity state version of the API tag. */
  async tagGetEntityStateByApi(params: ApiTagParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("HEAD", API_TAG, {
      pathParams: { ...apiPathParams(params), tagId: params.tagId },
      responseType: "empty",
      options,
    });
  }

  /** `PUT .../apis/{apiId}/tags/{tagId}` — assigns a tag to the API. */
  async tagAssignToApi(params: ApiTagParams, ifMatch?: string, options: RequestOptions = {}): Promise<TagContract> {
    return this.request<TagContract>("PUT", API_TAG, {
      pathParams: { ...apiPathParams(params), tagId: params.tagId },
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../products/{productId}/tags` — lists all tags associated with the product. */
  async tagListByProduct(
    params: ProductParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.request<TagCollection>("GET", PRODUCT_TAGS, {
      pathParams: productPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../products/{productId}/tags/{tagId}` — detaches the tag from the product. */
  async tagDetachFromProduct(
    params: ProductTagParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", PRODUCT_TAG, {
      pathParams: { ...productPathParams(params), tagId: params.tagId },
      headers: { "If-Match": ifMatch },
      responseType: "empty",
      options,
    });
  }

  /** `GET .../products/{productId}/tags/{tagId}` — gets the tag associated with the product. */
  async tagGetByProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.request<TagContract>("GET", PRODUCT_TAG, {
      pathParams: { ...productPathParams(params), tagId: params.tagId },
      options,
    });
  }

  /** `HEAD .../products/{productId}/tags/{tagId}` — entity state version of the product tag. */
  async tagGetEntityStateByProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("HEAD", PRODUCT_TAG, {
      pathParams: { ...productPathParams(params), tagId: params.tagId },
      responseType: "empty",
      options,
    });
  }

  /** `PUT .../products/{productId}/tags/{tagId}` — assigns a tag to the product. */
  async tagAssignToProduct(
    params: ProductTagParams,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.request<TagContract>("PUT", PRODUCT_TAG, {
      pathParams: { ...productPathParams(params), tagId: params.tagId },
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../service/{serviceName}/tags` — lists the tags defined within a service instance. */
  async tagListByService(
    params: ServiceParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.request<TagCollection>("GET", SERVICE_TAGS, {
      pathParams: servicePathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../tags/{tagId}` — deletes a specific tag of the service instance. */
  async tagDelete(params: TagParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", TAG_PATH, {
      pathParams: tagPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "empty",
      options,
    });
  }

  /** `GET .../tags/{tagId}` — gets the details of the tag specified by its identifier. */
  async tagGet(params: TagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.request<TagContract>("GET", TAG_PATH, {
      pathParams: tagPathParams(params),
      options,
    });
  }

  /** `HEAD .../tags/{tagId}` — entity state version of the tag. */
  async tagGetEntityState(params: TagParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("HEAD", TAG_PATH, {
      pathParams: tagPathParams(params),
      responseType: "empty",
      options,
    });
  }

  /** `PATCH .../tags/{tagId}` — updates the details of the tag. */
  async tagUpdate(
    params: TagParams,
    body: TagCreateUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", TAG_PATH, {
      pathParams: tagPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      responseType: "empty",
      options,
    });
  }

  /** `PUT .../tags/{tagId}` — creates or updates a tag. */
  async tagCreateOrUpdate(
    params: TagParams,
    body: TagCreateUpdateParameters,
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.request<TagContract>("PUT", TAG_PATH, {
      pathParams: tagPathParams(params),
      body,
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.gate) {
      const token = await this.gate.current();
      this.lastToken = token;
      return token;
    }
    if (typeof this.accessToken === "function") {
      const token = await this.accessToken();
      this.lastToken = token;
      return token;
    }
    this.lastToken = this.accessToken;
    return this.accessToken;
  }

  private redact(message: string): string {
    return redactText(message, this.lastToken);
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const responseType: ResponseType = config.responseType ?? "json";
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    if (config.body !== undefined) {
      assertSafeStructure(config.body);
    }
    const abortedError = (): Error => new Error(this.redact(`Request aborted: ${method} ${pathTemplate}`));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      // A caller abort is terminal: never retry a request nobody is waiting for.
      if (options.signal?.aborted) {
        throw abortedError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (RESERVED_HEADERS.has(key.toLowerCase())) {
            throw new Error(`Reserved header cannot be overridden: ${key}`);
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", responseType === "json" ? JSON_CONTENT_TYPE : "*/*");
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status, responseType);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        if (response.status === 401) {
          this.gate?.invalidate();
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${pathTemplate}`),
          response.status,
          redactDeep(parsed, this.lastToken)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw abortedError();
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          error.message = this.redact(error.message);
          throw error;
        }
        throw new Error(this.redact(`Request failed: ${method} ${pathTemplate}`));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      lastError.message = this.redact(lastError.message);
      throw lastError;
    }
    throw new Error(this.redact(`Request failed: ${method} ${pathTemplate}`));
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
