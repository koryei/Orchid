/**
 * Zero-dependency TypeScript SDK for the Azure Storage File Resource Provider
 * (`apisguru-apis-azure.com-storage-file-2019-04-01-swagger`).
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

/** The only valid file service name. */
export type FileServicesName = "default";

/** A CORS rule of the file service. */
export interface CorsRule {
  readonly allowedHeaders: readonly string[];
  readonly allowedMethods: readonly ("DELETE" | "GET" | "HEAD" | "MERGE" | "POST" | "OPTIONS" | "PUT")[];
  readonly allowedOrigins: readonly string[];
  readonly exposedHeaders: readonly string[];
  readonly maxAgeInSeconds: number;
}

/** CORS settings of the file service. */
export interface CorsSettings {
  readonly corsRules?: readonly CorsRule[];
}

/** Properties of the file service in a storage account. */
export interface FileServicePropertiesInner {
  readonly cors?: CorsSettings;
}

/** The properties of File services in a storage account. */
export interface FileServiceProperties {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: FileServicePropertiesInner;
}

/** List of file services returned. */
export interface FileServiceItems {
  readonly value?: readonly FileServiceProperties[];
}

/** The properties of the file share. */
export interface FileShareProperties {
  readonly lastModifiedTime?: string;
  readonly metadata?: Record<string, string>;
  readonly shareQuota?: number;
}

/** Properties of the file share, including id, resource name, resource type, etag. */
export interface FileShare {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: FileShareProperties;
}

/** The file share properties be listed out. */
export interface FileShareItem {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: FileShareProperties;
}

/** Response schema containing a list of shares and an optional next page link. */
export interface FileShareItems {
  readonly nextLink?: string;
  readonly value?: readonly FileShareItem[];
}

/** An error response from the Storage service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** An error response from the Storage service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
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

/** Coordinates shared by every operation of this resource provider. */
export interface ResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Options accepted by `FileServices_List`. */
export type FileServicesListParams = ResourceParams;

/** Options accepted by `FileShares_List`. */
export interface FileSharesListParams extends ResourceParams {
  skipToken?: string;
  maxPageSize?: string;
  filter?: string;
}

/** Options accepted by the per-share operations. */
export interface FileShareParams extends ResourceParams {
  shareName: string;
}

/** Options accepted by the per-service operations. */
export interface FileServiceParams extends ResourceParams {
  fileServicesName: FileServicesName;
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
const DEFAULT_API_VERSION = "2019-04-01";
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
 * Typed client for the Azure Storage File Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.fileServicesList({ subscriptionId, resourceGroupName, accountName });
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

  /** `GET .../fileServices` — list all file services in storage accounts. */
  async fileServicesList(
    params: FileServicesListParams,
    options: RequestOptions = {}
  ): Promise<FileServiceItems> {
    return this.request<FileServiceItems>(
      "GET",
      `${this.accountPath(params)}/fileServices`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../fileServices/default/shares` — lists all shares. */
  async fileSharesList(
    params: FileSharesListParams,
    options: RequestOptions = {}
  ): Promise<FileShareItems> {
    return this.request<FileShareItems>(
      "GET",
      `${this.accountPath(params)}/fileServices/default/shares`,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $skipToken: params.skipToken,
        $maxpagesize: params.maxPageSize,
        $filter: params.filter,
      },
      undefined,
      options
    );
  }

  /** `GET .../fileServices/default/shares/{shareName}` — gets properties of a share. */
  async fileSharesGet(params: FileShareParams, options: RequestOptions = {}): Promise<FileShare> {
    return this.request<FileShare>(
      "GET",
      this.sharePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../fileServices/default/shares/{shareName}` — creates a share. */
  async fileSharesCreate(
    params: FileShareParams,
    body: FileShare,
    options: RequestOptions = {}
  ): Promise<FileShare> {
    return this.request<FileShare>(
      "PUT",
      this.sharePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../fileServices/default/shares/{shareName}` — updates share properties. */
  async fileSharesUpdate(
    params: FileShareParams,
    body: FileShare,
    options: RequestOptions = {}
  ): Promise<FileShare> {
    return this.request<FileShare>(
      "PATCH",
      this.sharePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../fileServices/default/shares/{shareName}` — deletes a share. */
  async fileSharesDelete(
    params: FileShareParams,
    options: RequestOptions = {}
  ): Promise<FileShare | undefined> {
    return this.request<FileShare | undefined>(
      "DELETE",
      this.sharePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../fileServices/{FileServicesName}` — gets file service properties. */
  async fileServicesGetServiceProperties(
    params: FileServiceParams,
    options: RequestOptions = {}
  ): Promise<FileServiceProperties> {
    return this.request<FileServiceProperties>(
      "GET",
      this.fileServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../fileServices/{FileServicesName}` — sets file service properties. */
  async fileServicesSetServiceProperties(
    params: FileServiceParams,
    body: FileServiceProperties,
    options: RequestOptions = {}
  ): Promise<FileServiceProperties> {
    return this.request<FileServiceProperties>(
      "PUT",
      this.fileServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private accountPath(params: ResourceParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Storage/storageAccounts" +
      `/${encodeSegment(params.accountName, "accountName")}`
    );
  }

  private sharePath(params: FileShareParams): string {
    return `${this.accountPath(params)}/fileServices/default/shares/${encodeSegment(params.shareName, "shareName")}`;
  }

  private fileServicePath(params: FileServiceParams): string {
    return `${this.accountPath(params)}/fileServices/${encodeSegment(params.fileServicesName, "fileServicesName")}`;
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
