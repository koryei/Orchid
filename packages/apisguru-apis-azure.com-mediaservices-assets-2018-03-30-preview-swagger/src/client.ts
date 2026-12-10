/**
 * Zero-dependency TypeScript SDK for the Azure Media Services Assets API
 * (`apisguru-apis-azure.com-mediaservices-assets-2018-03-30-preview-swagger`).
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The Asset encryption format. */
export type AssetStorageEncryptionFormat = "None" | "MediaStorageClientEncryption";

/** The permissions to set on the SAS URL. */
export type AssetContainerPermission = "Read" | "ReadWrite" | "ReadWriteDelete";

/** The core properties of ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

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
export interface Asset extends Resource {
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

/** The parameters to the list SAS request. */
export interface ListContainerSasInput {
  readonly expiryTime?: string;
  readonly permissions?: AssetContainerPermission;
}

/** The detailed error information of a failed Media Services request. */
export interface ODataError {
  readonly error?: {
    readonly code?: string;
    readonly details?: readonly ODataError[];
    readonly message?: string;
    readonly target?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
}

/** Subscription + resource group + Media Services account parameters. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
}

/** Account parameters plus the Asset name. */
export interface AssetParams extends AccountParams {
  assetName: string;
}

/** Filtering and paging options of `Assets_List`. */
export interface AssetsListParams extends AccountParams {
  filter?: string;
  top?: number;
  orderby?: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2018-03-30-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ASSETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets";
const ASSET_PATH = `${ASSETS_PATH}/{assetName}`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Missing required path parameter value");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Media Services Assets API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const assets = await client.assetsList({ subscriptionId, resourceGroupName, accountName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../assets` — list Assets with optional filtering and ordering. */
  async assetsList(params: AssetsListParams, options: RequestOptions = {}): Promise<AssetCollection> {
    return this.request<AssetCollection>(
      "GET",
      ASSETS_PATH,
      this.accountPath(params),
      { $filter: params.filter, $top: params.top, $orderby: params.orderby },
      options
    );
  }

  /** `DELETE .../assets/{assetName}` — delete an Asset. */
  async assetsDelete(params: AssetParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ASSET_PATH, this.assetPath(params), {}, options);
  }

  /** `GET .../assets/{assetName}` — get the details of an Asset. */
  async assetsGet(params: AssetParams, options: RequestOptions = {}): Promise<Asset> {
    return this.request<Asset>("GET", ASSET_PATH, this.assetPath(params), {}, options);
  }

  /** `PATCH .../assets/{assetName}` — update an existing Asset. */
  async assetsUpdate(params: AssetParams, body: Asset, options: RequestOptions = {}): Promise<Asset> {
    return this.request<Asset>("PATCH", ASSET_PATH, this.assetPath(params), {}, options, body);
  }

  /** `PUT .../assets/{assetName}` — create or update an Asset. */
  async assetsCreateOrUpdate(params: AssetParams, body: Asset, options: RequestOptions = {}): Promise<Asset> {
    return this.request<Asset>("PUT", ASSET_PATH, this.assetPath(params), {}, options, body);
  }

  /** `POST .../assets/{assetName}/getEncryptionKey` — get the Asset storage encryption key. */
  async assetsGetEncryptionKey(
    params: AssetParams,
    options: RequestOptions = {}
  ): Promise<AssetStorageEncryptionKey> {
    return this.request<AssetStorageEncryptionKey>(
      "POST",
      `${ASSET_PATH}/getEncryptionKey`,
      this.assetPath(params),
      {},
      options
    );
  }

  /** `POST .../assets/{assetName}/listContainerSas` — list storage container SAS URLs. */
  async assetsListContainerSas(
    params: AssetParams,
    body: ListContainerSasInput,
    options: RequestOptions = {}
  ): Promise<AssetContainerSas> {
    return this.request<AssetContainerSas>(
      "POST",
      `${ASSET_PATH}/listContainerSas`,
      this.assetPath(params),
      {},
      options,
      body
    );
  }

  private accountPath(params: AccountParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
    };
  }

  private assetPath(params: AssetParams): Record<string, PathValue> {
    return { ...this.accountPath(params), assetName: params.assetName };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
