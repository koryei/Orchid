/**
 * Zero-dependency TypeScript SDK for the Azure Windows Extended Security
 * Updates (Windows.ESU) Resource Provider
 * (`apisguru-apis-azure.com-windowsesu-2019-09-16-preview-swagger`).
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
  {
    method: "GET",
    path: "/providers/Microsoft.WindowsESU/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.WindowsESU/multipleActivationKeys",
    operationId: "MultipleActivationKeys_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys",
    operationId: "MultipleActivationKeys_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}",
    operationId: "MultipleActivationKeys_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}",
    operationId: "MultipleActivationKeys_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}",
    operationId: "MultipleActivationKeys_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}",
    operationId: "MultipleActivationKeys_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operating system for which a MAK key is requested. */
export type OsType = "Windows7" | "WindowsServer2008" | "WindowsServer2008R2";

/** Provisioning state of a MAK key resource. */
export type ProvisioningState = "Succeeded" | "Failed" | "Canceled" | "Accepted" | "Provisioning";

/** Type of support attached to a MAK key. */
export type SupportType = "SupplementalServicing" | "PremiumAssurance";

/** Meta data about an operation used for display in the portal. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation details. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** List of available REST API operations. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** MAK key specific properties. */
export interface MultipleActivationKeyProperties {
  readonly agreementNumber?: string;
  readonly expirationDate?: string;
  readonly installedServerNumber?: number;
  readonly isEligible?: boolean;
  readonly multipleActivationKey?: string;
  readonly osType?: OsType;
  readonly provisioningState?: ProvisioningState;
  readonly supportType?: SupportType;
}

/** MAK key details. */
export interface MultipleActivationKey {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties?: MultipleActivationKeyProperties;
}

/** MAK key details for an update (PATCH) request. */
export interface MultipleActivationKeyUpdate {
  readonly tags?: Record<string, string>;
}

/** List of MAK keys. */
export interface MultipleActivationKeyList {
  readonly nextLink?: string;
  readonly value?: readonly MultipleActivationKey[];
}

/** Error definition. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly details?: readonly ErrorDefinition[];
  readonly message?: string;
}

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorDefinition;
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

/** Options accepted by `MultipleActivationKeys_List`. */
export interface MultipleActivationKeysListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `MultipleActivationKeys_ListByResourceGroup`. */
export interface MultipleActivationKeysListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-key operations. */
export interface MultipleActivationKeyParams {
  subscriptionId: string;
  resourceGroupName: string;
  multipleActivationKeyName: string;
  apiVersion?: string;
}

/** Options accepted by `MultipleActivationKeys_Update`. */
export interface MultipleActivationKeyUpdateParams extends MultipleActivationKeyParams {
  body: MultipleActivationKeyUpdate;
}

/** Options accepted by `MultipleActivationKeys_Create`. */
export interface MultipleActivationKeyCreateParams extends MultipleActivationKeyParams {
  body: MultipleActivationKey;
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
const DEFAULT_API_VERSION = "2019-09-16-preview";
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
 * Typed client for the Azure Windows.ESU Resource Provider.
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

  /** `GET /providers/Microsoft.WindowsESU/operations` — list available Windows.ESU provider operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationList> {
    return this.request<OperationList>(
      "GET",
      "/providers/Microsoft.WindowsESU/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.WindowsESU/multipleActivationKeys`
   * — list all MAK keys created for a subscription.
   */
  async multipleActivationKeysList(
    params: MultipleActivationKeysListParams,
    options: RequestOptions = {}
  ): Promise<MultipleActivationKeyList> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.WindowsESU/multipleActivationKeys";
    return this.request<MultipleActivationKeyList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys`
   * — list all MAK keys in a resource group.
   */
  async multipleActivationKeysListByResourceGroup(
    params: MultipleActivationKeysListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<MultipleActivationKeyList> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.WindowsESU/multipleActivationKeys";
    return this.request<MultipleActivationKeyList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../multipleActivationKeys/{multipleActivationKeyName}` — get a MAK key. */
  async multipleActivationKeysGet(
    params: MultipleActivationKeyParams,
    options: RequestOptions = {}
  ): Promise<MultipleActivationKey> {
    return this.request<MultipleActivationKey>(
      "GET",
      this.keyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../multipleActivationKeys/{multipleActivationKeyName}` — create a MAK key. */
  async multipleActivationKeysCreate(
    params: MultipleActivationKeyCreateParams,
    options: RequestOptions = {}
  ): Promise<MultipleActivationKey> {
    return this.request<MultipleActivationKey>(
      "PUT",
      this.keyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../multipleActivationKeys/{multipleActivationKeyName}` — update a MAK key. */
  async multipleActivationKeysUpdate(
    params: MultipleActivationKeyUpdateParams,
    options: RequestOptions = {}
  ): Promise<MultipleActivationKey> {
    return this.request<MultipleActivationKey>(
      "PATCH",
      this.keyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../multipleActivationKeys/{multipleActivationKeyName}` — delete a MAK key. */
  async multipleActivationKeysDelete(
    params: MultipleActivationKeyParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.keyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private keyPath(params: MultipleActivationKeyParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.WindowsESU/multipleActivationKeys" +
      `/${encodeSegment(params.multipleActivationKeyName, "multipleActivationKeyName")}`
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
