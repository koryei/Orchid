/**
 * Zero-dependency TypeScript SDK for Azure Data Lake Storage (2018-06-17).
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

/** Value accepted as a request header. */
export type HeaderValue = string | number | boolean | null | undefined;

/** Request payload accepted by the write operations. */
export type RequestBody = string | ArrayBuffer | Blob | ReadableStream | URLSearchParams;

/** A filesystem resource. */
export interface Filesystem {
  readonly name?: string;
  readonly eTag?: string;
  readonly lastModified?: string;
}

/** Response of `Filesystem_List`. */
export interface FilesystemList {
  readonly filesystems?: readonly Filesystem[];
}

/** A file or directory entry. */
export interface PathItem {
  readonly name?: string;
  readonly contentLength?: number;
  readonly eTag?: string;
  readonly group?: string;
  readonly isDirectory?: boolean;
  readonly lastModified?: string;
  readonly owner?: string;
  readonly permissions?: string;
}

/** Response of `Path_List`. */
export interface PathList {
  readonly paths?: readonly PathItem[];
}

/** Error payload returned by the service. */
export interface DataLakeStorageError {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Status and headers returned by metadata-only operations. */
export interface MetadataResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
}

/** Status, headers and bytes returned by `Path_Read`. */
export interface FileContent {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: ArrayBuffer;
}

/** Constructor options for {@link DataLakeStorageClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `x-ms-version` header (defaults to the spec version). */
  version?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `x-ms-version`. */
  version?: string;
  /** `x-ms-client-request-id` header used for analytics correlation. */
  clientRequestId?: string;
  /** `x-ms-date` header with the UTC time of the request. */
  date?: string;
  /** Server-side operation timeout in seconds. */
  timeout?: number;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Conditional-header parameters shared by many operations. */
export interface ConditionalParams {
  ifMatch?: string;
  ifNoneMatch?: string;
  ifModifiedSince?: string;
  ifUnmodifiedSince?: string;
}

/** Parameters of `Filesystem_List`. */
export interface ListFilesystemsParams extends CommonParams {
  /** Must be "account" for account operations (default "account"). */
  resource?: "account";
  /** Filters results to filesystems within the prefix. */
  prefix?: string;
  /** Continuation token from a previous page. */
  continuation?: string;
  /** Maximum number of items to return. */
  maxResults?: number;
}

/** Parameters carrying a filesystem path segment. */
export interface FilesystemParams extends CommonParams, ConditionalParams {
  /** The filesystem identifier. */
  filesystem: string;
}

/** Parameters of `Filesystem_Create` and `Filesystem_SetProperties`. */
export interface FilesystemWriteParams extends FilesystemParams {
  /** `x-ms-properties` header: base64 encoded name=value pairs. */
  properties?: string;
}

/** Parameters of `Path_List`. */
export interface ListPathsParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** If true, all paths are listed recursively. */
  recursive: boolean;
  /** Directory whose paths are listed. */
  directory?: string;
  /** Continuation token from a previous page. */
  continuation?: string;
  /** Maximum number of items to return. */
  maxResults?: number;
}

/** Parameters of `Path_Delete`. */
export interface DeletePathParams extends FilesystemParams {
  /** The file or directory path. */
  path: string;
  /** Deletes every path beneath a directory. */
  recursive?: boolean;
  /** Continuation token for a partially deleted directory. */
  continuation?: string;
  /** Lease ID of the active lease, if any. */
  leaseId?: string;
}

/** Parameters of `Path_Read`. */
export interface ReadFileParams extends FilesystemParams {
  /** The file path. */
  path: string;
  /** HTTP `Range` header for partial reads. */
  range?: string;
}

/** Parameters of `Path_GetProperties`. */
export interface GetPathPropertiesParams extends FilesystemParams {
  /** The file or directory path. */
  path: string;
  /** "getAccessControl" also returns the access control list. */
  action?: "getAccessControl";
}

/** Actions supported by `Path_Update`. */
export type PathUpdateAction = "append" | "flush" | "setProperties" | "setAccessControl";

/** Parameters of `Path_Update`. */
export interface UpdatePathParams extends FilesystemParams {
  /** The file or directory path. */
  path: string;
  /** The update action to perform. */
  action: PathUpdateAction;
  /** Byte offset where the data is appended or flushed. */
  position?: number;
  /** Keeps uncommitted data after a flush. */
  retainUncommittedData?: boolean;
  /** `Content-Length` header of the appended payload. */
  contentLength?: string;
  /** Lease action: "renew" or "release". */
  leaseAction?: "renew" | "release";
  /** Lease ID of the active lease, if any. */
  leaseId?: string;
  cacheControl?: string;
  contentType?: string;
  contentDisposition?: string;
  contentEncoding?: string;
  contentLanguage?: string;
  /** `x-ms-properties` header for setProperties. */
  properties?: string;
  owner?: string;
  group?: string;
  permissions?: string;
  /** `x-ms-acl` header for setAccessControl. */
  acl?: string;
  /** Data appended to the file. */
  body?: RequestBody;
}

/** Actions supported by `Path_Lease`. */
export type PathLeaseAction = "acquire" | "break" | "change" | "renew" | "release";

/** Parameters of `Path_Lease`. */
export interface LeasePathParams extends FilesystemParams {
  /** The file or directory path. */
  path: string;
  /** The lease action. */
  leaseAction: PathLeaseAction;
  /** Lease duration in seconds, or -1 for infinite. */
  leaseDuration?: number;
  /** Break period in seconds. */
  leaseBreakPeriod?: number;
  /** Current lease ID. */
  leaseId?: string;
  /** Proposed lease ID for acquire/change. */
  proposedLeaseId?: string;
}

/** Parameters of `Path_Create`. */
export interface CreatePathParams extends FilesystemParams {
  /** The file or directory path. */
  path: string;
  /** "file" or "directory" when creating. */
  resource?: "file" | "directory";
  /** Continuation token while renaming a directory. */
  continuation?: string;
  /** Rename behaviour, "legacy" or "posix". */
  mode?: "legacy" | "posix";
  cacheControl?: string;
  contentEncoding?: string;
  contentLanguage?: string;
  contentDisposition?: string;
  msCacheControl?: string;
  msContentType?: string;
  msContentEncoding?: string;
  msContentLanguage?: string;
  msContentDisposition?: string;
  /** `x-ms-rename-source` header: "/{filesystem}/{path}" to rename. */
  renameSource?: string;
  leaseId?: string;
  proposedLeaseId?: string;
  sourceLeaseId?: string;
  properties?: string;
  permissions?: string;
  sourceIfMatch?: string;
  sourceIfNoneMatch?: string;
  sourceIfModifiedSince?: string;
  sourceIfUnmodifiedSince?: string;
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
const DEFAULT_VERSION = "2018-06-17";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, HeaderValue>;
  readonly body?: RequestBody;
  readonly signal?: AbortSignal | undefined;
}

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

function encodePath(value: string): string {
  if (value.length === 0) {
    throw new Error("Missing required path parameter: path");
  }
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

function decodeJson<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

async function parseErrorBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure Data Lake Storage REST API.
 *
 * @example
 * const client = new DataLakeStorageClient({ accessToken: token });
 * const filesystems = await client.listFilesystems();
 */
export class DataLakeStorageClient {
  readonly baseUrl: string;
  private readonly version: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.version = options.version ?? DEFAULT_VERSION;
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

  /** `GET /` (Filesystem_List) — list filesystems and their properties. */
  async listFilesystems(params: ListFilesystemsParams = {}): Promise<FilesystemList> {
    return this.json<FilesystemList>({
      method: "GET",
      path: "/",
      query: {
        resource: params.resource ?? "account",
        prefix: params.prefix,
        continuation: params.continuation,
        maxResults: params.maxResults,
        timeout: params.timeout,
      },
      headers: this.baseHeaders(params),
      signal: params.signal,
    });
  }

  /** `DELETE /{filesystem}` (Filesystem_Delete) — mark a filesystem for deletion. */
  async deleteFilesystem(params: FilesystemParams): Promise<MetadataResult> {
    return this.metadata({
      method: "DELETE",
      path: this.filesystemPath(params.filesystem),
      query: { resource: "filesystem", timeout: params.timeout },
      headers: { ...this.baseHeaders(params), ...this.conditionalHeaders(params) },
      signal: params.signal,
    });
  }

  /** `GET /{filesystem}` (Path_List) — list paths of a filesystem. */
  async listPaths(params: ListPathsParams): Promise<PathList> {
    return this.json<PathList>({
      method: "GET",
      path: this.filesystemPath(params.filesystem),
      query: {
        resource: "filesystem",
        recursive: params.recursive,
        directory: params.directory,
        continuation: params.continuation,
        maxResults: params.maxResults,
        timeout: params.timeout,
      },
      headers: this.baseHeaders(params),
      signal: params.signal,
    });
  }

  /** `HEAD /{filesystem}` (Filesystem_GetProperties) — filesystem properties. */
  async getFilesystemProperties(params: FilesystemParams): Promise<MetadataResult> {
    return this.metadata({
      method: "HEAD",
      path: this.filesystemPath(params.filesystem),
      query: { resource: "filesystem", timeout: params.timeout },
      headers: this.baseHeaders(params),
      signal: params.signal,
    });
  }

  /** `PATCH /{filesystem}` (Filesystem_SetProperties) — set filesystem properties. */
  async setFilesystemProperties(params: FilesystemWriteParams): Promise<MetadataResult> {
    return this.metadata({
      method: "PATCH",
      path: this.filesystemPath(params.filesystem),
      query: { resource: "filesystem", timeout: params.timeout },
      headers: {
        ...this.baseHeaders(params),
        "x-ms-properties": params.properties,
        ...this.conditionalHeaders(params),
      },
      signal: params.signal,
    });
  }

  /** `PUT /{filesystem}` (Filesystem_Create) — create a filesystem. */
  async createFilesystem(params: FilesystemWriteParams): Promise<MetadataResult> {
    return this.metadata({
      method: "PUT",
      path: this.filesystemPath(params.filesystem),
      query: { resource: "filesystem", timeout: params.timeout },
      headers: { ...this.baseHeaders(params), "x-ms-properties": params.properties },
      signal: params.signal,
    });
  }

  /** `DELETE /{filesystem}/{path}` (Path_Delete) — delete a file or directory. */
  async deletePath(params: DeletePathParams): Promise<MetadataResult> {
    return this.metadata({
      method: "DELETE",
      path: this.pathPath(params.filesystem, params.path),
      query: {
        recursive: params.recursive,
        continuation: params.continuation,
        timeout: params.timeout,
      },
      headers: {
        ...this.baseHeaders(params),
        "x-ms-lease-id": params.leaseId,
        ...this.conditionalHeaders(params),
      },
      signal: params.signal,
    });
  }

  /** `GET /{filesystem}/{path}` (Path_Read) — read the contents of a file. */
  async readFile(params: ReadFileParams): Promise<FileContent> {
    const response = await this.send({
      method: "GET",
      path: this.pathPath(params.filesystem, params.path),
      query: { timeout: params.timeout },
      headers: {
        ...this.baseHeaders(params),
        Range: params.range,
        ...this.conditionalHeaders(params),
      },
      signal: params.signal,
    });
    return {
      status: response.status,
      headers: headerRecord(response.headers),
      body: await response.arrayBuffer(),
    };
  }

  /** `HEAD /{filesystem}/{path}` (Path_GetProperties) — file or directory metadata. */
  async getPathProperties(params: GetPathPropertiesParams): Promise<MetadataResult> {
    return this.metadata({
      method: "HEAD",
      path: this.pathPath(params.filesystem, params.path),
      query: { action: params.action, timeout: params.timeout },
      headers: { ...this.baseHeaders(params), ...this.conditionalHeaders(params) },
      signal: params.signal,
    });
  }

  /** `PATCH /{filesystem}/{path}` (Path_Update) — append, flush, set properties or ACL. */
  async updatePath(params: UpdatePathParams): Promise<MetadataResult> {
    return this.metadata({
      method: "PATCH",
      path: this.pathPath(params.filesystem, params.path),
      query: {
        action: params.action,
        position: params.position,
        retainUncommittedData: params.retainUncommittedData,
        timeout: params.timeout,
      },
      headers: {
        ...this.baseHeaders(params),
        "Content-Length": params.contentLength,
        "x-ms-lease-action": params.leaseAction,
        "x-ms-lease-id": params.leaseId,
        "x-ms-cache-control": params.cacheControl,
        "x-ms-content-type": params.contentType,
        "x-ms-content-disposition": params.contentDisposition,
        "x-ms-content-encoding": params.contentEncoding,
        "x-ms-content-language": params.contentLanguage,
        "x-ms-properties": params.properties,
        "x-ms-owner": params.owner,
        "x-ms-group": params.group,
        "x-ms-permissions": params.permissions,
        "x-ms-acl": params.acl,
        ...this.conditionalHeaders(params),
      },
      body: params.body,
      signal: params.signal,
    });
  }

  /** `POST /{filesystem}/{path}` (Path_Lease) — manage a lease on a path. */
  async leasePath(params: LeasePathParams): Promise<MetadataResult> {
    return this.metadata({
      method: "POST",
      path: this.pathPath(params.filesystem, params.path),
      query: { timeout: params.timeout },
      headers: {
        ...this.baseHeaders(params),
        "x-ms-lease-action": params.leaseAction,
        "x-ms-lease-duration": params.leaseDuration,
        "x-ms-lease-break-period": params.leaseBreakPeriod,
        "x-ms-lease-id": params.leaseId,
        "x-ms-proposed-lease-id": params.proposedLeaseId,
        ...this.conditionalHeaders(params),
      },
      signal: params.signal,
    });
  }

  /** `PUT /{filesystem}/{path}` (Path_Create) — create or rename a file or directory. */
  async createPath(params: CreatePathParams): Promise<MetadataResult> {
    return this.metadata({
      method: "PUT",
      path: this.pathPath(params.filesystem, params.path),
      query: {
        resource: params.resource,
        continuation: params.continuation,
        mode: params.mode,
        timeout: params.timeout,
      },
      headers: {
        ...this.baseHeaders(params),
        "Cache-Control": params.cacheControl,
        "Content-Encoding": params.contentEncoding,
        "Content-Language": params.contentLanguage,
        "Content-Disposition": params.contentDisposition,
        "x-ms-cache-control": params.msCacheControl,
        "x-ms-content-type": params.msContentType,
        "x-ms-content-encoding": params.msContentEncoding,
        "x-ms-content-language": params.msContentLanguage,
        "x-ms-content-disposition": params.msContentDisposition,
        "x-ms-rename-source": params.renameSource,
        "x-ms-lease-id": params.leaseId,
        "x-ms-proposed-lease-id": params.proposedLeaseId,
        "x-ms-source-lease-id": params.sourceLeaseId,
        "x-ms-properties": params.properties,
        "x-ms-permissions": params.permissions,
        ...this.conditionalHeaders(params),
        "x-ms-source-if-match": params.sourceIfMatch,
        "x-ms-source-if-none-match": params.sourceIfNoneMatch,
        "x-ms-source-if-modified-since": params.sourceIfModifiedSince,
        "x-ms-source-if-unmodified-since": params.sourceIfUnmodifiedSince,
      },
      signal: params.signal,
    });
  }

  private filesystemPath(filesystem: string): string {
    return `/${encodeSegment(filesystem, "filesystem")}`;
  }

  private pathPath(filesystem: string, path: string): string {
    return `/${encodeSegment(filesystem, "filesystem")}/${encodePath(path)}`;
  }

  private baseHeaders(params: CommonParams): Record<string, HeaderValue> {
    return {
      "x-ms-version": params.version ?? this.version,
      "x-ms-client-request-id": params.clientRequestId,
      "x-ms-date": params.date,
    };
  }

  private conditionalHeaders(params: ConditionalParams): Record<string, HeaderValue> {
    return {
      "If-Match": params.ifMatch,
      "If-None-Match": params.ifNoneMatch,
      "If-Modified-Since": params.ifModifiedSince,
      "If-Unmodified-Since": params.ifUnmodifiedSince,
    };
  }

  private async json<T>(spec: RequestSpec): Promise<T> {
    const response = await this.send(spec);
    return decodeJson<T>(await response.text());
  }

  private async metadata(spec: RequestSpec): Promise<MetadataResult> {
    const response = await this.send(spec);
    const result: MetadataResult = {
      status: response.status,
      headers: headerRecord(response.headers),
    };
    if (response.body !== null) {
      await response.body.cancel();
    }
    return result;
  }

  private async send(spec: RequestSpec): Promise<Response> {
    const url = this.buildUrl(spec.path, spec.query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          if (value !== undefined && value !== null && value !== "") {
            headers.set(key, sanitizeHeaderValue(String(value)));
          }
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          init.body = spec.body;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const parsed = await parseErrorBody(response);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
          response.status,
          parsed
        );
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
        spec.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new DataLakeStorageClient(options)`. */
export function createClient(options: ClientOptions = {}): DataLakeStorageClient {
  return new DataLakeStorageClient(options);
}
