/**
 * Zero-dependency TypeScript SDK for Azure Media Services (Assets & Asset
 * Filters, API version 2018-07-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ASSETS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets";
const ASSET = `${ASSETS}/{assetName}`;
const FILTERS = `${ASSET}/assetFilters`;
const FILTER = `${FILTERS}/{filterName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ASSETS, operationId: "Assets_List" },
  { method: "DELETE", path: ASSET, operationId: "Assets_Delete" },
  { method: "GET", path: ASSET, operationId: "Assets_Get" },
  { method: "PATCH", path: ASSET, operationId: "Assets_Update" },
  { method: "PUT", path: ASSET, operationId: "Assets_CreateOrUpdate" },
  { method: "GET", path: FILTERS, operationId: "AssetFilters_List" },
  { method: "DELETE", path: FILTER, operationId: "AssetFilters_Delete" },
  { method: "GET", path: FILTER, operationId: "AssetFilters_Get" },
  { method: "PATCH", path: FILTER, operationId: "AssetFilters_Update" },
  { method: "PUT", path: FILTER, operationId: "AssetFilters_CreateOrUpdate" },
  { method: "POST", path: `${ASSET}/getEncryptionKey`, operationId: "Assets_GetEncryptionKey" },
  { method: "POST", path: `${ASSET}/listContainerSas`, operationId: "Assets_ListContainerSas" },
  { method: "POST", path: `${ASSET}/listStreamingLocators`, operationId: "Assets_ListStreamingLocators" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Striped-down ARM resource envelope shared by Assets and Asset Filters. */
export interface ResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The Asset encryption format. */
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
export interface Asset extends ResourceBase {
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

/** The Asset File Storage encryption metadata. */
export interface AssetFileEncryptionMetadata {
  readonly assetFileId: string;
  readonly assetFileName?: string;
  readonly initializationVector?: string;
}

/** Data needed to decrypt asset files encrypted with legacy storage encryption. */
export interface StorageEncryptedAssetDecryptionData {
  readonly assetFileEncryptionMetadata?: readonly AssetFileEncryptionMetadata[];
  readonly key?: string;
}

/** Filter first quality. */
export interface FirstQuality {
  readonly bitrate: number;
}

/** The presentation time range. */
export interface PresentationTimeRange {
  readonly endTimestamp?: number;
  readonly forceEndTimestamp?: boolean;
  readonly liveBackoffDuration?: number;
  readonly presentationWindowDuration?: number;
  readonly startTimestamp?: number;
  readonly timescale?: number;
}

/** The track property condition operation. */
export type FilterTrackPropertyCompareOperation = "Equal" | "NotEqual";

/** The track property type. */
export type FilterTrackPropertyType = "Unknown" | "Type" | "Name" | "Language" | "FourCC" | "Bitrate";

/** The class to specify one track property condition. */
export interface FilterTrackPropertyCondition {
  readonly operation: FilterTrackPropertyCompareOperation;
  readonly property: FilterTrackPropertyType;
  readonly value: string;
}

/** A list of conditions used to select a track (combined with logical AND). */
export interface FilterTrackSelection {
  readonly trackSelections: readonly FilterTrackPropertyCondition[];
}

/** The Media Filter properties. */
export interface MediaFilterProperties {
  readonly firstQuality?: FirstQuality;
  readonly presentationTimeRange?: PresentationTimeRange;
  readonly tracks?: readonly FilterTrackSelection[];
}

/** An Asset Filter. */
export interface AssetFilter extends ResourceBase {
  readonly properties?: MediaFilterProperties;
}

/** A collection of AssetFilter items. */
export interface AssetFilterCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly AssetFilter[];
}

/** The parameters to the list SAS request. */
export interface ListContainerSasInput {
  readonly expiryTime?: string;
  readonly permissions?: AssetContainerPermission;
}

/** The permissions to set on the SAS URL. */
export type AssetContainerPermission = "Read" | "ReadWrite" | "ReadWriteDelete";

/** Properties of a Streaming Locator associated with an Asset. */
export interface AssetStreamingLocator {
  readonly assetName?: string;
  readonly created?: string;
  readonly defaultContentKeyPolicyName?: string;
  readonly endTime?: string;
  readonly name?: string;
  readonly startTime?: string;
  readonly streamingLocatorId?: string;
  readonly streamingPolicyName?: string;
}

/** The Streaming Locators associated with an Asset. */
export interface ListStreamingLocatorsResponse {
  readonly streamingLocators?: readonly AssetStreamingLocator[];
}

/** Information about an error. */
export interface ODataError {
  readonly code?: string;
  readonly details?: readonly ODataError[];
  readonly message?: string;
  readonly target?: string;
}

/** The API error envelope returned by Azure Resource Manager. */
export interface ApiErrorBody {
  readonly error?: ODataError;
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

/** Path parameters identifying a Media Services account. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Path parameters identifying one Asset. */
export interface AssetParams extends AccountParams {
  assetName: string;
}

/** Path parameters identifying one Asset Filter. */
export interface AssetFilterParams extends AssetParams {
  filterName: string;
}

/** Options accepted by `Assets_List`. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-07-01";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => encodeSegment(params[key] ?? "", key));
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
 * Typed client for Azure Media Services Assets & Asset Filters.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const assets = await client.assetsList({
 *   subscriptionId, resourceGroupName, accountName
 * });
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

  /** `GET .../assets` — list Assets with optional filtering and ordering. */
  async assetsList(params: AssetsListParams, options: RequestOptions = {}): Promise<AssetCollection> {
    return this.request<AssetCollection>(
      "GET",
      fillPath(ASSETS, this.accountPath(params)),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $filter: params.filter,
        $top: params.top,
        $orderby: params.orderby,
      },
      undefined,
      options
    );
  }

  /** `GET .../assets/{assetName}` — get the details of an Asset. */
  async assetsGet(params: AssetParams, options: RequestOptions = {}): Promise<Asset> {
    return this.request<Asset>(
      "GET",
      fillPath(ASSET, this.assetPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../assets/{assetName}` — create or update an Asset. */
  async assetsCreateOrUpdate(
    params: AssetParams & { body: Asset },
    options: RequestOptions = {}
  ): Promise<Asset> {
    return this.request<Asset>(
      "PUT",
      fillPath(ASSET, this.assetPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../assets/{assetName}` — update an existing Asset. */
  async assetsUpdate(params: AssetParams & { body: Asset }, options: RequestOptions = {}): Promise<Asset> {
    return this.request<Asset>(
      "PATCH",
      fillPath(ASSET, this.assetPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../assets/{assetName}` — delete an Asset. */
  async assetsDelete(params: AssetParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      fillPath(ASSET, this.assetPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../assets/{assetName}/getEncryptionKey` — get the Asset storage encryption keys. */
  async assetsGetEncryptionKey(
    params: AssetParams,
    options: RequestOptions = {}
  ): Promise<StorageEncryptedAssetDecryptionData> {
    return this.request<StorageEncryptedAssetDecryptionData>(
      "POST",
      fillPath(`${ASSET}/getEncryptionKey`, this.assetPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../assets/{assetName}/listContainerSas` — list the Asset container SAS URLs. */
  async assetsListContainerSas(
    params: AssetParams & { body: ListContainerSasInput },
    options: RequestOptions = {}
  ): Promise<AssetContainerSas> {
    return this.request<AssetContainerSas>(
      "POST",
      fillPath(`${ASSET}/listContainerSas`, this.assetPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../assets/{assetName}/listStreamingLocators` — list Streaming Locators for an Asset. */
  async assetsListStreamingLocators(
    params: AssetParams,
    options: RequestOptions = {}
  ): Promise<ListStreamingLocatorsResponse> {
    return this.request<ListStreamingLocatorsResponse>(
      "POST",
      fillPath(`${ASSET}/listStreamingLocators`, this.assetPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../assets/{assetName}/assetFilters` — list Asset Filters for an Asset. */
  async assetFiltersList(
    params: AssetParams,
    options: RequestOptions = {}
  ): Promise<AssetFilterCollection> {
    return this.request<AssetFilterCollection>(
      "GET",
      fillPath(FILTERS, this.assetPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../assetFilters/{filterName}` — get an Asset Filter. */
  async assetFiltersGet(params: AssetFilterParams, options: RequestOptions = {}): Promise<AssetFilter> {
    return this.request<AssetFilter>(
      "GET",
      fillPath(FILTER, this.filterPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../assetFilters/{filterName}` — create or update an Asset Filter. */
  async assetFiltersCreateOrUpdate(
    params: AssetFilterParams & { body: AssetFilter },
    options: RequestOptions = {}
  ): Promise<AssetFilter> {
    return this.request<AssetFilter>(
      "PUT",
      fillPath(FILTER, this.filterPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../assetFilters/{filterName}` — update an existing Asset Filter. */
  async assetFiltersUpdate(
    params: AssetFilterParams & { body: AssetFilter },
    options: RequestOptions = {}
  ): Promise<AssetFilter> {
    return this.request<AssetFilter>(
      "PATCH",
      fillPath(FILTER, this.filterPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../assetFilters/{filterName}` — delete an Asset Filter. */
  async assetFiltersDelete(params: AssetFilterParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      fillPath(FILTER, this.filterPath(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private accountPath(params: AccountParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
    };
  }

  private assetPath(params: AssetParams): Record<string, string> {
    return { ...this.accountPath(params), assetName: params.assetName };
  }

  private filterPath(params: AssetFilterParams): Record<string, string> {
    return { ...this.assetPath(params), filterName: params.filterName };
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
