/**
 * Zero-dependency TypeScript SDK for the Azure Media Services Accounts API
 * (`apisguru-apis-azure.com-mediaservices-accounts-2018-03-30-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Media Services Accounts OpenAPI document. */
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

/** Operation details. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name: string;
}

/** A collection of Operation items. */
export interface OperationCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly Operation[];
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

/** The storage account details. */
export interface StorageAccount {
  readonly id?: string;
  readonly type: "Primary" | "Secondary";
}

/** Properties of the Media Services account. */
export interface MediaServiceProperties {
  readonly mediaServiceId?: string;
  readonly storageAccounts?: readonly StorageAccount[];
}

/** A Media Services account. */
export interface MediaService {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: MediaServiceProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** A Media Services account as seen from the subscription scope. */
export interface SubscriptionMediaService {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: MediaServiceProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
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

/** The input to the sync storage keys request. */
export interface SyncStorageKeysInput {
  readonly id?: string;
}

/** Constructor options for {@link MediaServicesClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager host. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-03-30-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2018-03-30-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Media Services Accounts management API.
 *
 * @example
 * const client = new MediaServicesClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class MediaServicesClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.Media/operations` - list every Media Services REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationCollection> {
    return this.send<OperationCollection>("GET", "/providers/Microsoft.Media/operations", {
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    locationName: string,
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<EntityNameAvailabilityCheckOutput> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability",
      { subscriptionId, locationName }
    );
    return this.send<EntityNameAvailabilityCheckOutput>("POST", path, {
      body,
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices`. */
  async listBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<SubscriptionMediaServiceCollection> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices", {
      subscriptionId,
    });
    return this.send<SubscriptionMediaServiceCollection>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}`. */
  async getBySubscription(
    subscriptionId: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<SubscriptionMediaService> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}",
      { subscriptionId, accountName }
    );
    return this.send<SubscriptionMediaService>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices`. */
  async list(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<MediaServiceCollection> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
      { subscriptionId, resourceGroupName }
    );
    return this.send<MediaServiceCollection>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}`. */
  async deleteAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}`. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<MediaService> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    return this.send<MediaService>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}`. */
  async update(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: MediaService,
    options: RequestOptions = {}
  ): Promise<MediaService> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    return this.send<MediaService>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}`. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: MediaService,
    options: RequestOptions = {}
  ): Promise<MediaService> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    return this.send<MediaService>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys`. */
  async syncStorageKeys(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: SyncStorageKeysInput,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/syncStorageKeys`;
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  private accountPath(subscriptionId: string, resourceGroupName: string, accountName: string): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      { subscriptionId, resourceGroupName, accountName }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
