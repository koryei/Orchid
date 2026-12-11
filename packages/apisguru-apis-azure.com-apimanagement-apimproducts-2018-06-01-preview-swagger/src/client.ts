/**
 * Zero-dependency TypeScript SDK for the Azure API Management Products API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  DEFAULT_BASE_DELAY_MS,
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  RETRYABLE_STATUS,
  TimeoutError,
  isAborted,
  retryDelay,
  sleepWithSignal,
} from "./http";
import {
  SecurityError,
  assertSafeBodySize,
  assertSafeJson,
  assertSafeUrl,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePathSegment,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products";
const PRODUCT = P + "/{productId}";
const APIS = PRODUCT + "/apis";
const API = APIS + "/{apiId}";
const GROUPS = PRODUCT + "/groups";
const GROUP = GROUPS + "/{groupId}";
const POLICIES = PRODUCT + "/policies";
const POLICY = POLICIES + "/{policyId}";
const SUBSCRIPTIONS = PRODUCT + "/subscriptions";
const TAGS = PRODUCT + "/tags";
const TAG = TAGS + "/{tagId}";

/**
 * Every operation of the OpenAPI document as one compact row:
 * `[method, path, operationId, sdkMethodName, requiresIfMatch]`.
 */
type Row = readonly [string, string, string, string, 1?];

/** Operation table shared by the SDK client and the MCP server. */
export const OPERATIONS: readonly Row[] = [
  ["GET", P, "Product_ListByService", "productListByService"],
  ["DELETE", PRODUCT, "Product_Delete", "productDelete", 1],
  ["GET", PRODUCT, "Product_Get", "productGet"],
  ["HEAD", PRODUCT, "Product_GetEntityTag", "productGetEntityTag"],
  ["PATCH", PRODUCT, "Product_Update", "productUpdate"],
  ["PUT", PRODUCT, "Product_CreateOrUpdate", "productCreateOrUpdate"],
  ["GET", APIS, "ProductApi_ListByProduct", "productApiListByProduct"],
  ["DELETE", API, "ProductApi_Delete", "productApiDelete"],
  ["HEAD", API, "ProductApi_CheckEntityExists", "productApiCheckEntityExists"],
  ["PUT", API, "ProductApi_CreateOrUpdate", "productApiCreateOrUpdate"],
  ["GET", GROUPS, "ProductGroup_ListByProduct", "productGroupListByProduct"],
  ["DELETE", GROUP, "ProductGroup_Delete", "productGroupDelete"],
  ["HEAD", GROUP, "ProductGroup_CheckEntityExists", "productGroupCheckEntityExists"],
  ["PUT", GROUP, "ProductGroup_CreateOrUpdate", "productGroupCreateOrUpdate"],
  ["GET", POLICIES, "ProductPolicy_ListByProduct", "productPolicyListByProduct"],
  ["DELETE", POLICY, "ProductPolicy_Delete", "productPolicyDelete"],
  ["GET", POLICY, "ProductPolicy_Get", "productPolicyGet"],
  ["HEAD", POLICY, "ProductPolicy_GetEntityTag", "productPolicyGetEntityTag"],
  ["PUT", POLICY, "ProductPolicy_CreateOrUpdate", "productPolicyCreateOrUpdate"],
  ["GET", SUBSCRIPTIONS, "ProductSubscriptions_List", "productSubscriptionsList"],
  ["GET", TAGS, "Tag_ListByProduct", "tagListByProduct"],
  ["DELETE", TAG, "Tag_DetachFromProduct", "tagDetachFromProduct"],
  ["GET", TAG, "Tag_GetByProduct", "tagGetByProduct"],
  ["HEAD", TAG, "Tag_GetEntityStateByProduct", "tagGetEntityStateByProduct"],
  ["PUT", TAG, "Tag_AssignToProduct", "tagAssignToProduct"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;
/** Supplies a fresh OAuth access token; may resolve asynchronously. */
export type TokenProvider = () => string | Promise<string>;
/** Product publication state. */
export type ProductState = "notPublished" | "published";
/** Policy content format. */
export type PolicyContentFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** Product entity base parameters. */
export interface ProductEntityBaseProperties {
  approvalRequired?: boolean;
  description?: string;
  state?: ProductState;
  subscriptionRequired?: boolean;
  subscriptionsLimit?: number;
  terms?: string;
}
/** Product profile. */
export interface ProductProfile {
  displayName?: string;
}
/** Product contract properties. */
export interface ProductContractProperties extends ProductEntityBaseProperties, ProductProfile {}
/** Product details contract. */
export interface ProductContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: ProductContractProperties;
}
/** Paged product list representation. */
export interface ProductCollection {
  value?: readonly ProductContract[];
  nextLink?: string;
}
/** Api version set of an API. */
export interface ApiVersionSetContract {
  description?: string;
  id?: string;
  versionHeaderName?: string;
  versionQueryName?: string;
  versioningScheme?: "Segment" | "Query" | "Header";
}
/** API contract properties. */
export interface ApiContractProperties {
  apiRevision?: string;
  apiRevisionDescription?: string;
  apiVersion?: string;
  apiVersionDescription?: string;
  apiVersionSetId?: string;
  description?: string;
  displayName?: string;
  isCurrent?: boolean;
  isOnline?: boolean;
  path?: string;
  protocols?: readonly string[];
  serviceUrl?: string;
  subscriptionRequired?: boolean;
  type?: "http" | "soap";
  apiVersionSet?: ApiVersionSetContract;
}
/** API details contract. */
export interface ApiContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: ApiContractProperties;
}
/** Paged API list representation. */
export interface ApiCollection {
  value?: readonly ApiContract[];
  nextLink?: string;
}
/** Group contract properties. */
export interface GroupContractProperties {
  builtIn?: boolean;
  description?: string;
  displayName?: string;
  externalId?: string;
  type?: "custom" | "system" | "external";
}
/** Group contract details. */
export interface GroupContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: GroupContractProperties;
}
/** Paged group list representation. */
export interface GroupCollection {
  value?: readonly GroupContract[];
  nextLink?: string;
}
/** Policy contract properties. */
export interface PolicyContractProperties {
  contentFormat?: PolicyContentFormat;
  policyContent?: string;
}
/** Policy contract details. */
export interface PolicyContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: PolicyContractProperties;
}
/** Paged policy list representation. */
export interface PolicyCollection {
  value?: readonly PolicyContract[];
  nextLink?: string;
}
/** Subscription contract properties. */
export interface SubscriptionContractProperties {
  allowTracing?: boolean;
  createdDate?: string;
  displayName?: string;
  endDate?: string;
  expirationDate?: string;
  notificationDate?: string;
  ownerId?: string;
  primaryKey?: string;
  scope?: string;
  secondaryKey?: string;
  startDate?: string;
  state?: "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";
  stateComment?: string;
}
/** Subscription details contract. */
export interface SubscriptionContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: SubscriptionContractProperties;
}
/** Paged subscription list representation. */
export interface SubscriptionCollection {
  value?: readonly SubscriptionContract[];
  nextLink?: string;
}
/** Tag contract properties. */
export interface TagContractProperties {
  displayName?: string;
}
/** Tag contract details. */
export interface TagContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: TagContractProperties;
}
/** Paged tag list representation. */
export interface TagCollection {
  value?: readonly TagContract[];
  nextLink?: string;
}
/** Error field contract. */
export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}
/** Error body contract. */
export interface ErrorBodyContract {
  code?: string;
  details?: readonly ErrorFieldContract[];
  message?: string;
}
/** Error response. */
export interface ErrorResponse {
  error?: ErrorBodyContract;
}
/** Normalized result for operations with no JSON payload. */
export interface OperationResult {
  status: number;
  etag: string | null;
}

/** Path parameters shared by every operation of this API. */
export interface ServicePathParams {
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}
/** OData paging parameters shared by list operations. */
export interface PagingParams {
  filter?: string;
  top?: number;
  skip?: number;
}
/** Parameters accepted by product list operations. */
export interface ListProductsParams extends ServicePathParams, PagingParams {
  expandGroups?: boolean;
  tags?: string;
}
/** Parameters accepted by operations addressing a single product. */
export interface ProductParams extends ServicePathParams {
  productId: string;
  ifMatch?: string;
}
/** Parameters accepted by nested product collection operations. */
export interface ProductChildListParams extends ProductParams, PagingParams {}
/** Parameters accepted by operations addressing an API of a product. */
export interface ProductApiParams extends ProductParams {
  apiId: string;
}
/** Parameters accepted by operations addressing a group of a product. */
export interface ProductGroupParams extends ProductParams {
  groupId: string;
}
/** Parameters accepted by operations addressing a product policy. */
export interface ProductPolicyParams extends ProductParams {
  policyId: string;
}
/** Parameters accepted by operations addressing a tag of a product. */
export interface ProductTagParams extends ProductParams {
  tagId: string;
}
/** Product create/update request body. */
export interface ProductContractBody {
  properties?: ProductContractProperties;
}
/** Parameters accepted by {@link ProductClient.productDelete}. */
export interface DeleteProductParams extends ProductParams {
  deleteSubscriptions?: boolean;
}
/** Parameters accepted by {@link ProductClient.productUpdate}. */
export interface UpdateProductParams extends ProductParams {
  ifMatch: string;
  body: ProductContractBody;
}
/** Parameters accepted by {@link ProductClient.productCreateOrUpdate}. */
export interface CreateOrUpdateProductParams extends ProductParams {
  body: ProductContractBody;
}
/** Policy create/update request body. */
export interface PolicyContractBody {
  properties?: PolicyContractProperties;
}
/** Parameters accepted by {@link ProductClient.productPolicyCreateOrUpdate}. */
export interface CreateOrUpdatePolicyParams extends ProductPolicyParams {
  body: PolicyContractBody;
}
/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}
/** Constructor options for {@link ProductClient}. */
export interface ClientOptions {
  baseUrl?: string;
  subscriptionId?: string;
  accessToken?: string;
  refreshToken?: TokenProvider;
  refreshOnStatus?: readonly number[];
  apiVersion?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxBodyDepth?: number;
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Loose parameter bag accepted by every generated SDK method. */
export interface AnyParams extends ServicePathParams {
  productId?: string;
  apiId?: string;
  groupId?: string;
  policyId?: string;
  tagId?: string;
  ifMatch?: string;
  filter?: string;
  top?: number;
  skip?: number;
  expandGroups?: boolean;
  tags?: string;
  deleteSubscriptions?: boolean;
  body?: unknown;
}

/** Payload returned by a generated SDK method. */
export interface AnyResult {
  id?: string;
  name?: string;
  nextLink?: string;
  value?: readonly unknown[];
  status?: number;
  etag?: string | null;
  properties?: {
    displayName?: string;
    policyContent?: string;
    contentFormat?: string;
    type?: string;
  };
}

/** Typed method surface generated from {@link OPERATIONS}. */
export interface ProductClient {
  productListByService(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productDelete(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productGet(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productGetEntityTag(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productUpdate(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productCreateOrUpdate(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productApiListByProduct(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productApiDelete(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productApiCheckEntityExists(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productApiCreateOrUpdate(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productGroupListByProduct(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productGroupDelete(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productGroupCheckEntityExists(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productGroupCreateOrUpdate(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productPolicyListByProduct(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productPolicyDelete(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productPolicyGet(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productPolicyGetEntityTag(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productPolicyCreateOrUpdate(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  productSubscriptionsList(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  tagListByProduct(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  tagDetachFromProduct(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  tagGetByProduct(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  tagGetEntityStateByProduct(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
  tagAssignToProduct(params: AnyParams, options?: RequestOptions): Promise<AnyResult>;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const DEFAULT_REFRESH_ON_STATUS: readonly number[] = [401];

/** `Product_ListByService` -> `productListByService`. */
function methodName(operationId: string): string {
  return operationId
    .split("_")
    .map((part, index) => (index === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part))
    .join("");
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

interface RequestInput {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure API Management Products API.
 *
 * @example
 * const client = new ProductClient({ subscriptionId, accessToken });
 * const page = await client.productListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class ProductClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly refreshTokenFn: TokenProvider | undefined;
  private readonly refreshOnStatus: ReadonlySet<number>;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxBodyDepth: number;
  private readonly fetchFn: FetchLike;
  private accessToken: string | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.refreshTokenFn = options.refreshToken;
    this.refreshOnStatus = new Set<number>(options.refreshOnStatus ?? DEFAULT_REFRESH_ON_STATUS);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.maxBodyDepth = options.maxBodyDepth ?? 32;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const slots = this as unknown as Record<string, unknown>;
    for (const [method, path, operationId, name, ifMatch] of OPERATIONS) {
      slots[name] = (params: AnyParams, call: RequestOptions = {}) =>
        this.invoke(method, path, name, ifMatch === 1, params, call);
    }
  }

  /** Currently held bearer token, if any. */
  get currentToken(): string | undefined {
    return this.accessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const url = assertSafeUrl(this.baseUrl, path);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : sanitizePathSegment(key, value);
    });
  }

  /**
   * Obtain a token through the refresh hook, collapsing every concurrent
   * caller onto a single in-flight refresh (OAuth refresh mutex).
   */
  async refreshAccessToken(): Promise<string> {
    if (this.refreshTokenFn === undefined) {
      return this.accessToken ?? "";
    }
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const pending = Promise.resolve(this.refreshTokenFn()).then((token) => {
      this.accessToken = token;
      return token;
    });
    this.refreshInFlight = pending;
    try {
      return await pending;
    } finally {
      if (this.refreshInFlight === pending) {
        this.refreshInFlight = null;
      }
    }
  }

  private async invoke(
    method: string,
    template: string,
    name: string,
    ifMatchRequired: boolean,
    params: AnyParams,
    options: RequestOptions
  ): Promise<AnyResult> {
    if (ifMatchRequired && params.ifMatch === undefined) {
      throw new Error(`If-Match header is required for ${name}`);
    }
    const values: Record<string, string> = { subscriptionId: this.subscriptionId };
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.apiVersion,
    };
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || key === "body") {
        continue;
      }
      if (key === "ifMatch") {
        if (typeof value === "string") {
          headers["If-Match"] = value;
        }
        continue;
      }
      if (key === "apiVersion") {
        continue;
      }
      if (template.includes(`{${key}}`)) {
        values[key] = String(value);
      } else if (value !== null && value !== "") {
        query[key === "filter" ? "$filter" : key === "top" ? "$top" : key === "skip" ? "$skip" : key] =
          value as QueryValue;
      }
    }
    return this.request<AnyResult>({
      method,
      path: this.resolvePath(template, values),
      query,
      headers,
      body: params.body,
      options,
    });
  }

  private async request<T>(input: RequestInput): Promise<T> {
    const url = this.buildUrl(input.path, input.query);
    const callerSignal = input.options.signal;
    if (isAborted(callerSignal)) {
      throw new Error(`Request aborted: ${input.method} ${input.path}`);
    }
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        if (isAborted(callerSignal)) {
          controller.abort();
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (input.body !== undefined) {
          assertSafeJson(input.body, this.maxBodyDepth);
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(input.body);
          assertSafeBodySize(body);
        }

        const response = await this.fetchFn(url, {
          method: input.method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          const payload =
            parsed === undefined
              ? { status: response.status, etag: response.headers.get("ETag") }
              : parsed;
          return payload as T;
        }
        if (
          !refreshed &&
          this.refreshTokenFn !== undefined &&
          this.refreshOnStatus.has(response.status)
        ) {
          refreshed = true;
          await this.refreshAccessToken();
          attempt -= 1;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleepWithSignal(
            retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs),
            callerSignal
          );
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${input.method} ${input.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (timedOut && !isAborted(callerSignal)) {
          lastError = new TimeoutError(this.timeoutMs);
          if (attempt < this.maxRetries) {
            await sleepWithSignal(this.baseDelayMs * (attempt + 1), callerSignal);
            continue;
          }
          throw lastError;
        }
        if (error instanceof ApiError || error instanceof SecurityError || isAborted(callerSignal)) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleepWithSignal(this.baseDelayMs * (attempt + 1), callerSignal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${input.method} ${input.path}`);
  }
}

/** Backwards-compatible alias of {@link ProductClient}. */
export const OrchidClient = ProductClient;
/** Instance type of {@link ProductClient}. */
export type OrchidClient = ProductClient;

/** Convenience factory mirroring `new ProductClient(options)`. */
export function createClient(options: ClientOptions = {}): ProductClient {
  return new ProductClient(options);
}
