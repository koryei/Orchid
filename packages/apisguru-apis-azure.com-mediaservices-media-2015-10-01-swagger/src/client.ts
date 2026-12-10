/**
 * Zero-dependency TypeScript SDK for the Azure Media Services management API
 * (`apisguru-apis-azure.com-mediaservices-media-2015-10-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/CheckNameAvailability",
    operationId: "MediaService_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
    operationId: "MediaService_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
    operationId: "MediaService_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
    operationId: "MediaService_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
    operationId: "MediaService_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
    operationId: "MediaService_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/listKeys",
    operationId: "MediaService_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/regenerateKey",
    operationId: "MediaService_RegenerateKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/syncStorageKeys",
    operationId: "MediaService_SyncStorageKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Azure Resource Manager resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** A Media Services REST API endpoint. */
export interface ApiEndpoint {
  readonly endpoint?: string;
  readonly majorVersion?: string;
}

/** A storage account associated with a Media Service. */
export interface StorageAccount {
  readonly id: string;
  readonly isPrimary: boolean;
}

/** Extra properties of a Media Service resource. */
export interface MediaServiceProperties {
  readonly apiEndpoints?: readonly ApiEndpoint[];
  readonly storageAccounts?: readonly StorageAccount[];
}

/** The properties of a Media Service resource. */
export interface MediaService extends Resource {
  readonly properties?: MediaServiceProperties;
}

/** The collection of Media Service resources. */
export interface MediaServiceCollection {
  readonly value?: readonly MediaService[];
}

/** The object that represents an operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Media Services REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of the request to list Media Services operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** The request body for CheckNameAvailability API. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: "mediaservices";
}

/** The response body for CheckNameAvailability API. */
export interface CheckNameAvailabilityOutput {
  readonly nameAvailable?: boolean;
  readonly reason?: "None" | "Invalid" | "AlreadyExists" | string;
  readonly message?: string;
}

/** The response body for a ListKeys API. */
export interface ServiceKeys {
  readonly primaryAuthEndpoint?: string;
  readonly primaryKey?: string;
  readonly scope?: string;
  readonly secondaryAuthEndpoint?: string;
  readonly secondaryKey?: string;
}

/** The request body for a RegenerateKey API. */
export interface RegenerateKeyInput {
  readonly keyType: "Primary" | "Secondary";
}

/** The response body for a RegenerateKey API. */
export interface RegenerateKeyOutput {
  readonly key?: string;
}

/** The request body for a SyncStorageKeys API. */
export interface SyncStorageKeysInput {
  readonly id: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `api-version` query parameter (default `2015-10-01`). */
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

/** Query parameters shared by every operation (`api-version` is required). */
export interface ApiVersionOptions {
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2015-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Media Services management API.
 *
 * @example
 * const client = new OrchidClient();
 * const operations = await client.listOperations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Media/operations` — list available operations. */
  async listOperations(
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", SDK_ENDPOINTS[0]!.path, {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: params.signal,
    });
  }

  /** `POST .../CheckNameAvailability` — check whether a Media Service name is available. */
  async checkNameAvailability(
    subscriptionId: string,
    body: CheckNameAvailabilityInput,
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Media/CheckNameAvailability",
      {
        pathParams: { subscriptionId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body,
        signal: params.signal,
      }
    );
  }

  /** `GET .../mediaservices` — list every Media Service in a resource group. */
  async listMediaServices(
    subscriptionId: string,
    resourceGroupName: string,
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<MediaServiceCollection> {
    return this.request<MediaServiceCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
      {
        pathParams: { subscriptionId, resourceGroupName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        signal: params.signal,
      }
    );
  }

  /** `GET .../mediaservices/{mediaServiceName}` — get a Media Service. */
  async getMediaService(
    subscriptionId: string,
    resourceGroupName: string,
    mediaServiceName: string,
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<MediaService> {
    return this.request<MediaService>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
      {
        pathParams: { subscriptionId, resourceGroupName, mediaServiceName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        signal: params.signal,
      }
    );
  }

  /** `PUT .../mediaservices/{mediaServiceName}` — create a Media Service. */
  async createMediaService(
    subscriptionId: string,
    resourceGroupName: string,
    mediaServiceName: string,
    body: MediaService,
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<MediaService> {
    return this.request<MediaService>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
      {
        pathParams: { subscriptionId, resourceGroupName, mediaServiceName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body,
        signal: params.signal,
      }
    );
  }

  /** `PATCH .../mediaservices/{mediaServiceName}` — update a Media Service. */
  async updateMediaService(
    subscriptionId: string,
    resourceGroupName: string,
    mediaServiceName: string,
    body: MediaService,
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<MediaService> {
    return this.request<MediaService>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
      {
        pathParams: { subscriptionId, resourceGroupName, mediaServiceName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body,
        signal: params.signal,
      }
    );
  }

  /** `DELETE .../mediaservices/{mediaServiceName}` — delete a Media Service. */
  async deleteMediaService(
    subscriptionId: string,
    resourceGroupName: string,
    mediaServiceName: string,
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
      {
        pathParams: { subscriptionId, resourceGroupName, mediaServiceName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        signal: params.signal,
      }
    );
  }

  /** `POST .../mediaservices/{mediaServiceName}/listKeys` — list Media Service keys. */
  async listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    mediaServiceName: string,
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<ServiceKeys> {
    return this.request<ServiceKeys>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/listKeys",
      {
        pathParams: { subscriptionId, resourceGroupName, mediaServiceName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        signal: params.signal,
      }
    );
  }

  /** `POST .../mediaservices/{mediaServiceName}/regenerateKey` — regenerate a key. */
  async regenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    mediaServiceName: string,
    body: RegenerateKeyInput,
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<RegenerateKeyOutput> {
    return this.request<RegenerateKeyOutput>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/regenerateKey",
      {
        pathParams: { subscriptionId, resourceGroupName, mediaServiceName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body,
        signal: params.signal,
      }
    );
  }

  /** `POST .../mediaservices/{mediaServiceName}/syncStorageKeys` — sync storage keys. */
  async syncStorageKeys(
    subscriptionId: string,
    resourceGroupName: string,
    mediaServiceName: string,
    body: SyncStorageKeysInput,
    params: ApiVersionOptions & RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/syncStorageKeys",
      {
        pathParams: { subscriptionId, resourceGroupName, mediaServiceName },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body,
        signal: params.signal,
      }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    ctx: {
      readonly pathParams?: Readonly<Record<string, string>>;
      readonly query?: Readonly<Record<string, QueryValue>>;
      readonly body?: unknown;
      readonly signal?: AbortSignal;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, ctx.pathParams, ctx.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      ctx.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (ctx.body !== undefined && method !== "GET" && method !== "HEAD") {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(ctx.body);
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
        ctx.signal?.removeEventListener("abort", forwardAbort);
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
