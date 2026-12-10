/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Store filesystem
 * (`apisguru-apis-azure.com-datalake-store-filesystem-2016-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (paths + x-ms-paths). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/WebHdfsExt/{path}", operationId: "FileSystem_ConcurrentAppend" },
  { method: "PUT", path: "/WebHdfsExt/{path}", operationId: "FileSystem_SetFileExpiry" },
  { method: "GET", path: "/webhdfs/v1/{path}", operationId: "FileSystem_CheckAccess" },
  { method: "POST", path: "/webhdfs/v1/{path}?op=APPEND", operationId: "FileSystem_Append" },
  { method: "POST", path: "/webhdfs/v1/{path}?op=CONCAT", operationId: "FileSystem_Concat" },
  { method: "PUT", path: "/webhdfs/v1/{path}?op=CREATE", operationId: "FileSystem_Create" },
  { method: "DELETE", path: "/webhdfs/v1/{path}?op=DELETE", operationId: "FileSystem_Delete" },
  { method: "GET", path: "/webhdfs/v1/{path}?op=GETACLSTATUS", operationId: "FileSystem_GetAclStatus" },
  {
    method: "GET",
    path: "/webhdfs/v1/{path}?op=GETCONTENTSUMMARY",
    operationId: "FileSystem_GetContentSummary",
  },
  { method: "GET", path: "/webhdfs/v1/{path}?op=GETFILESTATUS", operationId: "FileSystem_GetFileStatus" },
  { method: "GET", path: "/webhdfs/v1/{path}?op=LISTSTATUS", operationId: "FileSystem_ListFileStatus" },
  { method: "PUT", path: "/webhdfs/v1/{path}?op=MKDIRS", operationId: "FileSystem_Mkdirs" },
  {
    method: "PUT",
    path: "/webhdfs/v1/{path}?op=MODIFYACLENTRIES",
    operationId: "FileSystem_ModifyAclEntries",
  },
  { method: "POST", path: "/webhdfs/v1/{path}?op=MSCONCAT", operationId: "FileSystem_MsConcat" },
  { method: "GET", path: "/webhdfs/v1/{path}?op=OPEN", operationId: "FileSystem_Open" },
  { method: "PUT", path: "/webhdfs/v1/{path}?op=REMOVEACL", operationId: "FileSystem_RemoveAcl" },
  {
    method: "PUT",
    path: "/webhdfs/v1/{path}?op=REMOVEACLENTRIES",
    operationId: "FileSystem_RemoveAclEntries",
  },
  {
    method: "PUT",
    path: "/webhdfs/v1/{path}?op=REMOVEDEFAULTACL",
    operationId: "FileSystem_RemoveDefaultAcl",
  },
  { method: "PUT", path: "/webhdfs/v1/{path}?op=RENAME", operationId: "FileSystem_Rename" },
  { method: "PUT", path: "/webhdfs/v1/{path}?op=SETACL", operationId: "FileSystem_SetAcl" },
  { method: "PUT", path: "/webhdfs/v1/{path}?op=SETOWNER", operationId: "FileSystem_SetOwner" },
  {
    method: "PUT",
    path: "/webhdfs/v1/{path}?op=SETPERMISSION",
    operationId: "FileSystem_SetPermission",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Payload accepted as a request body. */
export type BodyData = string | ArrayBuffer;

/** `syncFlag` values shared by append/create/concurrent append. */
export type SyncFlag = "DATA" | "METADATA" | "CLOSE";

/** Expiration strategies accepted by `setFileExpiry`. */
export type ExpiryOption = "NeverExpire" | "RelativeToNow" | "RelativeToCreationDate" | "Absolute";

/** The type of a path object as reported by WebHDFS. */
export type FileType = "FILE" | "DIRECTORY";

/** Data Lake Store file or directory Access Control List information. */
export interface AclStatus {
  readonly entries?: readonly string[];
  readonly group?: string;
  readonly owner?: string;
  readonly permission?: string;
  readonly stickyBit?: boolean;
}

/** Response envelope for an ACL status lookup. */
export interface AclStatusResult {
  readonly aclStatus?: AclStatus;
}

/** Data Lake Store content summary information. */
export interface ContentSummary {
  readonly directoryCount?: number;
  readonly fileCount?: number;
  readonly length?: number;
  readonly spaceConsumed?: number;
}

/** Response envelope for a content summary lookup. */
export interface ContentSummaryResult {
  readonly contentSummary?: ContentSummary;
}

/** The result of a WebHDFS request or operation. */
export interface FileOperationResult {
  readonly boolean?: boolean;
}

/** Data Lake Store file or directory information. */
export interface FileStatusProperties {
  readonly accessTime?: number;
  readonly aclBit?: boolean;
  readonly blockSize?: number;
  readonly group?: string;
  readonly length?: number;
  readonly modificationTime?: number;
  readonly msExpirationTime?: number;
  readonly owner?: string;
  readonly pathSuffix?: string;
  readonly permission?: string;
  readonly type?: FileType;
}

/** Response envelope for a file status lookup. */
export interface FileStatusResult {
  readonly fileStatus?: FileStatusProperties;
}

/** Data Lake Store file status list information. */
export interface FileStatuses {
  readonly fileStatus?: readonly FileStatusProperties[];
}

/** Response envelope for a file status list lookup. */
export interface FileStatusesResult {
  readonly fileStatuses?: FileStatuses;
}

/** A WebHDFS remote exception as described by the OpenAPI document. */
export interface AdlsRemoteException {
  readonly exception?: string;
  readonly javaClassName?: string;
  readonly message?: string;
}

/** Data Lake Store filesystem error containing a specific WebHDFS exception. */
export interface AdlsError {
  readonly remoteException?: AdlsRemoteException;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://azuredatalakestore.net`. */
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

/** Common path/version parameters shared by every operation. */
export interface PathParams {
  /** Data Lake Store path starting with `/`. */
  path: string;
  apiVersion?: string;
}

/** Parameters for `concurrentAppend`. */
export interface ConcurrentAppendParams extends PathParams {
  appendMode?: "autocreate";
  syncFlag?: SyncFlag;
  content: BodyData;
}

/** Parameters for `setFileExpiry`. */
export interface SetFileExpiryParams extends PathParams {
  expiryOption: ExpiryOption;
  expireTime?: number;
}

/** Parameters for `checkAccess`. */
export interface CheckAccessParams extends PathParams {
  fsaction: string;
}

/** Parameters for `append`. */
export interface AppendParams extends PathParams {
  offset?: number;
  syncFlag?: SyncFlag;
  leaseId?: string;
  fileSessionId?: string;
  content: BodyData;
}

/** Parameters for `concat`. */
export interface ConcatParams extends PathParams {
  sources: readonly string[];
}

/** Parameters for `create`. */
export interface CreateParams extends PathParams {
  overwrite?: boolean;
  syncFlag?: SyncFlag;
  leaseId?: string;
  permission?: number;
  content?: BodyData;
}

/** Parameters for `delete`. */
export interface DeleteParams extends PathParams {
  recursive?: boolean;
}

/** Parameters for ACL lookups. */
export interface AclStatusParams extends PathParams {
  tooId?: boolean;
}

/** Parameters for `listFileStatus`. */
export interface ListFileStatusParams extends AclStatusParams {
  listSize?: number;
  listAfter?: string;
  listBefore?: string;
}

/** Parameters for `mkdirs`. */
export interface MkdirsParams extends PathParams {
  permission?: number;
}

/** Parameters for ACL entry mutation. */
export interface AclSpecParams extends PathParams {
  aclspec: string;
}

/** Parameters for `msConcat`. */
export interface MsConcatParams extends PathParams {
  deleteSourceDirectory?: boolean;
  sources: BodyData;
}

/** Parameters for `open`. */
export interface OpenParams extends PathParams {
  length?: number;
  offset?: number;
  fileSessionId?: string;
}

/** Parameters for `rename`. */
export interface RenameParams extends PathParams {
  destination: string;
}

/** Parameters for `setOwner`. */
export interface SetOwnerParams extends PathParams {
  owner?: string;
  group?: string;
}

/** Parameters for `setPermission`. */
export interface SetPermissionParams extends PathParams {
  permission?: string;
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

const DEFAULT_BASE_URL = "https://azuredatalakestore.net";
const DEFAULT_API_VERSION = "2016-11-01";
const WEBHDFS = "/webhdfs/v1";
const WEBHDFS_EXT = "/WebHdfsExt";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePath(value: string): string {
  if (value.length === 0) {
    throw new Error("Missing required path parameter: path");
  }
  if (!value.startsWith("/")) {
    throw new Error("Data Lake Store path must start with '/'");
  }
  return value.split("/").map(encodeURIComponent).join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string, ok: boolean): unknown {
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

function contentLength(data: BodyData): number {
  return typeof data === "string" ? new TextEncoder().encode(data).length : data.byteLength;
}

/**
 * Typed client for the Azure Data Lake Store filesystem API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://acct.azuredatalakestore.net", accessToken });
 * const status = await client.getFileStatus({ path: "/data/report.csv" });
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

  /** `POST /WebHdfsExt/{path}` with `op=CONCURRENTAPPEND` — orderless multi-writer append. */
  async concurrentAppend(params: ConcurrentAppendParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "POST",
      `${WEBHDFS_EXT}${encodePath(params.path)}`,
      {
        op: "CONCURRENTAPPEND",
        appendMode: params.appendMode,
        syncFlag: params.syncFlag,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      {
        data: params.content,
        contentType: "application/octet-stream",
        headers: { "Transfer-Encoding": "chunked" },
      },
      options
    );
  }

  /** `PUT /WebHdfsExt/{path}` with `op=SETEXPIRY` — set or remove file expiration. */
  async setFileExpiry(params: SetFileExpiryParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "PUT",
      `${WEBHDFS_EXT}${encodePath(params.path)}`,
      {
        op: "SETEXPIRY",
        expiryOption: params.expiryOption,
        expireTime: params.expireTime,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /webhdfs/v1/{path}` with `op=CHECKACCESS` — check `[rwx-]{3}` access. */
  async checkAccess(params: CheckAccessParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "GET",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "CHECKACCESS", fsaction: params.fsaction, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST ...?op=APPEND` — serial append to a file. */
  async append(params: AppendParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "POST",
      `${WEBHDFS}${encodePath(params.path)}`,
      {
        op: "APPEND",
        offset: params.offset,
        syncFlag: params.syncFlag,
        leaseId: params.leaseId,
        fileSessionId: params.fileSessionId,
        append: "true",
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      { data: params.content, contentType: "application/octet-stream" },
      options
    );
  }

  /** `POST ...?op=CONCAT` — concatenate source files into the destination. */
  async concat(params: ConcatParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "POST",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "CONCAT", sources: params.sources.join(","), "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT ...?op=CREATE` — create a file with optional content. */
  async create(params: CreateParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      {
        op: "CREATE",
        overwrite: params.overwrite,
        syncFlag: params.syncFlag,
        leaseId: params.leaseId,
        permission: params.permission,
        write: "true",
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      params.content === undefined
        ? undefined
        : { data: params.content, contentType: "application/octet-stream" },
      options
    );
  }

  /** `DELETE ...?op=DELETE` — delete a file or directory, optionally recursively. */
  async delete(params: DeleteParams, options: RequestOptions = {}): Promise<FileOperationResult> {
    return this.send<FileOperationResult>(
      "DELETE",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "DELETE", recursive: params.recursive, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET ...?op=GETACLSTATUS` — read the ACL entries of a path. */
  async getAclStatus(params: AclStatusParams, options: RequestOptions = {}): Promise<AclStatusResult> {
    return this.send<AclStatusResult>(
      "GET",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "GETACLSTATUS", tooId: params.tooId, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET ...?op=GETCONTENTSUMMARY` — read the content summary of a path. */
  async getContentSummary(params: PathParams, options: RequestOptions = {}): Promise<ContentSummaryResult> {
    return this.send<ContentSummaryResult>(
      "GET",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "GETCONTENTSUMMARY", "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET ...?op=GETFILESTATUS` — read the status of a path. */
  async getFileStatus(params: AclStatusParams, options: RequestOptions = {}): Promise<FileStatusResult> {
    return this.send<FileStatusResult>(
      "GET",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "GETFILESTATUS", tooId: params.tooId, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET ...?op=LISTSTATUS` — list a directory with optional pagination. */
  async listFileStatus(
    params: ListFileStatusParams,
    options: RequestOptions = {}
  ): Promise<FileStatusesResult> {
    return this.send<FileStatusesResult>(
      "GET",
      `${WEBHDFS}${encodePath(params.path)}`,
      {
        op: "LISTSTATUS",
        listSize: params.listSize,
        listAfter: params.listAfter,
        listBefore: params.listBefore,
        tooId: params.tooId,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `PUT ...?op=MKDIRS` — create a directory. */
  async mkdirs(params: MkdirsParams, options: RequestOptions = {}): Promise<FileOperationResult> {
    return this.send<FileOperationResult>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "MKDIRS", permission: params.permission, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT ...?op=MODIFYACLENTRIES` — modify existing ACL entries. */
  async modifyAclEntries(params: AclSpecParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "MODIFYACLENTRIES", aclspec: params.aclspec, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST ...?op=MSCONCAT` — concatenate many source files listed in the body. */
  async msConcat(params: MsConcatParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "POST",
      `${WEBHDFS}${encodePath(params.path)}`,
      {
        op: "MSCONCAT",
        deleteSourceDirectory: params.deleteSourceDirectory,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      { data: params.sources, contentType: "application/octet-stream" },
      options
    );
  }

  /** `GET ...?op=OPEN` — read a byte range of a file as raw bytes. */
  async open(params: OpenParams, options: RequestOptions = {}): Promise<Uint8Array> {
    return this.send<Uint8Array>(
      "GET",
      `${WEBHDFS}${encodePath(params.path)}`,
      {
        op: "OPEN",
        length: params.length,
        offset: params.offset,
        fileSessionId: params.fileSessionId,
        read: "true",
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options,
      true
    );
  }

  /** `PUT ...?op=REMOVEACL` — remove the ACL of a path. */
  async removeAcl(params: PathParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "REMOVEACL", "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT ...?op=REMOVEACLENTRIES` — remove specific ACL entries. */
  async removeAclEntries(params: AclSpecParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "REMOVEACLENTRIES", aclspec: params.aclspec, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT ...?op=REMOVEDEFAULTACL` — remove the default ACL of a directory. */
  async removeDefaultAcl(params: PathParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "REMOVEDEFAULTACL", "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT ...?op=RENAME` — move or rename a path. */
  async rename(params: RenameParams, options: RequestOptions = {}): Promise<FileOperationResult> {
    return this.send<FileOperationResult>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "RENAME", destination: params.destination, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT ...?op=SETACL` — replace the ACL of a path. */
  async setAcl(params: AclSpecParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      { op: "SETACL", aclspec: params.aclspec, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT ...?op=SETOWNER` — set the owner and/or group of a path. */
  async setOwner(params: SetOwnerParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      {
        op: "SETOWNER",
        owner: params.owner,
        group: params.group,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `PUT ...?op=SETPERMISSION` — set the permission of a path. */
  async setPermission(params: SetPermissionParams, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "PUT",
      `${WEBHDFS}${encodePath(params.path)}`,
      {
        op: "SETPERMISSION",
        permission: params.permission,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: { data: BodyData; contentType: string; headers?: Record<string, string> } | undefined,
    options: RequestOptions,
    binary = false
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
        headers.set("Accept", binary ? "application/octet-stream" : "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        for (const [key, value] of Object.entries(body?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", body.contentType);
          headers.set("Content-Length", String(contentLength(body.data)));
          init.body = body.data;
        }

        const response = await this.fetchFn(url, init);

        if (response.ok) {
          if (binary) {
            return new Uint8Array(await response.arrayBuffer()) as T;
          }
          return parseJson(await response.text(), true) as T;
        }

        const text = await response.text();
        const parsed = parseJson(text, false);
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
