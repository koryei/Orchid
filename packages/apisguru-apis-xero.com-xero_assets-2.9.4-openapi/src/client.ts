/**
 * Zero-dependency TypeScript SDK for the Xero Assets API
 * (`apisguru-apis-xero.com-xero_assets-2.9.4-openapi`).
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
  { method: "GET", path: "/AssetTypes", operationId: "getAssetTypes" },
  { method: "POST", path: "/AssetTypes", operationId: "createAssetType" },
  { method: "GET", path: "/Assets", operationId: "getAssets" },
  { method: "POST", path: "/Assets", operationId: "createAsset" },
  { method: "GET", path: "/Assets/{id}", operationId: "getAssetById" },
  { method: "GET", path: "/Settings", operationId: "getAssetSettings" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Asset lifecycle status as returned by the API. */
export type AssetStatus = "Draft" | "Registered" | "Disposed";

/** Asset lifecycle status accepted as a query filter. */
export type AssetStatusQueryParam = "DRAFT" | "REGISTERED" | "DISPOSED";

/** Averaging method applied to a depreciable object. */
export type AveragingMethod = "FullMonth" | "ActualDays";

/** Depreciation calculation method. */
export type DepreciationCalculationMethod = "Rate" | "Life" | "None";

/** Depreciation method. */
export type DepreciationMethod =
  | "NoDepreciation"
  | "StraightLine"
  | "DiminishingValue100"
  | "DiminishingValue150"
  | "DiminishingValue200"
  | "FullDepreciation";

/** Field accepted by the `orderBy` query parameter of `GET /Assets`. */
export type AssetOrderBy =
  | "AssetType"
  | "AssetName"
  | "AssetNumber"
  | "PurchaseDate"
  | "PurchasePrice"
  | "DisposalDate"
  | "DisposalPrice";

/** Sort direction accepted by the `sortDirection` query parameter. */
export type SortDirection = "asc" | "desc";

/** Book depreciation configuration for an asset or asset type. */
export interface BookDepreciationSetting {
  averagingMethod?: AveragingMethod;
  bookEffectiveDateOfChangeId?: string;
  depreciableObjectId?: string;
  depreciableObjectType?: string;
  depreciationCalculationMethod?: DepreciationCalculationMethod;
  depreciationMethod?: DepreciationMethod;
  depreciationRate?: number;
  effectiveLifeYears?: number;
}

/** Book depreciation figures computed for an asset. */
export interface BookDepreciationDetail {
  costLimit?: number;
  currentAccumDepreciationAmount?: number;
  currentCapitalGain?: number;
  currentGainLoss?: number;
  depreciationStartDate?: string;
  priorAccumDepreciationAmount?: number;
  residualValue?: number;
}

/** A fixed asset. */
export interface Asset {
  accountingBookValue?: number;
  assetId?: string;
  assetName: string;
  assetNumber?: string;
  assetStatus?: AssetStatus;
  assetTypeId?: string;
  bookDepreciationDetail?: BookDepreciationDetail;
  bookDepreciationSetting?: BookDepreciationSetting;
  canRollback?: boolean;
  disposalDate?: string;
  disposalPrice?: number;
  isDeleteEnabledForDate?: boolean;
  purchaseDate?: string;
  purchasePrice?: number;
  serialNumber?: string;
  warrantyExpiryDate?: string;
}

/** A fixed asset type. */
export interface AssetType {
  accumulatedDepreciationAccountId?: string;
  assetTypeId?: string;
  assetTypeName: string;
  bookDepreciationSetting: BookDepreciationSetting;
  depreciationExpenseAccountId?: string;
  fixedAssetAccountId?: string;
  locks?: number;
}

/** Paging metadata of a collection response. */
export interface Pagination {
  itemCount?: number;
  page?: number;
  pageCount?: number;
  pageSize?: number;
}

/** Paged asset collection. */
export interface Assets {
  items?: Asset[];
  pagination?: Pagination;
}

/** Organisation-wide fixed asset settings. */
export interface Setting {
  assetNumberPrefix?: string;
  assetNumberSequence?: string;
  assetStartDate?: string;
  defaultCapitalGainOnDisposalAccountId?: string;
  defaultGainOnDisposalAccountId?: string;
  defaultLossOnDisposalAccountId?: string;
  lastDepreciationDate?: string;
  optInForTax?: boolean;
}

/** One field-level validation error. */
export interface FieldValidationErrorsElement {
  detail?: string;
  fieldName?: string;
  localisedMessage?: string;
  title?: string;
  type?: string;
  valueProvided?: string;
}

/** One resource-level validation error. */
export interface ResourceValidationErrorsElement {
  detail?: string;
  localisedMessage?: string;
  resourceName?: string;
  title?: string;
  type?: string;
}

/** Error body returned by the Xero Assets API. */
export interface ApiErrorPayload {
  detail?: string;
  fieldValidationErrors?: FieldValidationErrorsElement[];
  resourceValidationErrors?: ResourceValidationErrorsElement[];
  title?: string;
  type?: string;
}

/** Query parameters accepted by {@link OrchidClient.getAssets}. */
export interface AssetsQuery {
  status: AssetStatusQueryParam;
  page?: number;
  pageSize?: number;
  orderBy?: AssetOrderBy;
  sortDirection?: SortDirection;
  filterBy?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer access token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Xero tenant identifier sent as the required `xero-tenant-id` header. */
  tenantId?: string;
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

const DEFAULT_BASE_URL = "https://api.xero.com/assets.xro/1.0";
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

function resolvePath(path: string, params: Record<string, string>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Xero Assets API.
 *
 * @example
 * const client = new OrchidClient({ token, tenantId });
 * const types = await client.getAssetTypes();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly tenantId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.tenantId = options.tenantId;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /AssetTypes` — searches fixed asset types. */
  async getAssetTypes(options: RequestOptions = {}): Promise<AssetType[]> {
    return this.request<AssetType[]>("GET", "/AssetTypes", { options });
  }

  /** `POST /AssetTypes` — adds a fixed asset type. */
  async createAssetType(assetType: AssetType, options: RequestOptions = {}): Promise<AssetType> {
    return this.request<AssetType>("POST", "/AssetTypes", { body: assetType, options });
  }

  /** `GET /Assets` — searches fixed assets with paging and filtering. */
  async getAssets(query: AssetsQuery, options: RequestOptions = {}): Promise<Assets> {
    return this.request<Assets>("GET", "/Assets", {
      query: {
        status: query.status,
        page: query.page,
        pageSize: query.pageSize,
        orderBy: query.orderBy,
        sortDirection: query.sortDirection,
        filterBy: query.filterBy,
      },
      options,
    });
  }

  /** `POST /Assets` — adds a fixed asset. */
  async createAsset(asset: Asset, options: RequestOptions = {}): Promise<Asset> {
    return this.request<Asset>("POST", "/Assets", { body: asset, options });
  }

  /** `GET /Assets/{id}` — retrieves a fixed asset by id. */
  async getAssetById(id: string, options: RequestOptions = {}): Promise<Asset> {
    return this.request<Asset>("GET", "/Assets/{id}", {
      pathParams: { id },
      options,
    });
  }

  /** `GET /Settings` — searches fixed asset settings. */
  async getAssetSettings(options: RequestOptions = {}): Promise<Setting> {
    return this.request<Setting>("GET", "/Settings", { options });
  }

  private async request<T>(
    method: string,
    path: string,
    call: {
      query?: Record<string, QueryValue>;
      pathParams?: Record<string, string>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const resolved = resolvePath(path, call.pathParams ?? {});
    const url = this.buildUrl(resolved, call.query);
    const signal = call.options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        if (this.tenantId !== undefined) {
          headers.set("xero-tenant-id", sanitizeHeaderValue(this.tenantId));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(call.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${resolved}`, response.status, parsed);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${resolved}`);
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
