/**
 * Zero-dependency TypeScript SDK for the Azure Maps Resource Provider
 * (`apisguru-apis-azure.com-maps-maps-management-2017-01-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Maps/operations", operationId: "Accounts_ListOperations" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts",
    operationId: "Accounts_ListBySubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
    operationId: "Accounts_Move",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts",
    operationId: "Accounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/listKeys",
    operationId: "Accounts_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/regenerateKey",
    operationId: "Accounts_RegenerateKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The SKU of a Maps Account. */
export interface Sku {
  readonly name: string;
  readonly tier?: string;
}

/** Additional Maps Account properties. */
export interface MapsAccountProperties {
  readonly "x-ms-client-id"?: string;
}

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An Azure resource representing access to a suite of Maps REST APIs. */
export interface MapsAccount extends Resource {
  readonly location?: string;
  readonly properties?: MapsAccountProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** A list of Maps Accounts. */
export interface MapsAccounts {
  readonly value?: readonly MapsAccount[];
}

/** Parameters used to create a new Maps Account. */
export interface MapsAccountCreateParameters {
  readonly location: string;
  readonly sku: Sku;
  readonly tags?: Record<string, string>;
}

/** Parameters used to update an existing Maps Account. */
export interface MapsAccountUpdateParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The set of keys which can be used to access the Maps REST APIs. */
export interface MapsAccountKeys {
  readonly id?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Whether the regenerate operation refers to the primary or secondary key. */
export interface MapsKeySpecification {
  readonly keyType: "primary" | "secondary";
}

/** The description of what resources to move between resource groups. */
export interface MapsAccountsMoveRequest {
  readonly targetResourceGroup: string;
  readonly resourceIds: readonly string[];
}

/** The human-readable description of a Maps operation. */
export interface MapsOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation available for Maps. */
export interface MapsOperation {
  readonly display?: MapsOperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** The set of operations available for Maps. */
export interface MapsOperations {
  readonly value?: readonly MapsOperation[];
}

/** One detail entry of an error response. */
export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error payload returned by the Maps management API. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorDetail[];
  readonly message?: string;
  readonly target?: string;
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

/** Options accepted by the operations listing. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by the subscription-wide account listing. */
export interface AccountsListBySubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group-wide account listing. */
export interface AccountsListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the account move operation. */
export interface AccountsMoveParams {
  subscriptionId: string;
  resourceGroupName: string;
  body: MapsAccountsMoveRequest;
  apiVersion?: string;
}

/** Options accepted by the single-account operations. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Options accepted by `Accounts_CreateOrUpdate`. */
export interface AccountsCreateOrUpdateParams extends AccountParams {
  body: MapsAccountCreateParameters;
}

/** Options accepted by `Accounts_Update`. */
export interface AccountsUpdateParams extends AccountParams {
  body: MapsAccountUpdateParameters;
}

/** Options accepted by `Accounts_RegenerateKeys`. */
export interface AccountsRegenerateKeysParams extends AccountParams {
  body: MapsKeySpecification;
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
 * Typed client for the Azure Maps Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.accountsListBySubscription({ subscriptionId: sub });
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

  /** `GET /providers/Microsoft.Maps/operations` — list Maps Resource Provider operations. */
  async accountsListOperations(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<MapsOperations> {
    return this.request<MapsOperations>(
      "GET",
      "/providers/Microsoft.Maps/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts` — all Maps Accounts in a subscription. */
  async accountsListBySubscription(
    params: AccountsListBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<MapsAccounts> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Maps/accounts`;
    return this.request<MapsAccounts>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../resourceGroups/{resourceGroupName}/moveResources` — move Maps Accounts between resource groups. */
  async accountsMove(params: AccountsMoveParams, options: RequestOptions = {}): Promise<undefined> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/moveResources`;
    return this.request<undefined>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts` — accounts in a resource group. */
  async accountsListByResourceGroup(
    params: AccountsListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<MapsAccounts> {
    return this.request<MapsAccounts>(
      "GET",
      this.groupPath(params.subscriptionId, params.resourceGroupName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}` — get a Maps Account. */
  async accountsGet(params: AccountParams, options: RequestOptions = {}): Promise<MapsAccount> {
    return this.request<MapsAccount>(
      "GET",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../accounts/{accountName}` — create or update a Maps Account. */
  async accountsCreateOrUpdate(
    params: AccountsCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<MapsAccount> {
    return this.request<MapsAccount>(
      "PUT",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../accounts/{accountName}` — update the SKU or tags of a Maps Account. */
  async accountsUpdate(params: AccountsUpdateParams, options: RequestOptions = {}): Promise<MapsAccount> {
    return this.request<MapsAccount>(
      "PATCH",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}` — delete a Maps Account. */
  async accountsDelete(params: AccountParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../accounts/{accountName}/listKeys` — get the keys used with the Maps REST APIs. */
  async accountsListKeys(params: AccountParams, options: RequestOptions = {}): Promise<MapsAccountKeys> {
    return this.request<MapsAccountKeys>(
      "POST",
      `${this.accountPath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../accounts/{accountName}/regenerateKey` — regenerate the primary or secondary key. */
  async accountsRegenerateKeys(
    params: AccountsRegenerateKeysParams,
    options: RequestOptions = {}
  ): Promise<MapsAccountKeys> {
    return this.request<MapsAccountKeys>(
      "POST",
      `${this.accountPath(params)}/regenerateKey`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private groupPath(subscriptionId: string, resourceGroupName: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Maps/accounts"
    );
  }

  private accountPath(params: AccountParams): string {
    return `${this.groupPath(params.subscriptionId, params.resourceGroupName)}/${encodeSegment(
      params.accountName,
      "accountName"
    )}`;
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
