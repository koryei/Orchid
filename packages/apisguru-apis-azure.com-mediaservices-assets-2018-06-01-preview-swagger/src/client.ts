/**
 * Zero-dependency TypeScript SDK for the Azure Media Services Assets API
 * (`apisguru-apis-azure.com-mediaservices-assets-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Media Services Assets OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets",
    operationId: "Assets_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}",
    operationId: "Assets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}",
    operationId: "Assets_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}",
    operationId: "Assets_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}",
    operationId: "Assets_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}/getEncryptionKey",
    operationId: "Assets_GetEncryptionKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}/listContainerSas",
    operationId: "Assets_ListContainerSas",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Storage encryption format of an Asset. */
export type AssetStorageEncryptionFormat = "None" | "MediaStorageClientEncryption";

/** The Asset properties. */
export interface AssetProperties {
  readonly alternateId?: string;
  readonly assetId?: string;
  readonly container?: string;
  readonly created?: string;
  readonly description?: string;
  readonly lastModified?: string;
  readonly storageAccountName?: string;
  readonly storageEncryptionFormat?: AssetStorageEncryptionFormat;
}

/** An Asset. */
export interface Asset {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AssetProperties;
}

/** A collection of Asset items. */
export interface AssetCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly Asset[];
}

/** The Asset Storage container SAS URLs. */
export interface AssetContainerSas {
  readonly assetContainerSasUrls?: readonly string[];
}

/** The Asset Storage encryption key. */
export interface AssetStorageEncryptionKey {
  readonly storageEncryptionKey?: string;
}

/** Permissions to set on a SAS URL. */
export type AssetContainerPermission = "Read" | "ReadWrite" | "ReadWriteDelete";

/** The parameters to the list SAS request. */
export interface ListContainerSasInput {
  readonly expiryTime?: string;
  readonly permissions?: AssetContainerPermission;
}

/** Information about an error. */
export interface ODataError {
  readonly code?: string;
  readonly details?: readonly ODataError[];
  readonly message?: string;
  readonly target?: string;
}

/** The API error. */
export interface ApiErrorBody {
  readonly error?: ODataError;
}

/** Parameters accepted by {@link MediaServicesAssetsClient.listAssets}. */
export interface ListAssetsParams {
  readonly filter?: string;
  readonly top?: number;
  readonly orderBy?: string;
}

/** Constructor options for {@link MediaServicesAssetsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01-preview`. */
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Path scope shared by every operation of this API. */
interface AccountScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Account scope plus the Asset name. */
interface AssetScope extends AccountScope {
  readonly assetName: string;
}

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

const ACCOUNTS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets";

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
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Path traversal segment rejected: ${key}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Media Services Assets management API.
 *
 * @example
 * const client = new MediaServicesAssetsClient({ token: process.env.AZURE_TOKEN });
 * const assets = await client.listAssets({ subscriptionId, resourceGroupName, accountName });
 */
export class MediaServicesAssetsClient {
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

  /** `GET .../assets` - List Assets in the Media Services account. */
  async listAssets(
    scope: AccountScope,
    params: ListAssetsParams = {},
    options: RequestOptions = {}
  ): Promise<AssetCollection> {
    const path = fillPath(ACCOUNTS_BASE, { ...scope });
    return this.send<AssetCollection>("GET", path, {
      query: { "$filter": params.filter, "$top": params.top, "$orderby": params.orderBy },
      signal: options.signal,
    });
  }

  /** `GET .../assets/{assetName}` - Get the details of an Asset. */
  async getAsset(scope: AssetScope, options: RequestOptions = {}): Promise<Asset> {
    const path = fillPath(`${ACCOUNTS_BASE}/{assetName}`, { ...scope });
    return this.send<Asset>("GET", path, { signal: options.signal });
  }

  /** `PUT .../assets/{assetName}` - Create or update an Asset. */
  async createOrUpdateAsset(scope: AssetScope, body: Asset, options: RequestOptions = {}): Promise<Asset> {
    const path = fillPath(`${ACCOUNTS_BASE}/{assetName}`, { ...scope });
    return this.send<Asset>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../assets/{assetName}` - Update an existing Asset. */
  async updateAsset(scope: AssetScope, body: Asset, options: RequestOptions = {}): Promise<Asset> {
    const path = fillPath(`${ACCOUNTS_BASE}/{assetName}`, { ...scope });
    return this.send<Asset>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../assets/{assetName}` - Delete an Asset. */
  async deleteAsset(scope: AssetScope, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(`${ACCOUNTS_BASE}/{assetName}`, { ...scope });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST .../assets/{assetName}/getEncryptionKey` - Get the Asset storage key. */
  async getEncryptionKey(scope: AssetScope, options: RequestOptions = {}): Promise<AssetStorageEncryptionKey> {
    const path = fillPath(`${ACCOUNTS_BASE}/{assetName}/getEncryptionKey`, { ...scope });
    return this.send<AssetStorageEncryptionKey>("POST", path, { signal: options.signal });
  }

  /** `POST .../assets/{assetName}/listContainerSas` - List the Asset SAS URLs. */
  async listContainerSas(
    scope: AssetScope,
    body: ListContainerSasInput,
    options: RequestOptions = {}
  ): Promise<AssetContainerSas> {
    const path = fillPath(`${ACCOUNTS_BASE}/{assetName}/listContainerSas`, { ...scope });
    return this.send<AssetContainerSas>("POST", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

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

/** Convenience factory mirroring `new MediaServicesAssetsClient(options)`. */
export function createClient(options: ClientOptions = {}): MediaServicesAssetsClient {
  return new MediaServicesAssetsClient(options);
}
