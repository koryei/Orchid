/**
 * Zero-dependency TypeScript SDK for the Azure Media Services Accounts API
 * (`apisguru-apis-azure.com-mediaservices-accounts-2018-07-01-swagger`).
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

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** The type of a Media Services storage account. */
export type StorageAccountType = "Primary" | "Secondary";

/** A storage account attached to a Media Services account. */
export interface StorageAccount {
  readonly id?: string;
  readonly type: StorageAccountType;
}

/** Properties of a Media Services account. */
export interface MediaServiceProperties {
  readonly mediaServiceId?: string;
  readonly storageAccounts?: readonly StorageAccount[];
}

/** A Media Services account (resource group scoped). */
export interface MediaService {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: MediaServiceProperties;
}

/** A Media Services account (subscription scoped). */
export interface SubscriptionMediaService {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: MediaServiceProperties;
}

/** A collection of MediaService items. */
export interface MediaServiceCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly MediaService[];
}

/** A collection of SubscriptionMediaService items. */
export interface SubscriptionMediaServiceCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly SubscriptionMediaService[];
}

/** Details of an operation performed by the service. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A metric dimension. */
export interface MetricDimension {
  readonly displayName?: string;
  readonly name?: string;
  readonly toBeExportedForShoebox?: boolean;
}

/** A metric emitted by the service. */
export interface Metric {
  readonly aggregationType?: string;
  readonly dimensions?: readonly MetricDimension[];
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly name?: string;
  readonly unit?: string;
}

/** The service metric specifications. */
export interface ServiceSpecification {
  readonly metricSpecifications?: readonly Metric[];
}

/** Metric properties of an operation. */
export interface MetricProperties {
  readonly serviceSpecification?: ServiceSpecification;
}

/** An operation exposed by the resource provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name: string;
  readonly origin?: string;
  readonly properties?: MetricProperties;
}

/** A collection of Operation items. */
export interface OperationCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly Operation[];
}

/** Information about an error. */
export interface ODataError {
  readonly code?: string;
  readonly details?: readonly ODataError[];
  readonly message?: string;
  readonly target?: string;
}

/** The API error envelope. */
export interface ApiErrorBody {
  readonly error?: ODataError;
}

/** The input to the check name availability request. */
export interface CheckNameAvailabilityInput {
  readonly name?: string;
  readonly type?: string;
}

/** The response from the check name availability request. */
export interface EntityNameAvailabilityCheckOutput {
  readonly message?: string;
  readonly nameAvailable: boolean;
  readonly reason?: string;
}

/** The input to the sync storage keys request. */
export interface SyncStorageKeysInput {
  readonly id?: string;
}

/** Constructor options for {@link MediaServicesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-07-01`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization`. */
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
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeName(value: string): string {
  if (!NAME_PATTERN.test(value)) {
    throw new Error(`Invalid name: ${value}`);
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
 * Typed client for the Azure Media Services Accounts API.
 *
 * @example
 * const client = new MediaServicesClient({ accessToken: process.env.AZURE_TOKEN });
 * const accounts = await client.mediaservicesList("contoso", "0000-0000");
 */
export class MediaServicesClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Media/operations` — list every Media Services operation. */
  async operationsList(options: RequestOptions = {}): Promise<OperationCollection> {
    return this.request<OperationCollection>(
      "GET",
      "/providers/Microsoft.Media/operations",
      {},
      undefined,
      options
    );
  }

  /**
   * `POST /subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability`
   * — check whether a Media Services account name is available.
   */
  async locationsCheckNameAvailability(
    subscriptionId: string,
    locationName: string,
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<EntityNameAvailabilityCheckOutput> {
    return this.request<EntityNameAvailabilityCheckOutput>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability",
      { subscriptionId: sanitizeName(subscriptionId), locationName: sanitizeName(locationName) },
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices` — list accounts of a subscription. */
  async mediaservicesListBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<SubscriptionMediaServiceCollection> {
    return this.request<SubscriptionMediaServiceCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices",
      { subscriptionId: sanitizeName(subscriptionId) },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}` — read an account by subscription. */
  async mediaservicesGetBySubscription(
    subscriptionId: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<SubscriptionMediaService> {
    return this.request<SubscriptionMediaService>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}",
      { subscriptionId: sanitizeName(subscriptionId), accountName: sanitizeName(accountName) },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices` — list accounts of a resource group. */
  async mediaservicesList(
    resourceGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<MediaServiceCollection> {
    return this.request<MediaServiceCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
      {
        subscriptionId: sanitizeName(subscriptionId),
        resourceGroupName: sanitizeName(resourceGroupName),
      },
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}` — delete an account. */
  async mediaservicesDelete(
    resourceGroupName: string,
    accountName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      {
        subscriptionId: sanitizeName(subscriptionId),
        resourceGroupName: sanitizeName(resourceGroupName),
        accountName: sanitizeName(accountName),
      },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}` — read an account. */
  async mediaservicesGet(
    resourceGroupName: string,
    accountName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<MediaService> {
    return this.request<MediaService>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      {
        subscriptionId: sanitizeName(subscriptionId),
        resourceGroupName: sanitizeName(resourceGroupName),
        accountName: sanitizeName(accountName),
      },
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}` — update an account. */
  async mediaservicesUpdate(
    resourceGroupName: string,
    accountName: string,
    subscriptionId: string,
    body: MediaService,
    options: RequestOptions = {}
  ): Promise<MediaService> {
    return this.request<MediaService>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      {
        subscriptionId: sanitizeName(subscriptionId),
        resourceGroupName: sanitizeName(resourceGroupName),
        accountName: sanitizeName(accountName),
      },
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}` — create or update an account. */
  async mediaservicesCreateOrUpdate(
    resourceGroupName: string,
    accountName: string,
    subscriptionId: string,
    body: MediaService,
    options: RequestOptions = {}
  ): Promise<MediaService> {
    return this.request<MediaService>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      {
        subscriptionId: sanitizeName(subscriptionId),
        resourceGroupName: sanitizeName(resourceGroupName),
        accountName: sanitizeName(accountName),
      },
      body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys` — synchronize storage account keys. */
  async mediaservicesSyncStorageKeys(
    resourceGroupName: string,
    accountName: string,
    subscriptionId: string,
    body: SyncStorageKeysInput,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys",
      {
        subscriptionId: sanitizeName(subscriptionId),
        resourceGroupName: sanitizeName(resourceGroupName),
        accountName: sanitizeName(accountName),
      },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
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

/** Convenience factory mirroring `new MediaServicesClient(options)`. */
export function createClient(options: ClientOptions = {}): MediaServicesClient {
  return new MediaServicesClient(options);
}
