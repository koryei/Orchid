/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tag Resources
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-31`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TAG_RESOURCES_PATH = `${SERVICE_PATH}/tagResources`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: TAG_RESOURCES_PATH,
    operationId: "TagResource_ListByService",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Contract defining the Tag property in the Tag Resource Contract. */
export interface TagContract {
  /** Tag identifier. */
  readonly id?: string;
  /** Tag Name. */
  readonly name?: string;
}

/** API contract properties for the Tag Resources. */
export interface ApiTagResourceContractProperties {
  /** API identifier in the form /apis/{apiId}. */
  readonly id?: string;
  /** API name. */
  readonly name?: string;
  /** Relative URL uniquely identifying this API and all of its resource paths. */
  readonly path?: string;
  /** Protocols the operations in this API can be invoked on. */
  readonly protocols?: readonly string[];
  /** Absolute URL of the backend service implementing this API. */
  readonly serviceUrl?: string;
  /** Describes the Revision of the Api. */
  readonly apiRevision?: string;
  /** Description of the Api Revision. */
  readonly apiRevisionDescription?: string;
  /** Version identifier of the API if the API is versioned. */
  readonly apiVersion?: string;
  /** Description of the Api Version. */
  readonly apiVersionDescription?: string;
  /** A resource identifier for the related ApiVersionSet. */
  readonly apiVersionSetId?: string;
  /** Description of the API. May include HTML formatting tags. */
  readonly description?: string;
  /** Indicates if API revision is current api revision. */
  readonly isCurrent?: boolean;
  /** Indicates if API revision is accessible via the gateway. */
  readonly isOnline?: boolean;
  /** Specifies whether an API or Product subscription is required for accessing the API. */
  readonly subscriptionRequired?: boolean;
  /** Type of API. */
  readonly type?: string;
  /** Subscription key parameter names details. */
  readonly subscriptionKeyParameterNames?: {
    readonly header?: string;
    readonly query?: string;
  };
  /** API Authentication Settings. */
  readonly authenticationSettings?: {
    readonly oAuth2?: { readonly authorizationServerId?: string; readonly scope?: string };
    readonly openid?: {
      readonly openidProviderId?: string;
      readonly bearerTokenSendingMethods?: readonly string[];
    };
  };
}

/** Operation Entity contract Properties. */
export interface OperationTagResourceContractProperties {
  /** Identifier of the operation in form /operations/{operationId}. */
  readonly id?: string;
  /** Operation name. */
  readonly name?: string;
  /** Api Name. */
  readonly apiName?: string;
  /** Api Revision. */
  readonly apiRevision?: string;
  /** Api Version. */
  readonly apiVersion?: string;
  /** Operation Description. */
  readonly description?: string;
  /** A Valid HTTP Operation Method. */
  readonly method?: string;
  /** Relative URL template identifying the target resource for this operation. */
  readonly urlTemplate?: string;
}

/** Product profile. */
export interface ProductTagResourceContractProperties {
  /** Identifier of the product in the form of /products/{productId}. */
  readonly id?: string;
  /** Product name. */
  readonly name?: string;
  /** Product description. May include HTML formatting tags. */
  readonly description?: string;
  /** Whether subscription approval is required. */
  readonly approvalRequired?: boolean;
  /** Whether product is published or not. */
  readonly state?: string;
  /** Whether a product subscription is required for accessing APIs included in this product. */
  readonly subscriptionRequired?: boolean;
  /** Number of subscriptions a user can have to this product at the same time. */
  readonly subscriptionsLimit?: number;
  /** Product terms of use. */
  readonly terms?: string;
}

/** TagResource contract properties. */
export interface TagResourceContract {
  /** Tag associated with the resource. */
  readonly tag: TagContract;
  /** API associated with the tag. */
  readonly api?: ApiTagResourceContractProperties;
  /** Operation associated with the tag. */
  readonly operation?: OperationTagResourceContractProperties;
  /** Product associated with the tag. */
  readonly product?: ProductTagResourceContractProperties;
}

/** Paged Tag list representation. */
export interface TagResourceListResult {
  /** Page values. */
  readonly value?: readonly TagResourceContract[];
  /** Next page link if any. */
  readonly nextLink?: string;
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
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Parameters accepted by {@link OrchidClient.tagResourceListByService}. */
export interface ListTagResourcesParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** OData filter expression. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2022-09-01-preview`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
}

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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  return JSON.parse(text);
}

/**
 * Typed client for the Azure API Management Tag Resources API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const tags = await client.tagResourceListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /**
   * `GET .../service/{serviceName}/tagResources` (`TagResource_ListByService`)
   * — lists a collection of resources associated with tags.
   */
  async tagResourceListByService(
    params: ListTagResourcesParams,
    options: RequestOptions = {}
  ): Promise<TagResourceListResult> {
    const path = this.resolvePath(TAG_RESOURCES_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const raw = await this.send(
      "GET",
      path,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
    return this.decode<TagResourceListResult>(raw, "GET", path);
  }

  private decode<T>(raw: RawResponse, method: string, path: string): T {
    if (!raw.ok) {
      throw new ApiError(`HTTP ${raw.status} for ${method} ${path}`, raw.status, this.errorBody(raw.text));
    }
    try {
      return parseJson(raw.text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", raw.status, raw.text);
    }
  }

  private errorBody(text: string): unknown {
    try {
      return parseJson(text);
    } catch {
      return text;
    }
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: { body?: unknown; headers?: Record<string, string> } | undefined,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, query);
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
        for (const [key, value] of Object.entries(payload?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload?.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const raw: RawResponse = {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
        };

        if (response.ok) {
          return raw;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          this.errorBody(text)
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
