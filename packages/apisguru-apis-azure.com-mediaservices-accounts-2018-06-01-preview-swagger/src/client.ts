/**
 * Zero-dependency TypeScript SDK for the Azure Media Services account API
 * (`apisguru-apis-azure.com-mediaservices-accounts-2018-06-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Media/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability",
    operationId: "Locations_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices",
    operationId: "Mediaservices_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}",
    operationId: "Mediaservices_GetBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
    operationId: "Mediaservices_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
    operationId: "Mediaservices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
    operationId: "Mediaservices_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
    operationId: "Mediaservices_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
    operationId: "Mediaservices_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys",
    operationId: "Mediaservices_SyncStorageKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Operation details. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** An operation supported by Media Services. */
export interface Operation {
  name: string;
  display?: OperationDisplay;
}

/** A page of Media Services operations. */
export interface OperationCollection {
  value?: Operation[];
  "@odata.nextLink"?: string;
}

/** The input to the check name availability request. */
export interface CheckNameAvailabilityInput {
  name?: string;
  type?: string;
}

/** The response from the check name availability request. */
export interface EntityNameAvailabilityCheckOutput {
  nameAvailable: boolean;
  reason?: string;
  message?: string;
}

/** The storage account details. */
export interface StorageAccount {
  type: "Primary" | "Secondary";
  id?: string;
}

/** Properties of the Media Services account. */
export interface MediaServiceProperties {
  mediaServiceId?: string;
  storageAccounts?: StorageAccount[];
}

/** A Media Services account. */
export interface MediaService extends ArmResource {
  properties?: MediaServiceProperties;
}

/** A page of Media Services accounts. */
export interface MediaServiceCollection {
  value?: MediaService[];
  "@odata.nextLink"?: string;
}

/** A page of subscription-scoped Media Services accounts. */
export interface SubscriptionMediaServiceCollection {
  value?: SubscriptionMediaService[];
  "@odata.nextLink"?: string;
}

/** A subscription-scoped Media Services account. */
export interface SubscriptionMediaService extends ArmResource {
  properties?: MediaServiceProperties;
}

/** The input to the sync storage keys request. */
export interface SyncStorageKeysInput {
  id?: string;
}

/** Information about an error. */
export interface ODataError {
  code?: string;
  message?: string;
  target?: string;
  details?: ODataError[];
}

/** The API error envelope. */
export interface ApiErrorBody {
  error?: ODataError;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2018-06-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by the list operations. */
export interface ListParams {
  subscriptionId?: string;
}

/** Path parameters shared by the resource-group scoped operations. */
export interface AccountPathParams {
  subscriptionId?: string;
  resourceGroupName: string;
  accountName: string;
}

/** Options accepted by `checkNameAvailability`. */
export interface CheckNameAvailabilityParams {
  subscriptionId?: string;
  locationName: string;
  body: CheckNameAvailabilityInput;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Media Services account API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const accounts = await client.listMediaServicesByResourceGroup({ resourceGroupName: "contoso" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private accountPath(params: AccountPathParams): string {
    const sub = this.subscriptionOf(params.subscriptionId);
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      params.resourceGroupName
    )}/providers/Microsoft.Media/mediaservices/${encodeSegment(params.accountName)}`;
  }

  /** `GET /providers/Microsoft.Media/operations` — list all Media Services operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationCollection> {
    return this.request<OperationCollection>("GET", "/providers/Microsoft.Media/operations", {}, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability`. */
  async checkNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<EntityNameAvailabilityCheckOutput> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<EntityNameAvailabilityCheckOutput>(
      "POST",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Media/locations/${encodeSegment(
        params.locationName
      )}/checkNameAvailability`,
      {},
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices`. */
  async listMediaServicesBySubscription(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionMediaServiceCollection> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<SubscriptionMediaServiceCollection>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Media/mediaservices`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}`. */
  async getMediaServiceBySubscription(
    accountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SubscriptionMediaService> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<SubscriptionMediaService>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Media/mediaservices/${encodeSegment(accountName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices`. */
  async listMediaServicesByResourceGroup(
    params: { resourceGroupName: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<MediaServiceCollection> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<MediaServiceCollection>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        params.resourceGroupName
      )}/providers/Microsoft.Media/mediaservices`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../mediaservices/{accountName}` — delete a Media Services account. */
  async deleteMediaService(params: AccountPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.accountPath(params), {}, undefined, options);
  }

  /** `GET .../mediaservices/{accountName}` — get a Media Services account. */
  async getMediaService(params: AccountPathParams, options: RequestOptions = {}): Promise<MediaService> {
    return this.request<MediaService>("GET", this.accountPath(params), {}, undefined, options);
  }

  /** `PATCH .../mediaservices/{accountName}` — update a Media Services account. */
  async updateMediaService(
    params: AccountPathParams,
    body: MediaService,
    options: RequestOptions = {}
  ): Promise<MediaService> {
    return this.request<MediaService>("PATCH", this.accountPath(params), {}, body, options);
  }

  /** `PUT .../mediaservices/{accountName}` — create or update a Media Services account. */
  async createOrUpdateMediaService(
    params: AccountPathParams,
    body: MediaService,
    options: RequestOptions = {}
  ): Promise<MediaService> {
    return this.request<MediaService>("PUT", this.accountPath(params), {}, body, options);
  }

  /** `POST .../mediaservices/{accountName}/syncStorageKeys` — synchronize storage account keys. */
  async syncStorageKeys(
    params: AccountPathParams,
    body: SyncStorageKeysInput,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", `${this.accountPath(params)}/syncStorageKeys`, {}, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
