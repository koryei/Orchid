/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tags
 * REST API (2017-03-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface TagContractProperties {
  /** Tag name. */
  displayName: string;
}

export interface TagContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: TagContractProperties;
}

export interface TagCollection {
  /** Next page link if any. */
  nextLink?: string;
  /** Page values. */
  value?: TagContract[];
}

export interface TagDescriptionContractProperties {
  displayName?: string;
  description?: string;
  externalDocsDescription?: string;
  externalDocsUrl?: string;
}

export interface TagDescriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: TagDescriptionContractProperties;
}

export interface TagDescriptionCollection {
  nextLink?: string;
  value?: TagDescriptionContract[];
}

export interface TagResourceContract {
  properties?: {
    api?: { id?: string; name?: string; type?: string; properties?: unknown };
    operation?: { id?: string; name?: string; type?: string; properties?: unknown };
    product?: { id?: string; name?: string; type?: string; properties?: unknown };
    tag?: { id?: string; name?: string; type?: string; properties?: unknown };
  };
}

export interface TagResourceCollection {
  nextLink?: string;
  value?: TagResourceContract[];
}

export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}

export interface ErrorBodyContract {
  code?: string;
  message?: string;
  details?: ErrorFieldContract[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface ApiResult<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
}

export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface ApiScope extends ServiceScope {
  apiId: string;
}

export interface OperationScope extends ApiScope {
  operationId: string;
}

export interface ProductScope extends ServiceScope {
  productId: string;
}

export interface TagScope extends ServiceScope {
  tagId: string;
}

export interface ListQuery {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

export interface ConditionalQuery {
  ifMatch?: string;
}

export interface WithBody<TBody> {
  body: TBody;
}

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

const ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const OPERATION_TAGS_PATH = `${ROOT}/apis/{apiId}/operations/{operationId}/tags`;
export const OPERATION_TAG_PATH = `${OPERATION_TAGS_PATH}/{tagId}`;
export const OPERATIONS_BY_TAGS_PATH = `${ROOT}/apis/{apiId}/operationsByTags`;
export const API_TAG_DESCRIPTIONS_PATH = `${ROOT}/apis/{apiId}/tagDescriptions`;
export const API_TAG_DESCRIPTION_PATH = `${API_TAG_DESCRIPTIONS_PATH}/{tagId}`;
export const API_TAGS_PATH = `${ROOT}/apis/{apiId}/tags`;
export const API_TAG_PATH = `${API_TAGS_PATH}/{tagId}`;
export const PRODUCT_TAGS_PATH = `${ROOT}/products/{productId}/tags`;
export const PRODUCT_TAG_PATH = `${PRODUCT_TAGS_PATH}/{tagId}`;
export const TAGS_PATH = `${ROOT}/tags`;
export const TAG_PATH = `${TAGS_PATH}/{tagId}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: OPERATION_TAGS_PATH, operationId: "Tag_ListByOperation" },
  { method: "DELETE", path: OPERATION_TAG_PATH, operationId: "Tag_DetachFromOperation" },
  { method: "GET", path: OPERATION_TAG_PATH, operationId: "Tag_GetByOperation" },
  { method: "HEAD", path: OPERATION_TAG_PATH, operationId: "Tag_GetEntityStateByOperation" },
  { method: "PUT", path: OPERATION_TAG_PATH, operationId: "Tag_AssignToOperation" },
  { method: "GET", path: OPERATIONS_BY_TAGS_PATH, operationId: "Operation_ListByTags" },
  { method: "GET", path: API_TAG_DESCRIPTIONS_PATH, operationId: "TagDescription_ListByApi" },
  { method: "DELETE", path: API_TAG_DESCRIPTION_PATH, operationId: "TagDescription_Delete" },
  { method: "GET", path: API_TAG_DESCRIPTION_PATH, operationId: "TagDescription_Get" },
  { method: "HEAD", path: API_TAG_DESCRIPTION_PATH, operationId: "TagDescription_GetEntityState" },
  { method: "PUT", path: API_TAG_DESCRIPTION_PATH, operationId: "TagDescription_CreateOrUpdate" },
  { method: "GET", path: API_TAGS_PATH, operationId: "Tag_ListByApi" },
  { method: "DELETE", path: API_TAG_PATH, operationId: "Tag_DetachFromApi" },
  { method: "GET", path: API_TAG_PATH, operationId: "Tag_GetByApi" },
  { method: "HEAD", path: API_TAG_PATH, operationId: "Tag_GetEntityStateByApi" },
  { method: "PUT", path: API_TAG_PATH, operationId: "Tag_AssignToApi" },
  { method: "GET", path: PRODUCT_TAGS_PATH, operationId: "Tag_ListByProduct" },
  { method: "DELETE", path: PRODUCT_TAG_PATH, operationId: "Tag_DetachFromProduct" },
  { method: "GET", path: PRODUCT_TAG_PATH, operationId: "Tag_GetByProduct" },
  { method: "HEAD", path: PRODUCT_TAG_PATH, operationId: "Tag_GetEntityStateByProduct" },
  { method: "PUT", path: PRODUCT_TAG_PATH, operationId: "Tag_AssignToProduct" },
  { method: "GET", path: TAGS_PATH, operationId: "Tag_ListByService" },
  { method: "DELETE", path: TAG_PATH, operationId: "Tag_Delete" },
  { method: "GET", path: TAG_PATH, operationId: "Tag_Get" },
  { method: "HEAD", path: TAG_PATH, operationId: "Tag_GetEntityState" },
  { method: "PATCH", path: TAG_PATH, operationId: "Tag_Update" },
  { method: "PUT", path: TAG_PATH, operationId: "Tag_CreateOrUpdate" },
];

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2017-03-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function readPathValue(values: object, key: string): string | undefined {
  const record = values as Record<string, unknown>;
  const value = record[key];
  if (value === undefined || value === null) return undefined;
  return String(value);
}

export function buildPath(template: string, params: object): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = readPathValue(params, key);
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function listQuery(params: ListQuery): Record<string, string> {
  const out: Record<string, string> = {};
  if (params.$filter !== undefined) out["$filter"] = params.$filter;
  if (params.$top !== undefined) {
    if (!Number.isInteger(params.$top) || params.$top < 1) {
      throw new Error("$top must be an integer >= 1");
    }
    out["$top"] = String(params.$top);
  }
  if (params.$skip !== undefined) {
    if (!Number.isInteger(params.$skip) || params.$skip < 0) {
      throw new Error("$skip must be an integer >= 0");
    }
    out["$skip"] = String(params.$skip);
  }
  return out;
}

function requireBody<TBody>(body: TBody | undefined): TBody {
  if (body === undefined || body === null) {
    throw new Error("body is required");
  }
  return body;
}

function ifMatchHeader(params: ConditionalQuery, required: boolean): Record<string, string> {
  if (params.ifMatch === undefined || params.ifMatch === "") {
    if (required) throw new Error("ifMatch is required");
    return {};
  }
  if (/[\r\n]/.test(params.ifMatch)) {
    throw new Error("Invalid CRLF sequence in If-Match header value");
  }
  return { "If-Match": params.ifMatch };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type QueryParams = Record<string, string>;

export class ApiManagementTagsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: QueryParams): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    return url.toString();
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: object,
    query: QueryParams,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<ApiResult<T>> {
    const path = buildPath(template, pathParams);
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) throw new Error(`Invalid CRLF sequence in ${key} header value`);
        headers.set(key, value);
      }
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const etag = response.headers.get("ETag");
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return { status: response.status, etag, data: parsed as T };
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Lists all tags associated with the operation. */
  async tagListByOperation(
    params: OperationScope & ListQuery
  ): Promise<ApiResult<TagCollection>> {
    return this.send<TagCollection>("GET", OPERATION_TAGS_PATH, params, listQuery(params));
  }

  /** Detaches the tag from the operation. */
  async tagDetachFromOperation(
    params: OperationScope & TagScope & ConditionalQuery
  ): Promise<ApiResult<void>> {
    return this.send<void>(
      "DELETE",
      OPERATION_TAG_PATH,
      params,
      {},
      undefined,
      ifMatchHeader(params, true)
    );
  }

  /** Gets the tag associated with the operation. */
  async tagGetByOperation(params: OperationScope & TagScope): Promise<ApiResult<TagContract>> {
    return this.send<TagContract>("GET", OPERATION_TAG_PATH, params, {});
  }

  /** Gets the entity state version of the tag specified by its identifier. */
  async tagGetEntityStateByOperation(params: OperationScope & TagScope): Promise<ApiResult<void>> {
    return this.send<void>("HEAD", OPERATION_TAG_PATH, params, {});
  }

  /** Assigns the tag to the operation. */
  async tagAssignToOperation(
    params: OperationScope & TagScope & ConditionalQuery
  ): Promise<ApiResult<TagContract>> {
    return this.send<TagContract>(
      "PUT",
      OPERATION_TAG_PATH,
      params,
      {},
      undefined,
      ifMatchHeader(params, false)
    );
  }

  /** Lists a collection of operations associated with tags. */
  async operationListByTags(
    params: ApiScope & ListQuery
  ): Promise<ApiResult<TagResourceCollection>> {
    return this.send<TagResourceCollection>(
      "GET",
      OPERATIONS_BY_TAGS_PATH,
      params,
      listQuery(params)
    );
  }

  /** Lists all tag descriptions in scope of the API. */
  async tagDescriptionListByApi(
    params: ApiScope & ListQuery
  ): Promise<ApiResult<TagDescriptionCollection>> {
    return this.send<TagDescriptionCollection>(
      "GET",
      API_TAG_DESCRIPTIONS_PATH,
      params,
      listQuery(params)
    );
  }

  /** Deletes the tag description for the API. */
  async tagDescriptionDelete(
    params: ApiScope & TagScope & ConditionalQuery
  ): Promise<ApiResult<void>> {
    return this.send<void>(
      "DELETE",
      API_TAG_DESCRIPTION_PATH,
      params,
      {},
      undefined,
      ifMatchHeader(params, true)
    );
  }

  /** Gets the tag description associated with the API. */
  async tagDescriptionGet(
    params: ApiScope & TagScope
  ): Promise<ApiResult<TagDescriptionContract>> {
    return this.send<TagDescriptionContract>("GET", API_TAG_DESCRIPTION_PATH, params, {});
  }

  /** Gets the entity state version of the tag description specified by its identifier. */
  async tagDescriptionGetEntityState(params: ApiScope & TagScope): Promise<ApiResult<void>> {
    return this.send<void>("HEAD", API_TAG_DESCRIPTION_PATH, params, {});
  }

  /** Creates or updates the tag description in scope of the API. */
  async tagDescriptionCreateOrUpdate(
    params: ApiScope & TagScope & ConditionalQuery & WithBody<TagDescriptionContractProperties>
  ): Promise<ApiResult<TagDescriptionContract>> {
    return this.send<TagDescriptionContract>(
      "PUT",
      API_TAG_DESCRIPTION_PATH,
      params,
      {},
      { properties: requireBody(params.body) },
      ifMatchHeader(params, false)
    );
  }

  /** Lists all tags associated with the API. */
  async tagListByApi(params: ApiScope & ListQuery): Promise<ApiResult<TagCollection>> {
    return this.send<TagCollection>("GET", API_TAGS_PATH, params, listQuery(params));
  }

  /** Detaches the tag from the API. */
  async tagDetachFromApi(
    params: ApiScope & TagScope & ConditionalQuery
  ): Promise<ApiResult<void>> {
    return this.send<void>("DELETE", API_TAG_PATH, params, {}, undefined, ifMatchHeader(params, true));
  }

  /** Gets the tag associated with the API. */
  async tagGetByApi(params: ApiScope & TagScope): Promise<ApiResult<TagContract>> {
    return this.send<TagContract>("GET", API_TAG_PATH, params, {});
  }

  /** Gets the entity state version of the tag specified by its identifier. */
  async tagGetEntityStateByApi(params: ApiScope & TagScope): Promise<ApiResult<void>> {
    return this.send<void>("HEAD", API_TAG_PATH, params, {});
  }

  /** Assigns the tag to the API. */
  async tagAssignToApi(
    params: ApiScope & TagScope & ConditionalQuery
  ): Promise<ApiResult<TagContract>> {
    return this.send<TagContract>(
      "PUT",
      API_TAG_PATH,
      params,
      {},
      undefined,
      ifMatchHeader(params, false)
    );
  }

  /** Lists all tags associated with the product. */
  async tagListByProduct(params: ProductScope & ListQuery): Promise<ApiResult<TagCollection>> {
    return this.send<TagCollection>("GET", PRODUCT_TAGS_PATH, params, listQuery(params));
  }

  /** Detaches the tag from the product. */
  async tagDetachFromProduct(
    params: ProductScope & TagScope & ConditionalQuery
  ): Promise<ApiResult<void>> {
    return this.send<void>(
      "DELETE",
      PRODUCT_TAG_PATH,
      params,
      {},
      undefined,
      ifMatchHeader(params, true)
    );
  }

  /** Gets the tag associated with the product. */
  async tagGetByProduct(params: ProductScope & TagScope): Promise<ApiResult<TagContract>> {
    return this.send<TagContract>("GET", PRODUCT_TAG_PATH, params, {});
  }

  /** Gets the entity state version of the tag specified by its identifier. */
  async tagGetEntityStateByProduct(params: ProductScope & TagScope): Promise<ApiResult<void>> {
    return this.send<void>("HEAD", PRODUCT_TAG_PATH, params, {});
  }

  /** Assigns the tag to the product. */
  async tagAssignToProduct(
    params: ProductScope & TagScope & ConditionalQuery
  ): Promise<ApiResult<TagContract>> {
    return this.send<TagContract>(
      "PUT",
      PRODUCT_TAG_PATH,
      params,
      {},
      undefined,
      ifMatchHeader(params, false)
    );
  }

  /** Lists a collection of tags defined within a service instance. */
  async tagListByService(params: ServiceScope & ListQuery): Promise<ApiResult<TagCollection>> {
    return this.send<TagCollection>("GET", TAGS_PATH, params, listQuery(params));
  }

  /** Deletes the specific tag of the API Management service instance. */
  async tagDelete(params: TagScope & ConditionalQuery): Promise<ApiResult<void>> {
    return this.send<void>("DELETE", TAG_PATH, params, {}, undefined, ifMatchHeader(params, true));
  }

  /** Gets the details of the tag specified by its identifier. */
  async tagGet(params: TagScope): Promise<ApiResult<TagContract>> {
    return this.send<TagContract>("GET", TAG_PATH, params, {});
  }

  /** Gets the entity state version of the tag specified by its identifier. */
  async tagGetEntityState(params: TagScope): Promise<ApiResult<void>> {
    return this.send<void>("HEAD", TAG_PATH, params, {});
  }

  /** Updates the details of the tag specified by its identifier. */
  async tagUpdate(
    params: TagScope & ConditionalQuery & WithBody<TagContractProperties>
  ): Promise<ApiResult<void>> {
    return this.send<void>(
      "PATCH",
      TAG_PATH,
      params,
      {},
      { properties: requireBody(params.body) },
      ifMatchHeader(params, true)
    );
  }

  /** Creates a tag. */
  async tagCreateOrUpdate(
    params: TagScope & WithBody<TagContractProperties>
  ): Promise<ApiResult<TagContract>> {
    return this.send<TagContract>(
      "PUT",
      TAG_PATH,
      params,
      {},
      { properties: requireBody(params.body) }
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementTagsClient {
  return new ApiManagementTagsClient(options);
}
