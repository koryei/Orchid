/**
 * Zero-dependency TypeScript SDK for the Azure Location Based Services
 * Resource Provider API
 * (`apisguru-apis-azure.com-locationbasedservices-2017-01-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is covered by {@link SDK_ENDPOINTS}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.LocationBasedServices/operations", operationId: "Accounts_ListOperations" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.LocationBasedServices/accounts", operationId: "Accounts_ListBySubscription" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources", operationId: "Accounts_Move" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts", operationId: "Accounts_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}", operationId: "Accounts_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}", operationId: "Accounts_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}", operationId: "Accounts_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}", operationId: "Accounts_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}/listKeys", operationId: "Accounts_ListKeys" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}/regenerateKey", operationId: "Accounts_RegenerateKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value substituted into a `{placeholder}` path template segment. */
export type PathValue = string | number;

/** Azure SKU of a Location Based Services Account. */
export interface Sku {
  readonly name: string;
  readonly tier?: string;
}

/** Base Azure resource fields shared by every Location Based Services payload. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An Azure resource which represents access to a suite of LBS REST APIs. */
export interface LocationBasedServicesAccount extends Resource {
  readonly location?: string;
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** A list of Location Based Services Accounts. */
export interface LocationBasedServicesAccounts {
  readonly value?: readonly LocationBasedServicesAccount[];
}

/** Parameters used to create a new Location Based Services Account. */
export interface LocationBasedServicesAccountCreateParameters {
  readonly location: string;
  readonly sku: Sku;
  readonly tags?: Record<string, string>;
}

/** Parameters used to update an existing Location Based Services Account. */
export interface LocationBasedServicesAccountUpdateParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The set of keys which can be used to access the LBS REST APIs. */
export interface LocationBasedServicesAccountKeys {
  readonly id?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** The description of what resources to move between resource groups. */
export interface LocationBasedServicesAccountsMoveRequest {
  readonly targetResourceGroup: string;
  readonly resourceIds: readonly string[];
}

/** Whether the operation refers to the primary or secondary key. */
export interface LocationBasedServicesKeySpecification {
  readonly keyType: string;
}

/** Human-readable description of one provider operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation available for Location Based Services. */
export interface LocationBasedServicesOperation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: OperationDisplay;
}

/** The set of operations available for Location Based Services. */
export interface LocationBasedServicesOperations {
  readonly value?: readonly LocationBasedServicesOperation[];
}

/** A single entry of the `details` array of an {@link ErrorBody}. */
export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Payload returned when an error occurs in the Location Based Service API. */
export interface ErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ErrorDetail[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the required `api-version` query parameter. */
  apiVersion?: string;
  /** Azure subscription id substituted into `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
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
  signal?: AbortSignal;
}

/** Path parameters shared by the account-scoped operations. */
export interface AccountPathParams {
  subscriptionId?: string;
  resourceGroupName: string;
  accountName: string;
}

/** Path parameters of the subscription- and group-scoped operations. */
export interface ResourceGroupPathParams {
  subscriptionId?: string;
  resourceGroupName: string;
}

/** Path parameters of the subscription-scoped operations. */
export interface SubscriptionPathParams {
  subscriptionId?: string;
}

/** Parameters accepted by {@link OrchidClient.accountsMove}. */
export interface MoveParams extends ResourceGroupPathParams {
  body: LocationBasedServicesAccountsMoveRequest;
}

/** Parameters accepted by {@link OrchidClient.accountsCreateOrUpdate}. */
export interface CreateOrUpdateParams extends AccountPathParams {
  body: LocationBasedServicesAccountCreateParameters;
}

/** Parameters accepted by {@link OrchidClient.accountsUpdate}. */
export interface UpdateParams extends AccountPathParams {
  body: LocationBasedServicesAccountUpdateParameters;
}

/** Parameters accepted by {@link OrchidClient.accountsRegenerateKeys}. */
export interface RegenerateKeysParams extends AccountPathParams {
  body: LocationBasedServicesKeySpecification;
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
const DEFAULT_API_VERSION = "2017-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ACCOUNTS_RESOURCE = "/providers/Microsoft.LocationBasedServices/accounts";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: PathValue): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Path parameter must be a finite number");
    }
    return String(value);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (trimmed === "." || trimmed === "..") {
    throw new Error("Path parameter must not be a relative path segment");
  }
  if (trimmed.includes("/") || trimmed.includes("\\")) {
    throw new Error("Path parameter must not contain path separators");
  }
  if (trimmed.includes("?") || trimmed.includes("#")) {
    throw new Error("Path parameter must not contain query or fragment markers");
  }
  return encodeURIComponent(trimmed);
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
 * Typed client for the Azure Location Based Services Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const accounts = await client.accountsListBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET /providers/Microsoft.LocationBasedServices/operations` */
  async accountsListOperations(
    options: RequestOptions = {}
  ): Promise<LocationBasedServicesOperations> {
    return this.request<LocationBasedServicesOperations>(
      "GET",
      "/providers/Microsoft.LocationBasedServices/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.LocationBasedServices/accounts` */
  async accountsListBySubscription(
    params: SubscriptionPathParams = {},
    options: RequestOptions = {}
  ): Promise<LocationBasedServicesAccounts> {
    const subscriptionId = this.subscription(params.subscriptionId);
    return this.request<LocationBasedServicesAccounts>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}${ACCOUNTS_RESOURCE}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts` */
  async accountsListByResourceGroup(
    params: ResourceGroupPathParams,
    options: RequestOptions = {}
  ): Promise<LocationBasedServicesAccounts> {
    return this.request<LocationBasedServicesAccounts>(
      "GET",
      this.accountCollectionPath(params),
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources` */
  async accountsMove(params: MoveParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.resourceGroupBasePath(params)}/moveResources`,
      {},
      params.body,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}` */
  async accountsDelete(params: AccountPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.accountPath(params), {}, undefined, options);
  }

  /** `GET .../accounts/{accountName}` */
  async accountsGet(
    params: AccountPathParams,
    options: RequestOptions = {}
  ): Promise<LocationBasedServicesAccount> {
    return this.request<LocationBasedServicesAccount>(
      "GET",
      this.accountPath(params),
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../accounts/{accountName}` */
  async accountsUpdate(
    params: UpdateParams,
    options: RequestOptions = {}
  ): Promise<LocationBasedServicesAccount> {
    return this.request<LocationBasedServicesAccount>(
      "PATCH",
      this.accountPath(params),
      {},
      params.body,
      options
    );
  }

  /** `PUT .../accounts/{accountName}` */
  async accountsCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<LocationBasedServicesAccount> {
    return this.request<LocationBasedServicesAccount>(
      "PUT",
      this.accountPath(params),
      {},
      params.body,
      options
    );
  }

  /** `POST .../accounts/{accountName}/listKeys` */
  async accountsListKeys(
    params: AccountPathParams,
    options: RequestOptions = {}
  ): Promise<LocationBasedServicesAccountKeys> {
    return this.request<LocationBasedServicesAccountKeys>(
      "POST",
      `${this.accountPath(params)}/listKeys`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../accounts/{accountName}/regenerateKey` */
  async accountsRegenerateKeys(
    params: RegenerateKeysParams,
    options: RequestOptions = {}
  ): Promise<LocationBasedServicesAccountKeys> {
    return this.request<LocationBasedServicesAccountKeys>(
      "POST",
      `${this.accountPath(params)}/regenerateKey`,
      {},
      params.body,
      options
    );
  }

  private subscription(value?: string): string {
    const resolved = value ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("subscriptionId is required");
    }
    return resolved;
  }

  private resourceGroupBasePath(params: ResourceGroupPathParams): string {
    const subscriptionId = this.subscription(params.subscriptionId);
    return `/subscriptions/${encodeSegment(subscriptionId)}/resourceGroups/${encodeSegment(params.resourceGroupName)}`;
  }

  private accountCollectionPath(params: ResourceGroupPathParams): string {
    return `${this.resourceGroupBasePath(params)}${ACCOUNTS_RESOURCE}`;
  }

  private accountPath(params: AccountPathParams): string {
    return `${this.accountCollectionPath(params)}/${encodeSegment(params.accountName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
