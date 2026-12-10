/**
 * Zero-dependency TypeScript SDK for the Azure Mixed Reality Resource
 * Provider (`apisguru-apis-azure.com-mixedreality-2019-02-28-preview-swagger`).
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
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.MixedReality/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/locations/{location}/checkNameAvailability",
    operationId: "CheckNameAvailabilityLocal",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
    operationId: "SpatialAnchorsAccounts_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
    operationId: "SpatialAnchorsAccounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}",
    operationId: "SpatialAnchorsAccounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}",
    operationId: "SpatialAnchorsAccounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}",
    operationId: "SpatialAnchorsAccounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}",
    operationId: "SpatialAnchorsAccounts_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}/keys",
    operationId: "SpatialAnchorsAccounts_GetKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}/keys",
    operationId: "SpatialAnchorsAccounts_RegenerateKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Whether or not the name is available (serialized as a string by the service). */
export type NameAvailability = "true" | "false";

/** Reason a name is unavailable. */
export type NameUnavailableReason = "Invalid" | "AlreadyExists";

/** Serial number of the Spatial Anchors key to regenerate. */
export type Serial = 1 | 2;

/** Display metadata of one Mixed Reality RP operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Resource Provider operations. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Check Name Availability Request. */
export interface CheckNameAvailabilityRequest {
  readonly name: string;
  readonly type: string;
}

/** Check Name Availability Response. */
export interface CheckNameAvailabilityResponse {
  readonly message?: string;
  readonly nameAvailable: NameAvailability;
  readonly reason?: NameUnavailableReason;
}

/** Response on Error. */
export interface ErrorResponse {
  readonly code: string;
  readonly details?: string;
  readonly message: string;
  readonly target?: string;
}

/** Spatial Anchors Account Customize Properties. */
export interface SpatialAnchorsAccountProperties {
  readonly accountDomain?: string;
  readonly accountId?: string;
}

/** SpatialAnchorsAccount Response. */
export interface SpatialAnchorsAccount {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: SpatialAnchorsAccountProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to get resource collection. */
export interface SpatialAnchorsAccountList {
  readonly nextLink?: string;
  readonly value?: readonly SpatialAnchorsAccount[];
}

/** Spatial Anchors Account Regenerate Key request. */
export interface SpatialAnchorsAccountKeyRegenerateRequest {
  readonly serial?: Serial;
}

/** Spatial Anchors Account Keys. */
export interface SpatialAnchorsAccountKeys {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `CheckNameAvailabilityLocal`. */
export interface CheckNameAvailabilityLocalParams {
  subscriptionId: string;
  location: string;
  body: CheckNameAvailabilityRequest;
  apiVersion?: string;
}

/** Options accepted by the subscription-wide list operation. */
export interface ListBySubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group list operation. */
export interface ListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the single-account operations. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  spatialAnchorsAccountName: string;
  apiVersion?: string;
}

/** Options accepted by `SpatialAnchorsAccounts_Create`. */
export interface CreateAccountParams extends AccountParams {
  body: SpatialAnchorsAccount;
}

/** Options accepted by `SpatialAnchorsAccounts_Update`. */
export interface UpdateAccountParams extends AccountParams {
  body: SpatialAnchorsAccount;
}

/** Options accepted by `SpatialAnchorsAccounts_RegenerateKeys`. */
export interface RegenerateKeysParams extends AccountParams {
  body: SpatialAnchorsAccountKeyRegenerateRequest;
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
const DEFAULT_API_VERSION = "2019-02-28-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDER = "/providers/Microsoft.MixedReality";
const ACCOUNTS = `${PROVIDER}/spatialAnchorsAccounts`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Mixed Reality Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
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

  /** `GET /providers/Microsoft.MixedReality/operations` — expose available operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationList> {
    return this.request<OperationList>(
      "GET",
      `${PROVIDER}/operations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check name availability for global uniqueness. */
  async checkNameAvailabilityLocal(
    params: CheckNameAvailabilityLocalParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResponse> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `${PROVIDER}/locations/${encodeSegment(params.location, "location")}/checkNameAvailability`;
    return this.request<CheckNameAvailabilityResponse>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts` */
  async spatialAnchorsAccountsListBySubscription(
    params: ListBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccountList> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${ACCOUNTS}`;
    return this.request<SpatialAnchorsAccountList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts` */
  async spatialAnchorsAccountsListByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccountList> {
    const path = `${this.groupPath(params)}${ACCOUNTS}`;
    return this.request<SpatialAnchorsAccountList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../spatialAnchorsAccounts/{spatialAnchorsAccountName}` — retrieve an account. */
  async spatialAnchorsAccountsGet(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccount> {
    return this.request<SpatialAnchorsAccount>(
      "GET",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../spatialAnchorsAccounts/{spatialAnchorsAccountName}` — create or update an account. */
  async spatialAnchorsAccountsCreate(
    params: CreateAccountParams,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccount> {
    return this.request<SpatialAnchorsAccount>(
      "PUT",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../spatialAnchorsAccounts/{spatialAnchorsAccountName}` — update an account. */
  async spatialAnchorsAccountsUpdate(
    params: UpdateAccountParams,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccount> {
    return this.request<SpatialAnchorsAccount>(
      "PATCH",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../spatialAnchorsAccounts/{spatialAnchorsAccountName}` — delete an account. */
  async spatialAnchorsAccountsDelete(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../spatialAnchorsAccounts/{spatialAnchorsAccountName}/keys` — get both account keys. */
  async spatialAnchorsAccountsGetKeys(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccountKeys> {
    return this.request<SpatialAnchorsAccountKeys>(
      "GET",
      `${this.accountPath(params)}/keys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../spatialAnchorsAccounts/{spatialAnchorsAccountName}/keys` — regenerate one account key. */
  async spatialAnchorsAccountsRegenerateKeys(
    params: RegenerateKeysParams,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccountKeys> {
    return this.request<SpatialAnchorsAccountKeys>(
      "POST",
      `${this.accountPath(params)}/keys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private groupPath(params: ListByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}`
    );
  }

  private accountPath(params: AccountParams): string {
    return (
      `${this.groupPath(params)}${ACCOUNTS}` +
      `/${encodeSegment(params.spatialAnchorsAccountName, "spatialAnchorsAccountName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
