/**
 * Zero-dependency TypeScript SDK for the Azure API Management "TagResources" API
 * (`apisguru-apis-azure.com-apimanagement-apimtagresources-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TAG_RESOURCES = `${SERVICE}/tagResources`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAG_RESOURCES, operationId: "TagResource_ListByService" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Protocol on which a tagged API can be invoked. */
export type Protocol = "http" | "https";

/** Type of a tagged API. */
export type ApiType = "http" | "soap";

/** Form of an authorization grant used by a tagged API. */
export type BearerTokenSendingMethods = "authorizationHeader" | "query";

/** Publication state of a tagged product. */
export type ProductState = "notPublished" | "published";

/** OAuth2 authentication settings of an API. */
export interface OAuth2AuthenticationSettingsContract {
  readonly authorizationServerId?: string;
  readonly scope?: string;
}

/** OpenID authentication settings of an API. */
export interface OpenIdAuthenticationSettingsContract {
  readonly bearerTokenSendingMethods?: readonly BearerTokenSendingMethods[];
  readonly openidProviderId?: string;
}

/** API authentication settings. */
export interface AuthenticationSettingsContract {
  readonly oAuth2?: OAuth2AuthenticationSettingsContract;
  readonly openid?: OpenIdAuthenticationSettingsContract;
  readonly subscriptionKeyRequired?: boolean;
}

/** Subscription key parameter names details. */
export interface SubscriptionKeyParameterNamesContract {
  readonly header?: string;
  readonly query?: string;
}

/** API base contract details. */
export interface ApiContractProperties {
  readonly apiRevision?: string;
  readonly apiRevisionDescription?: string;
  readonly apiVersion?: string;
  readonly apiVersionDescription?: string;
  readonly apiVersionSetId?: string;
  readonly authenticationSettings?: AuthenticationSettingsContract;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly subscriptionKeyParameterNames?: SubscriptionKeyParameterNamesContract;
  readonly type?: ApiType;
}

/** API contract properties for the Tag Resources. */
export interface ApiTagResourceContractProperties extends ApiContractProperties {
  readonly id?: string;
  readonly name?: string;
  readonly path?: string;
  readonly protocols?: readonly Protocol[];
  readonly serviceUrl?: string;
}

/** Operation entity contract properties. */
export interface OperationTagResourceContractProperties {
  readonly apiName?: string;
  readonly apiRevision?: string;
  readonly apiVersion?: string;
  readonly description?: string;
  readonly id?: string;
  readonly method?: string;
  readonly name?: string;
  readonly urlTemplate?: string;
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
export interface ProductTagResourceContractProperties extends ProductEntityBaseParameters {
  readonly id?: string;
  readonly name: string;
}

/** Contract defining the Tag property in the Tag Resource Contract. */
export interface TagTagResourceContractProperties {
  readonly id?: string;
  readonly name?: string;
}

/** TagResource contract properties. */
export interface TagResourceContract {
  readonly api?: ApiTagResourceContractProperties;
  readonly operation?: OperationTagResourceContractProperties;
  readonly product?: ProductTagResourceContractProperties;
  readonly tag: TagTagResourceContractProperties;
}

/** Paged Tag list representation. */
export interface TagResourceCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly TagResourceContract[];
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

/** OData paging options shared by the list operations. */
export interface PagingParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `TagResource_ListByService` operation. */
export type ListTagResourcesParams = ServiceParams & PagingParams;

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
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length < 1 || value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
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
 * Typed client for the Azure API Management "TagResources" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  private serviceBase(params: ServiceParams): string {
    return SERVICE.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    )
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete collection path of the tag resources. */
  tagResourcesPath(params: ServiceParams): string {
    return `${this.serviceBase(params)}/tagResources`;
  }

  /** `GET .../tagResources` */
  async listByService(
    params: ListTagResourcesParams,
    options: RequestOptions = {}
  ): Promise<TagResourceCollection> {
    return this.request<TagResourceCollection>(
      "GET",
      this.tagResourcesPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
