/**
 * Zero-dependency TypeScript SDK for the Azure Storage File Services API
 * (`apisguru-apis-azure.com-storage-file-2019-06-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices",
    operationId: "FileServices_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares",
    operationId: "FileShares_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares/{shareName}",
    operationId: "FileShares_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares/{shareName}",
    operationId: "FileShares_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares/{shareName}",
    operationId: "FileShares_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares/{shareName}",
    operationId: "FileShares_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/{FileServicesName}",
    operationId: "FileServices_GetServiceProperties",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/{FileServicesName}",
    operationId: "FileServices_SetServiceProperties",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A CORS rule of the file service. */
export interface CorsRule {
  readonly allowedHeaders: readonly string[];
  readonly allowedMethods: readonly string[];
  readonly allowedOrigins: readonly string[];
  readonly exposedHeaders: readonly string[];
  readonly maxAgeInSeconds: number;
}

/** CORS settings of the file service. */
export interface CorsSettings {
  readonly corsRules?: readonly CorsRule[];
}

/** Soft-delete retention policy of the file service. */
export interface ShareDeleteRetentionPolicy {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Inner properties of a file service resource. */
export interface FileServicePropertiesBody {
  readonly cors?: CorsSettings;
  readonly shareDeleteRetentionPolicy?: ShareDeleteRetentionPolicy;
}

/** SKU of the storage account. */
export interface Sku {
  readonly name?: string;
  readonly tier?: string;
}

/** The properties of File services in a storage account. */
export interface FileServiceProperties {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: FileServicePropertiesBody;
  readonly sku?: Sku;
}

/** List of file services returned by `GET .../fileServices`. */
export interface FileServiceItems {
  readonly value?: readonly FileServiceProperties[];
}

/** Properties of a file share. */
export interface FileShareProperties {
  readonly lastModifiedTime?: string;
  readonly metadata?: Record<string, string>;
  readonly shareQuota?: number;
}

/** A file share resource. */
export interface FileShare {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: FileShareProperties;
}

/** One entry of a paged share listing. */
export interface FileShareItem {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: FileShareProperties;
}

/** Paged share listing returned by `GET .../shares`. */
export interface FileShareItems {
  readonly nextLink?: string;
  readonly value?: readonly FileShareItem[];
}

/** Error payload returned by the Azure Storage management API. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Error envelope returned by the Azure Storage management API. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/**
 * Path parameters identifying a storage account.
 *
 * `subscriptionId` may be omitted when the client was constructed with one.
 */
export interface AccountScope {
  subscriptionId?: string;
  resourceGroupName: string;
  accountName: string;
}

/** Path parameters identifying a file share. */
export interface ShareScope extends AccountScope {
  shareName: string;
}

/** Path parameters identifying a file service. */
export interface FileServiceScope extends AccountScope {
  FileServicesName: string;
}

/** Optional query parameters of `GET .../fileServices/default/shares`. */
export interface ListSharesParams extends AccountScope {
  maxpagesize?: string;
  filter?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `api-version` query parameter (default `2019-06-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Subscription id used by methods that do not receive one explicitly. */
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

/** Account scope with the subscription id resolved. */
interface ResolvedAccountScope {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
}

/** Share scope with the subscription id resolved. */
interface ResolvedShareScope extends ResolvedAccountScope {
  shareName: string;
}

/** File service scope with the subscription id resolved. */
interface ResolvedFileServiceScope extends ResolvedAccountScope {
  FileServicesName: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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

function accountPath(scope: ResolvedAccountScope): string {
  return `/subscriptions/${encodeSegment(scope.subscriptionId)}/resourceGroups/${encodeSegment(
    scope.resourceGroupName
  )}/providers/Microsoft.Storage/storageAccounts/${encodeSegment(scope.accountName)}`;
}

function sharePath(scope: ResolvedShareScope): string {
  return `${accountPath(scope)}/fileServices/default/shares/${encodeSegment(scope.shareName)}`;
}

function fileServicePath(scope: ResolvedFileServiceScope): string {
  return `${accountPath(scope)}/fileServices/${encodeSegment(scope.FileServicesName)}`;
}

/**
 * Typed client for the Azure Storage File Services management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId: "sub" });
 * const shares = await client.listShares({ resourceGroupName: "rg", accountName: "acct" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.subscriptionId = options.subscriptionId;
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

  /** Resolve the subscription id from the argument or the client option. */
  private subscription(scope: { subscriptionId?: string }): string {
    const id = scope.subscriptionId ?? this.subscriptionId;
    if (!id) {
      throw new Error("subscriptionId is required");
    }
    return id;
  }

  private accountScope(scope: AccountScope): ResolvedAccountScope {
    return {
      subscriptionId: this.subscription(scope),
      resourceGroupName: scope.resourceGroupName,
      accountName: scope.accountName,
    };
  }

  private shareScope(scope: ShareScope): ResolvedShareScope {
    return { ...this.accountScope(scope), shareName: scope.shareName };
  }

  private fileServiceScope(scope: FileServiceScope): ResolvedFileServiceScope {
    return { ...this.accountScope(scope), FileServicesName: scope.FileServicesName };
  }

  /** `GET .../fileServices` — list all file services in a storage account. */
  async listFileServices(
    params: AccountScope,
    options: RequestOptions = {}
  ): Promise<FileServiceItems> {
    return this.request<FileServiceItems>(
      "GET",
      `${accountPath(this.accountScope(params))}/fileServices`,
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `GET .../fileServices/default/shares` — list shares of an account. */
  async listShares(params: ListSharesParams, options: RequestOptions = {}): Promise<FileShareItems> {
    return this.request<FileShareItems>(
      "GET",
      `${accountPath(this.accountScope(params))}/fileServices/default/shares`,
      {
        "api-version": this.apiVersion,
        $maxpagesize: params.maxpagesize,
        $filter: params.filter,
      },
      options
    );
  }

  /** `DELETE .../shares/{shareName}` — delete a share. */
  async deleteShare(params: ShareScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      sharePath(this.shareScope(params)),
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `GET .../shares/{shareName}` — read share properties. */
  async getShare(params: ShareScope, options: RequestOptions = {}): Promise<FileShare> {
    return this.request<FileShare>(
      "GET",
      sharePath(this.shareScope(params)),
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `PATCH .../shares/{shareName}` — update share properties. */
  async updateShare(
    params: ShareScope,
    body: FileShare,
    options: RequestOptions = {}
  ): Promise<FileShare> {
    return this.request<FileShare>(
      "PATCH",
      sharePath(this.shareScope(params)),
      { "api-version": this.apiVersion },
      options,
      body
    );
  }

  /** `PUT .../shares/{shareName}` — create a share. */
  async createShare(
    params: ShareScope,
    body: FileShare,
    options: RequestOptions = {}
  ): Promise<FileShare> {
    return this.request<FileShare>(
      "PUT",
      sharePath(this.shareScope(params)),
      { "api-version": this.apiVersion },
      options,
      body
    );
  }

  /** `GET .../fileServices/{FileServicesName}` — read file service properties. */
  async getFileServiceProperties(
    params: FileServiceScope,
    options: RequestOptions = {}
  ): Promise<FileServiceProperties> {
    return this.request<FileServiceProperties>(
      "GET",
      fileServicePath(this.fileServiceScope(params)),
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `PUT .../fileServices/{FileServicesName}` — set file service properties. */
  async setFileServiceProperties(
    params: FileServiceScope,
    body: FileServiceProperties,
    options: RequestOptions = {}
  ): Promise<FileServiceProperties> {
    return this.request<FileServiceProperties>(
      "PUT",
      fileServicePath(this.fileServiceScope(params)),
      { "api-version": this.apiVersion },
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        if (this.accessToken) {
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
