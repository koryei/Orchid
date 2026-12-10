/**
 * Zero-dependency TypeScript SDK for Azure Data Lake Storage Gen2
 * (`apisguru-apis-azure.com-storage-datalakestorage-2018-11-09-swagger`).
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
  { method: "GET", path: "/", operationId: "Filesystem_List" },
  { method: "DELETE", path: "/{filesystem}", operationId: "Filesystem_Delete" },
  { method: "GET", path: "/{filesystem}", operationId: "Path_List" },
  { method: "HEAD", path: "/{filesystem}", operationId: "Filesystem_GetProperties" },
  { method: "PATCH", path: "/{filesystem}", operationId: "Filesystem_SetProperties" },
  { method: "PUT", path: "/{filesystem}", operationId: "Filesystem_Create" },
  { method: "DELETE", path: "/{filesystem}/{path}", operationId: "Path_Delete" },
  { method: "GET", path: "/{filesystem}/{path}", operationId: "Path_Read" },
  { method: "HEAD", path: "/{filesystem}/{path}", operationId: "Path_GetProperties" },
  { method: "PATCH", path: "/{filesystem}/{path}", operationId: "Path_Update" },
  { method: "POST", path: "/{filesystem}/{path}", operationId: "Path_Lease" },
  { method: "PUT", path: "/{filesystem}/{path}", operationId: "Path_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Response headers flattened to a plain object. */
export type ResponseHeaders = Record<string, string>;

/** A filesystem entry returned by the account listing. */
export interface Filesystem {
  readonly name?: string;
  readonly eTag?: string;
  readonly lastModified?: string;
}

/** Envelope of `GET /`. */
export interface FilesystemList {
  readonly filesystems?: readonly Filesystem[];
}

/** A file or directory entry returned by the path listing. */
export interface Path {
  readonly name?: string;
  readonly isDirectory?: boolean;
  readonly lastModified?: string;
  readonly eTag?: string;
  readonly contentLength?: number;
  readonly owner?: string;
  readonly group?: string;
  readonly permissions?: string;
}

/** Envelope of `GET /{filesystem}`. */
export interface PathList {
  readonly paths?: readonly Path[];
}

/** The service error detail object. */
export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
}

/** The Data Lake Storage error envelope. */
export interface DataLakeStorageError {
  readonly error?: ErrorDetail;
}

/** Action selector for `PATCH /{filesystem}/{path}`. */
export type PathUpdateAction = "append" | "flush" | "setProperties" | "setAccessControl";

/** Action selector for `POST /{filesystem}/{path}`. */
export type PathLeaseAction = "acquire" | "break" | "change" | "renew" | "release";

/** Action selector for `HEAD /{filesystem}/{path}`. */
export type PathGetPropertiesAction = "getAccessControl" | "getStatus";

/** Resource selector for `PUT /{filesystem}/{path}`. */
export type PathResourceType = "directory" | "file";

/** Rename mode for `PUT /{filesystem}/{path}`. */
export type PathRenameMode = "legacy" | "posix";

/** Request body accepted by the update and create operations. */
export type PathBody = string | Uint8Array | ArrayBuffer | Blob;

/** Per-call options shared by every operation. */
export interface CommonOptions {
  /** Abort signal forwarded to the underlying fetch. */
  readonly signal?: AbortSignal;
  /** Server-side operation timeout in seconds. */
  readonly timeout?: number;
  /** Overrides the `x-ms-version` header for this call. */
  readonly xMsVersion?: string;
  /** UUID recorded in the analytics logs (`x-ms-client-request-id`). */
  readonly clientRequestId?: string;
  /** UTC timestamp sent as `x-ms-date`. */
  readonly xMsDate?: string;
}

/** Per-call options for operations supporting HTTP conditional headers. */
export interface ConditionalOptions extends CommonOptions {
  readonly ifMatch?: string;
  readonly ifNoneMatch?: string;
  readonly ifModifiedSince?: string;
  readonly ifUnmodifiedSince?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root. Defaults to `https://{accountName}.{dnsSuffix}` or `https://azure.local`. */
  baseUrl?: string;
  /** Storage account name used to derive the default base URL. */
  accountName?: string;
  /** DNS suffix for the Data Lake endpoint (default `dfs.core.windows.net`). */
  dnsSuffix?: string;
  /** Default `x-ms-version` header value (default `2018-11-09`). */
  apiVersion?: string;
  /** Bearer token, or a lazily resolved token provider. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Parameters for `GET /`. */
export interface ListFilesystemsParams extends CommonOptions {
  readonly prefix?: string;
  readonly continuation?: string;
  readonly maxResults?: number;
}

/** Parameters for `PUT`, `PATCH`, `HEAD` and `DELETE` on `/{filesystem}`. */
export interface FilesystemParams extends ConditionalOptions {
  readonly properties?: string;
}

/** Parameters for `GET /{filesystem}`. */
export interface ListPathsParams extends CommonOptions {
  readonly directory?: string;
  readonly recursive: boolean;
  readonly continuation?: string;
  readonly maxResults?: number;
  readonly upn?: boolean;
}

/** Parameters for `PUT /{filesystem}/{path}`. */
export interface CreatePathParams extends ConditionalOptions {
  readonly resource?: PathResourceType;
  readonly continuation?: string;
  readonly mode?: PathRenameMode;
  readonly cacheControl?: string;
  readonly contentEncoding?: string;
  readonly contentLanguage?: string;
  readonly contentDisposition?: string;
  readonly xMsCacheControl?: string;
  readonly xMsContentType?: string;
  readonly xMsContentEncoding?: string;
  readonly xMsContentLanguage?: string;
  readonly xMsContentDisposition?: string;
  readonly renameSource?: string;
  readonly leaseId?: string;
  readonly sourceLeaseId?: string;
  readonly properties?: string;
  readonly permissions?: string;
  readonly umask?: string;
  readonly sourceIfMatch?: string;
  readonly sourceIfNoneMatch?: string;
  readonly sourceIfModifiedSince?: string;
  readonly sourceIfUnmodifiedSince?: string;
}

/** Parameters for `GET`, `HEAD` and `DELETE` on `/{filesystem}/{path}`. */
export interface PathParams extends ConditionalOptions {
  readonly recursive?: boolean;
  readonly continuation?: string;
  readonly leaseId?: string;
  readonly range?: string;
  readonly rangeGetContentMd5?: boolean;
  readonly action?: PathGetPropertiesAction;
  readonly upn?: boolean;
}

/** Parameters for `PATCH /{filesystem}/{path}`. */
export interface UpdatePathParams extends ConditionalOptions {
  readonly action: PathUpdateAction;
  readonly position?: number;
  readonly retainUncommittedData?: boolean;
  readonly close?: boolean;
  readonly contentLength?: number;
  readonly contentMd5?: string;
  readonly leaseId?: string;
  readonly cacheControl?: string;
  readonly contentType?: string;
  readonly contentDisposition?: string;
  readonly contentEncoding?: string;
  readonly contentLanguage?: string;
  readonly contentMd5Header?: string;
  readonly properties?: string;
  readonly owner?: string;
  readonly group?: string;
  readonly permissions?: string;
  readonly acl?: string;
}

/** Parameters for `POST /{filesystem}/{path}`. */
export interface LeasePathParams extends ConditionalOptions {
  readonly action: PathLeaseAction;
  readonly duration?: number;
  readonly breakPeriod?: number;
  readonly leaseId?: string;
  readonly proposedLeaseId?: string;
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
const DEFAULT_DNS_SUFFIX = "dfs.core.windows.net";
const DEFAULT_API_VERSION = "2018-11-09";
const FILESYSTEM_PATH = "/{filesystem}";
const PATH_PATH = "/{filesystem}/{path}";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return value;
}

function encodeParam(value: PathValue, allowSlash: boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Missing required path parameter");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  if (!allowSlash && segments.length > 1) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  for (const segment of segments) {
    if (segment === ".." || segment === ".") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined as unknown as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", response.status, text);
  }
}

async function readBinary(response: Response): Promise<Uint8Array> {
  return new Uint8Array(await response.arrayBuffer());
}

function headersOf(response: Response): ResponseHeaders {
  const out: ResponseHeaders = {};
  response.headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function conditionalHeaders(params: ConditionalOptions): Record<string, string | undefined> {
  return {
    "If-Match": params.ifMatch,
    "If-None-Match": params.ifNoneMatch,
    "If-Modified-Since": params.ifModifiedSince,
    "If-Unmodified-Since": params.ifUnmodifiedSince,
  };
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for Azure Data Lake Storage Gen2.
 *
 * @example
 * const client = new OrchidClient({ accountName: "contoso" });
 * const filesystems = await client.listFilesystems();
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
    const dnsSuffix = options.dnsSuffix ?? DEFAULT_DNS_SUFFIX;
    if (options.accountName !== undefined && !/^[a-z0-9]{3,24}$/.test(options.accountName)) {
      throw new Error(`Invalid account name: ${options.accountName}`);
    }
    this.baseUrl =
      options.baseUrl ?? (options.accountName ? `https://${options.accountName}.${dnsSuffix}` : DEFAULT_BASE_URL);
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
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeParam(value, key === "path");
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${resolved}`);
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

  /** `GET /` (Filesystem_List) — list filesystems and their properties. */
  async listFilesystems(params: ListFilesystemsParams = {}): Promise<FilesystemList> {
    const response = await this.request(
      "GET",
      "/",
      {},
      {
        resource: "account",
        prefix: params.prefix,
        continuation: params.continuation,
        maxResults: params.maxResults,
        timeout: params.timeout,
      },
      {},
      undefined,
      params
    );
    return readJson<FilesystemList>(response);
  }

  /** `PUT /{filesystem}` (Filesystem_Create) — create a filesystem. */
  async createFilesystem(filesystem: string, params: FilesystemParams = {}): Promise<ResponseHeaders> {
    const response = await this.request(
      "PUT",
      FILESYSTEM_PATH,
      { filesystem },
      { resource: "filesystem", timeout: params.timeout },
      { "x-ms-properties": params.properties },
      undefined,
      params
    );
    return headersOf(response);
  }

  /** `DELETE /{filesystem}` (Filesystem_Delete) — mark a filesystem for deletion. */
  async deleteFilesystem(filesystem: string, params: FilesystemParams = {}): Promise<void> {
    await this.request(
      "DELETE",
      FILESYSTEM_PATH,
      { filesystem },
      { resource: "filesystem", timeout: params.timeout },
      conditionalHeaders(params),
      undefined,
      params
    );
  }

  /** `HEAD /{filesystem}` (Filesystem_GetProperties) — read filesystem properties. */
  async getFilesystemProperties(filesystem: string, params: CommonOptions = {}): Promise<ResponseHeaders> {
    const response = await this.request(
      "HEAD",
      FILESYSTEM_PATH,
      { filesystem },
      { resource: "filesystem", timeout: params.timeout },
      {},
      undefined,
      params
    );
    return headersOf(response);
  }

  /** `PATCH /{filesystem}` (Filesystem_SetProperties) — set filesystem properties. */
  async setFilesystemProperties(filesystem: string, params: FilesystemParams = {}): Promise<ResponseHeaders> {
    const response = await this.request(
      "PATCH",
      FILESYSTEM_PATH,
      { filesystem },
      { resource: "filesystem", timeout: params.timeout },
      { "x-ms-properties": params.properties, ...conditionalHeaders(params) },
      undefined,
      params
    );
    return headersOf(response);
  }

  /** `GET /{filesystem}` (Path_List) — list paths inside a filesystem. */
  async listPaths(filesystem: string, params: ListPathsParams): Promise<PathList> {
    const response = await this.request(
      "GET",
      FILESYSTEM_PATH,
      { filesystem },
      {
        directory: params.directory,
        recursive: params.recursive,
        continuation: params.continuation,
        maxResults: params.maxResults,
        upn: params.upn,
        timeout: params.timeout,
      },
      {},
      undefined,
      params
    );
    return readJson<PathList>(response);
  }

  /** `PUT /{filesystem}/{path}` (Path_Create) — create, overwrite or rename a path. */
  async createPath(filesystem: string, path: string, params: CreatePathParams = {}): Promise<ResponseHeaders> {
    const response = await this.request(
      "PUT",
      PATH_PATH,
      { filesystem, path },
      {
        resource: params.resource,
        continuation: params.continuation,
        mode: params.mode,
        timeout: params.timeout,
      },
      {
        "Cache-Control": params.cacheControl,
        "Content-Encoding": params.contentEncoding,
        "Content-Language": params.contentLanguage,
        "Content-Disposition": params.contentDisposition,
        "x-ms-cache-control": params.xMsCacheControl,
        "x-ms-content-type": params.xMsContentType,
        "x-ms-content-encoding": params.xMsContentEncoding,
        "x-ms-content-language": params.xMsContentLanguage,
        "x-ms-content-disposition": params.xMsContentDisposition,
        "x-ms-rename-source": params.renameSource,
        "x-ms-lease-id": params.leaseId,
        "x-ms-source-lease-id": params.sourceLeaseId,
        "x-ms-properties": params.properties,
        "x-ms-permissions": params.permissions,
        "x-ms-umask": params.umask,
        "x-ms-source-if-match": params.sourceIfMatch,
        "x-ms-source-if-none-match": params.sourceIfNoneMatch,
        "x-ms-source-if-modified-since": params.sourceIfModifiedSince,
        "x-ms-source-if-unmodified-since": params.sourceIfUnmodifiedSince,
        ...conditionalHeaders(params),
      },
      undefined,
      params
    );
    return headersOf(response);
  }

  /** `DELETE /{filesystem}/{path}` (Path_Delete) — delete a file or directory. */
  async deletePath(filesystem: string, path: string, params: PathParams = {}): Promise<ResponseHeaders> {
    const response = await this.request(
      "DELETE",
      PATH_PATH,
      { filesystem, path },
      { recursive: params.recursive, continuation: params.continuation, timeout: params.timeout },
      { "x-ms-lease-id": params.leaseId, ...conditionalHeaders(params) },
      undefined,
      params
    );
    return headersOf(response);
  }

  /** `GET /{filesystem}/{path}` (Path_Read) — read file contents as bytes. */
  async readPath(filesystem: string, path: string, params: PathParams = {}): Promise<Uint8Array> {
    const response = await this.request(
      "GET",
      PATH_PATH,
      { filesystem, path },
      { timeout: params.timeout },
      {
        Accept: "application/octet-stream",
        Range: params.range,
        "x-ms-lease-id": params.leaseId,
        "x-ms-range-get-content-md5": params.rangeGetContentMd5,
        ...conditionalHeaders(params),
      },
      undefined,
      params
    );
    return readBinary(response);
  }

  /** `HEAD /{filesystem}/{path}` (Path_GetProperties) — properties, status or ACL. */
  async getPathProperties(filesystem: string, path: string, params: PathParams = {}): Promise<ResponseHeaders> {
    const response = await this.request(
      "HEAD",
      PATH_PATH,
      { filesystem, path },
      { action: params.action, upn: params.upn, timeout: params.timeout },
      { "x-ms-lease-id": params.leaseId, ...conditionalHeaders(params) },
      undefined,
      params
    );
    return headersOf(response);
  }

  /** `PATCH /{filesystem}/{path}` (Path_Update) — append, flush or set properties. */
  async updatePath(
    filesystem: string,
    path: string,
    params: UpdatePathParams,
    body?: PathBody
  ): Promise<ResponseHeaders> {
    const response = await this.request(
      "PATCH",
      PATH_PATH,
      { filesystem, path },
      {
        action: params.action,
        position: params.position,
        retainUncommittedData: params.retainUncommittedData,
        close: params.close,
        timeout: params.timeout,
      },
      {
        "Content-Length": params.contentLength,
        "Content-MD5": params.contentMd5,
        "x-ms-lease-id": params.leaseId,
        "x-ms-cache-control": params.cacheControl,
        "x-ms-content-type": params.contentType,
        "x-ms-content-disposition": params.contentDisposition,
        "x-ms-content-encoding": params.contentEncoding,
        "x-ms-content-language": params.contentLanguage,
        "x-ms-content-md5": params.contentMd5Header,
        "x-ms-properties": params.properties,
        "x-ms-owner": params.owner,
        "x-ms-group": params.group,
        "x-ms-permissions": params.permissions,
        "x-ms-acl": params.acl,
        ...conditionalHeaders(params),
      },
      body,
      params
    );
    return headersOf(response);
  }

  /** `POST /{filesystem}/{path}` (Path_Lease) — create and manage a lease. */
  async leasePath(filesystem: string, path: string, params: LeasePathParams): Promise<ResponseHeaders> {
    const response = await this.request(
      "POST",
      PATH_PATH,
      { filesystem, path },
      { timeout: params.timeout },
      {
        "x-ms-lease-action": params.action,
        "x-ms-lease-duration": params.duration,
        "x-ms-lease-break-period": params.breakPeriod,
        "x-ms-lease-id": params.leaseId,
        "x-ms-proposed-lease-id": params.proposedLeaseId,
        ...conditionalHeaders(params),
      },
      undefined,
      params
    );
    return headersOf(response);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, string | number | boolean | undefined>,
    body: PathBody | undefined,
    options: CommonOptions
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        headers.set("x-ms-version", sanitizeHeader("x-ms-version", options.xMsVersion ?? this.apiVersion));
        if (options.xMsDate) {
          headers.set("x-ms-date", sanitizeHeader("x-ms-date", options.xMsDate));
        }
        if (options.clientRequestId) {
          headers.set("x-ms-client-request-id", sanitizeHeader("x-ms-client-request-id", options.clientRequestId));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined && value !== null && value !== "") {
            headers.set(key, sanitizeHeader(key, String(value)));
          }
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeader("Authorization", `Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : (body as BodyInit),
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseMaybeJson(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted) {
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

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
