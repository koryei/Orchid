import { TokenSource, type TokenProvider } from "./_auth";
import type { FetchLike, QueryValue, RequestBody } from "./_body";
import { assertHeaderName } from "./_headers";
import { resolveBaseUrl } from "./_imports";
import {
  compact,
  encodePath,
  encodeSegment,
  headerRecord,
  redact,
  sanitizeHeaderValue,
  sleep,
} from "./_scratch";

export type { FetchLike, QueryValue, RequestBody } from "./_body";
export type { TokenProvider } from "./_auth";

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

/** A filesystem entry returned by the account listing. */
export interface Filesystem {
  readonly name?: string;
  readonly eTag?: string;
  readonly lastModified?: string;
}

/** The result of a filesystem list request. */
export interface FilesystemList {
  readonly filesystems?: readonly Filesystem[];
}

/** A file or directory entry returned by the path listing. */
export interface PathItem {
  readonly name?: string;
  readonly isDirectory?: boolean;
  readonly lastModified?: string;
  readonly eTag?: string;
  readonly contentLength?: number;
  readonly owner?: string;
  readonly group?: string;
  readonly permissions?: string;
}

/** The result of a path list request. */
export interface PathList {
  readonly paths?: readonly PathItem[];
}

/** Azure Data Lake Storage error payload. */
export interface DataLakeStorageError {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Status and headers returned by a HEAD operation. */
export interface HeadResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
}

/** Status, headers and raw bytes returned by a file read. */
export interface BinaryResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly content: ArrayBuffer;
}

/** Constructor options for {@link DataLakeStorageClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `x-ms-version` header (defaults to the spec version). */
  version?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** OAuth refresh used when no token is available or the token was rejected. */
  tokenProvider?: TokenProvider;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `x-ms-version`. */
  version?: string;
  /** `x-ms-client-request-id` header used for log correlation. */
  clientRequestId?: string;
  /** `x-ms-date` header (required for shared key authorization). */
  xMsDate?: string;
  /** Optional operation timeout in seconds. */
  timeout?: number;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of `Filesystem_List` (`GET /`). */
export interface FilesystemListParams extends CommonParams {
  /** The value must be "account" for all account operations. */
  resource?: "account";
  /** Filters results to filesystems within the specified prefix. */
  prefix?: string;
  /** Continuation token returned by a previous page. */
  continuation?: string;
  /** Maximum number of items to return. */
  maxResults?: number;
}

/** Parameters of `Filesystem_Delete` (`DELETE /{filesystem}`). */
export interface FilesystemDeleteParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Parameters of `Path_List` (`GET /{filesystem}`). */
export interface PathListParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** Filters results to paths within the specified directory. */
  directory?: string;
  /** If true, all paths are listed, otherwise only the root. */
  recursive: boolean;
  /** Continuation token returned by a previous page. */
  continuation?: string;
  /** Maximum number of items to return. */
  maxResults?: number;
  /** Transforms owner/group values from object IDs to user principal names. */
  upn?: boolean;
}

/** Parameters of `Filesystem_GetProperties` (`HEAD /{filesystem}`). */
export interface FilesystemGetPropertiesParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
}

/** Parameters of `Filesystem_SetProperties` (`PATCH /{filesystem}`). */
export interface FilesystemSetPropertiesParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** User-defined properties `n1=v1, n2=v2`. */
  properties?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Parameters of `Filesystem_Create` (`PUT /{filesystem}`). */
export interface FilesystemCreateParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** User-defined properties `n1=v1, n2=v2`. */
  properties?: string;
}

/** Parameters of `Path_Delete` (`DELETE /{filesystem}/{path}`). */
export interface PathDeleteParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** If true, all paths beneath the directory are deleted. */
  recursive?: boolean;
  /** Continuation token for a large directory delete. */
  continuation?: string;
  /** Lease ID when the path is leased. */
  leaseId?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Parameters of `Path_Read` (`GET /{filesystem}/{path}`). */
export interface PathReadParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file path. */
  path: string;
  /** `Range` header requesting a byte range. */
  range?: string;
  /** Lease ID when the path is leased. */
  leaseId?: string;
  /** `x-ms-range-get-content-md5` header. */
  rangeGetContentMd5?: boolean;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Actions accepted by `Path_GetProperties`. */
export type PathGetPropertiesAction = "getAccessControl" | "getStatus" | "checkAccess";

/** Parameters of `Path_GetProperties` (`HEAD /{filesystem}/{path}`). */
export interface PathGetPropertiesParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** Selects which properties are returned. */
  action?: PathGetPropertiesAction;
  /** Transforms owner/group values to user principal names. */
  upn?: boolean;
  /** File system operation read/write/execute, e.g. `rwx`. */
  fsAction?: string;
  /** Lease ID when the path is leased. */
  leaseId?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Actions accepted by `Path_Update`. */
export type PathUpdateAction = "append" | "flush" | "setProperties" | "setAccessControl";

/** Parameters of `Path_Update` (`PATCH /{filesystem}/{path}`). */
export interface PathUpdateParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** The update action. */
  action: PathUpdateAction;
  /** Position where data is appended or flushed. */
  position?: number;
  /** Retains uncommitted data after a flush. */
  retainUncommittedData?: boolean;
  /** Signals the final flush of a file stream. */
  close?: boolean;
  /** `Content-Length` of the request body. */
  contentLength?: number;
  /** `Content-MD5` of the request body. */
  contentMd5?: string;
  /** Lease ID when the path is leased. */
  leaseId?: string;
  /** `x-ms-cache-control` header. */
  cacheControl?: string;
  /** `x-ms-content-type` header. */
  contentType?: string;
  /** `x-ms-content-disposition` header. */
  contentDisposition?: string;
  /** `x-ms-content-encoding` header. */
  contentEncoding?: string;
  /** `x-ms-content-language` header. */
  contentLanguage?: string;
  /** `x-ms-content-md5` header. */
  propertiesMd5?: string;
  /** User-defined properties `n1=v1, n2=v2`. */
  properties?: string;
  /** `x-ms-owner` header. */
  owner?: string;
  /** `x-ms-group` header. */
  group?: string;
  /** `x-ms-permissions` header. */
  permissions?: string;
  /** `x-ms-acl` header. */
  acl?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
  /** Data appended to the file (append action only). */
  body?: RequestBody;
}

/** Lease actions accepted by `Path_Lease`. */
export type PathLeaseAction = "acquire" | "break" | "change" | "renew" | "release";

/** Parameters of `Path_Lease` (`POST /{filesystem}/{path}`). */
export interface PathLeaseParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** The lease action. */
  leaseAction: PathLeaseAction;
  /** Lease duration in seconds (15-60 or -1 for infinite). */
  leaseDuration?: number;
  /** Break period in seconds (0-60). */
  leaseBreakPeriod?: number;
  /** Current lease ID. */
  leaseId?: string;
  /** Proposed lease ID. */
  proposedLeaseId?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Resource types accepted by `Path_Create`. */
export type PathResourceType = "directory" | "file";

/** Rename modes accepted by `Path_Create`. */
export type PathRenameMode = "legacy" | "posix";

/** Parameters of `Path_Create` (`PUT /{filesystem}/{path}`). */
export interface PathCreateParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** Resource type, required for create file/directory. */
  resource?: PathResourceType;
  /** Continuation token for a large directory rename. */
  continuation?: string;
  /** Rename mode. */
  mode?: PathRenameMode;
  /** `Cache-Control` header. */
  cacheControl?: string;
  /** `Content-Encoding` header. */
  contentEncoding?: string;
  /** `Content-Language` header. */
  contentLanguage?: string;
  /** `Content-Disposition` header. */
  contentDisposition?: string;
  /** `x-ms-cache-control` header. */
  msCacheControl?: string;
  /** `x-ms-content-type` header. */
  msContentType?: string;
  /** `x-ms-content-encoding` header. */
  msContentEncoding?: string;
  /** `x-ms-content-language` header. */
  msContentLanguage?: string;
  /** `x-ms-content-disposition` header. */
  msContentDisposition?: string;
  /** `x-ms-rename-source` header: `/{filesystem}/{path}`. */
  renameSource?: string;
  /** Lease ID for the destination path. */
  leaseId?: string;
  /** Lease ID for the source path. */
  sourceLeaseId?: string;
  /** User-defined properties `n1=v1, n2=v2`. */
  properties?: string;
  /** `x-ms-permissions` header. */
  permissions?: string;
  /** `x-ms-umask` header. */
  umask?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
  /** `x-ms-source-if-match` conditional header. */
  sourceIfMatch?: string;
  /** `x-ms-source-if-none-match` conditional header. */
  sourceIfNoneMatch?: string;
  /** `x-ms-source-if-modified-since` conditional header. */
  sourceIfModifiedSince?: string;
  /** `x-ms-source-if-unmodified-since` conditional header. */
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
const DEFAULT_VERSION = "2019-10-31";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/**
 * Typed client for Azure Data Lake Storage Gen2.
 *
 * The request origin is pinned to the configured base URL: no path parameter,
 * query value or header can redirect a request to another host. Access tokens
 * are refreshed at most once across concurrent requests and never appear in an
 * error message.
 *
 * @example
 * const client = new DataLakeStorageClient({ accessToken: token });
 * const filesystems = await client.filesystemList({ resource: "account" });
 */
export class DataLakeStorageClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly version: string;
  private readonly tokens: TokenSource;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = resolveBaseUrl(options.baseUrl, DEFAULT_BASE_URL);
    this.origin = new URL(this.baseUrl).origin;
    this.version = options.version ?? DEFAULT_VERSION;
    this.tokens = new TokenSource(options.tokenProvider, options.accessToken);
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[assertHeaderName(name)] = sanitizeHeaderValue(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /` (`Filesystem_List`) — list filesystems and their properties. */
  async filesystemList(params: FilesystemListParams = {}): Promise<FilesystemList> {
    return this.json<FilesystemList>(
      "GET",
      "/",
      {
        resource: params.resource,
        prefix: params.prefix,
        continuation: params.continuation,
        maxResults: params.maxResults,
        timeout: params.timeout,
      },
      this.commonHeaders(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE /{filesystem}` (`Filesystem_Delete`) — mark a filesystem for deletion. */
  async filesystemDelete(params: FilesystemDeleteParams): Promise<void> {
    await this.send(
      "DELETE",
      `/${encodeSegment(params.filesystem, "filesystem")}`,
      { resource: "filesystem", timeout: params.timeout },
      compact({
        ...this.commonHeaders(params),
        "If-Modified-Since": params.ifModifiedSince,
        "If-Unmodified-Since": params.ifUnmodifiedSince,
      }),
      undefined,
      params.signal
    );
  }

  /** `GET /{filesystem}` (`Path_List`) — list paths and their properties. */
  async pathList(params: PathListParams): Promise<PathList> {
    return this.json<PathList>(
      "GET",
      `/${encodeSegment(params.filesystem, "filesystem")}`,
      {
        resource: "filesystem",
        directory: params.directory,
        recursive: params.recursive,
        continuation: params.continuation,
        maxResults: params.maxResults,
        upn: params.upn,
        timeout: params.timeout,
      },
      this.commonHeaders(params),
      undefined,
      params.signal
    );
  }

  /** `HEAD /{filesystem}` (`Filesystem_GetProperties`) — read filesystem properties. */
  async filesystemGetProperties(params: FilesystemGetPropertiesParams): Promise<HeadResult> {
    const response = await this.send(
      "HEAD",
      `/${encodeSegment(params.filesystem, "filesystem")}`,
      { resource: "filesystem", timeout: params.timeout },
      this.commonHeaders(params),
      undefined,
      params.signal
    );
    return { status: response.status, headers: headerRecord(response.headers) };
  }

  /** `PATCH /{filesystem}` (`Filesystem_SetProperties`) — set filesystem properties. */
  async filesystemSetProperties(params: FilesystemSetPropertiesParams): Promise<void> {
    await this.send(
      "PATCH",
      `/${encodeSegment(params.filesystem, "filesystem")}`,
      { resource: "filesystem", timeout: params.timeout },
      compact({
        ...this.commonHeaders(params),
        "x-ms-properties": params.properties,
        "If-Modified-Since": params.ifModifiedSince,
        "If-Unmodified-Since": params.ifUnmodifiedSince,
      }),
      undefined,
      params.signal
    );
  }

  /** `PUT /{filesystem}` (`Filesystem_Create`) — create a filesystem. */
  async filesystemCreate(params: FilesystemCreateParams): Promise<void> {
    await this.send(
      "PUT",
      `/${encodeSegment(params.filesystem, "filesystem")}`,
      { resource: "filesystem", timeout: params.timeout },
      compact({ ...this.commonHeaders(params), "x-ms-properties": params.properties }),
      undefined,
      params.signal
    );
  }

  /** `DELETE /{filesystem}/{path}` (`Path_Delete`) — delete a file or directory. */
  async pathDelete(params: PathDeleteParams): Promise<void> {
    await this.send(
      "DELETE",
      this.pathUrl(params.filesystem, params.path),
      { recursive: params.recursive, continuation: params.continuation, timeout: params.timeout },
      compact({
        ...this.commonHeaders(params),
        "x-ms-lease-id": params.leaseId,
        "If-Match": params.ifMatch,
        "If-None-Match": params.ifNoneMatch,
        "If-Modified-Since": params.ifModifiedSince,
        "If-Unmodified-Since": params.ifUnmodifiedSince,
      }),
      undefined,
      params.signal
    );
  }

  /** `GET /{filesystem}/{path}` (`Path_Read`) — read the contents of a file. */
  async pathRead(params: PathReadParams): Promise<BinaryResult> {
    const response = await this.send(
      "GET",
      this.pathUrl(params.filesystem, params.path),
      { timeout: params.timeout },
      compact({
        ...this.commonHeaders(params),
        Range: params.range,
        "x-ms-lease-id": params.leaseId,
        "x-ms-range-get-content-md5":
          params.rangeGetContentMd5 === undefined ? undefined : String(params.rangeGetContentMd5),
        "If-Match": params.ifMatch,
        "If-None-Match": params.ifNoneMatch,
        "If-Modified-Since": params.ifModifiedSince,
        "If-Unmodified-Since": params.ifUnmodifiedSince,
      }),
      undefined,
      params.signal
    );
    return {
      status: response.status,
      headers: headerRecord(response.headers),
      content: await response.arrayBuffer(),
    };
  }

  /** `HEAD /{filesystem}/{path}` (`Path_GetProperties`) — properties, status or ACL. */
  async pathGetProperties(params: PathGetPropertiesParams): Promise<HeadResult> {
    const response = await this.send(
      "HEAD",
      this.pathUrl(params.filesystem, params.path),
      { action: params.action, upn: params.upn, fsAction: params.fsAction, timeout: params.timeout },
      compact({
        ...this.commonHeaders(params),
        "x-ms-lease-id": params.leaseId,
        "If-Match": params.ifMatch,
        "If-None-Match": params.ifNoneMatch,
        "If-Modified-Since": params.ifModifiedSince,
        "If-Unmodified-Since": params.ifUnmodifiedSince,
      }),
      undefined,
      params.signal
    );
    return { status: response.status, headers: headerRecord(response.headers) };
  }

  /** `PATCH /{filesystem}/{path}` (`Path_Update`) — append, flush, set properties or ACL. */
  async pathUpdate(params: PathUpdateParams): Promise<HeadResult> {
    const response = await this.send(
      "PATCH",
      this.pathUrl(params.filesystem, params.path),
      {
        action: params.action,
        position: params.position,
        retainUncommittedData: params.retainUncommittedData,
        close: params.close,
        timeout: params.timeout,
      },
      compact({
        ...this.commonHeaders(params),
        "Content-Length":
          params.contentLength === undefined ? undefined : String(params.contentLength),
        "Content-MD5": params.contentMd5,
        "x-ms-lease-id": params.leaseId,
        "x-ms-cache-control": params.cacheControl,
        "x-ms-content-type": params.contentType,
        "x-ms-content-disposition": params.contentDisposition,
        "x-ms-content-encoding": params.contentEncoding,
        "x-ms-content-language": params.contentLanguage,
        "x-ms-content-md5": params.propertiesMd5,
        "x-ms-properties": params.properties,
        "x-ms-owner": params.owner,
        "x-ms-group": params.group,
        "x-ms-permissions": params.permissions,
        "x-ms-acl": params.acl,
        "If-Match": params.ifMatch,
        "If-None-Match": params.ifNoneMatch,
        "If-Modified-Since": params.ifModifiedSince,
        "If-Unmodified-Since": params.ifUnmodifiedSince,
      }),
      params.body,
      params.signal
    );
    return { status: response.status, headers: headerRecord(response.headers) };
  }

  /** `POST /{filesystem}/{path}` (`Path_Lease`) — create and manage a lease. */
  async pathLease(params: PathLeaseParams): Promise<HeadResult> {
    const response = await this.send(
      "POST",
      this.pathUrl(params.filesystem, params.path),
      { timeout: params.timeout },
      compact({
        ...this.commonHeaders(params),
        "x-ms-lease-action": params.leaseAction,
        "x-ms-lease-duration":
          params.leaseDuration === undefined ? undefined : String(params.leaseDuration),
        "x-ms-lease-break-period":
          params.leaseBreakPeriod === undefined ? undefined : String(params.leaseBreakPeriod),
        "x-ms-lease-id": params.leaseId,
        "x-ms-proposed-lease-id": params.proposedLeaseId,
        "If-Match": params.ifMatch,
        "If-None-Match": params.ifNoneMatch,
        "If-Modified-Since": params.ifModifiedSince,
        "If-Unmodified-Since": params.ifUnmodifiedSince,
      }),
      undefined,
      params.signal
    );
    return { status: response.status, headers: headerRecord(response.headers) };
  }

  /** `PUT /{filesystem}/{path}` (`Path_Create`) — create or rename a file or directory. */
  async pathCreate(params: PathCreateParams): Promise<HeadResult> {
    const response = await this.send(
      "PUT",
      this.pathUrl(params.filesystem, params.path),
      {
        resource: params.resource,
        continuation: params.continuation,
        mode: params.mode,
        timeout: params.timeout,
      },
      compact({
        ...this.commonHeaders(params),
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
        "x-ms-source-lease-id": params.sourceLeaseId,
        "x-ms-properties": params.properties,
        "x-ms-permissions": params.permissions,
        "x-ms-umask": params.umask,
        "If-Match": params.ifMatch,
        "If-None-Match": params.ifNoneMatch,
        "If-Modified-Since": params.ifModifiedSince,
        "If-Unmodified-Since": params.ifUnmodifiedSince,
        "x-ms-source-if-match": params.sourceIfMatch,
        "x-ms-source-if-none-match": params.sourceIfNoneMatch,
        "x-ms-source-if-modified-since": params.sourceIfModifiedSince,
        "x-ms-source-if-unmodified-since": params.sourceIfUnmodifiedSince,
      }),
      undefined,
      params.signal
    );
    return { status: response.status, headers: headerRecord(response.headers) };
  }

  private pathUrl(filesystem: string, path: string): string {
    return `/${encodeSegment(filesystem, "filesystem")}/${encodePath(path)}`;
  }

  private commonHeaders(params: CommonParams): Record<string, string> {
    return compact({
      "x-ms-version": params.version ?? this.version,
      "x-ms-client-request-id": params.clientRequestId,
      "x-ms-date": params.xMsDate,
    });
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    headers: Record<string, string>,
    body: RequestBody | undefined,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, headers, body, signal);
    return decodeJson<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    queryHeaders: Record<string, string>,
    body: RequestBody | undefined,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const token = await this.tokens.get();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(queryHeaders)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }

        const response = await this.fetchFn(url.toString(), init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
        }
        if (response.status === 401 && this.tokens.canRefresh() && attempt < this.maxRetries) {
          this.tokens.invalidate();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, token),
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
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(redact(message, token));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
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
