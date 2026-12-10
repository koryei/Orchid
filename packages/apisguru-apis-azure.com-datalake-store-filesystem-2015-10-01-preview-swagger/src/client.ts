/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Store filesystem API
 * (`apisguru-apis-azure.com-datalake-store-filesystem-2015-10-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * 100% of the operations defined in the Data Lake Store filesystem OpenAPI
 * document (both `paths` and `x-ms-paths`).
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/WebHdfsExt/{filePath}", operationId: "FileSystem_ConcurrentAppend" },
  { method: "PUT", path: "/WebHdfsExt/{filePath}", operationId: "FileSystem_SetFileExpiry" },
  { method: "GET", path: "/webhdfs/v1/{path}", operationId: "FileSystem_CheckAccess" },
  { method: "PUT", path: "/webhdfs/v1/{path}", operationId: "FileSystem_Mkdirs" },
  {
    method: "GET",
    path: "/webhdfs/v1/{aclFilePath}?op=REMOVEACL",
    operationId: "FileSystem_GetAclStatus",
  },
  { method: "PUT", path: "/webhdfs/v1/{aclFilePath}?op=REMOVEACL", operationId: "FileSystem_RemoveAcl" },
  {
    method: "PUT",
    path: "/webhdfs/v1/{defaultAclFilePath}?op=REMOVEDEFAULTACL",
    operationId: "FileSystem_RemoveDefaultAcl",
  },
  { method: "POST", path: "/webhdfs/v1/{destinationPath}?op=CONCAT", operationId: "FileSystem_Concat" },
  { method: "GET", path: "/webhdfs/v1/{directFilePath}?op=APPEND", operationId: "FileSystem_Open" },
  { method: "POST", path: "/webhdfs/v1/{directFilePath}?op=APPEND", operationId: "FileSystem_Append" },
  { method: "PUT", path: "/webhdfs/v1/{directFilePath}?op=APPEND", operationId: "FileSystem_Create" },
  { method: "DELETE", path: "/webhdfs/v1/{filePath}?op=DELETE", operationId: "FileSystem_Delete" },
  {
    method: "POST",
    path: "/webhdfs/v1/{flushFilePath}?op=APPEND;append=true;flush=true",
    operationId: "FileSystem_Flush",
  },
  {
    method: "GET",
    path: "/webhdfs/v1/{getFilePath}?op=MSGETFILESTATUS",
    operationId: "FileSystem_GetFileStatus",
  },
  {
    method: "GET",
    path: "/webhdfs/v1/{listFilePath}?op=MSLISTSTATUS",
    operationId: "FileSystem_ListFileStatus",
  },
  {
    method: "PUT",
    path: "/webhdfs/v1/{modifyAclFilePath}?op=MODIFYACLENTRIES",
    operationId: "FileSystem_ModifyAclEntries",
  },
  {
    method: "POST",
    path: "/webhdfs/v1/{msConcatDestinationPath}?op=MSCONCAT",
    operationId: "FileSystem_MsConcat",
  },
  {
    method: "PUT",
    path: "/webhdfs/v1/{removeAclFilePath}?op=REMOVEACLENTRIES",
    operationId: "FileSystem_RemoveAclEntries",
  },
  { method: "PUT", path: "/webhdfs/v1/{renameFilePath}?op=RENAME", operationId: "FileSystem_Rename" },
  { method: "PUT", path: "/webhdfs/v1/{setAclFilePath}?op=SETACL", operationId: "FileSystem_SetAcl" },
  { method: "PUT", path: "/webhdfs/v1/{setOwnerFilePath}?op=SETOWNER", operationId: "FileSystem_SetOwner" },
  {
    method: "PUT",
    path: "/webhdfs/v1/{setPermissionFilePath}?op=SETPERMISSION",
    operationId: "FileSystem_SetPermission",
  },
  {
    method: "GET",
    path: "/webhdfs/va/{getContentSummaryFilePath}?op=GETCONTENTSUMMARY",
    operationId: "FileSystem_GetContentSummary",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | null
  | undefined;

/** Request payload accepted by the streaming operations. */
export type RequestBody = string | ArrayBuffer | Blob;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link DataLakeStoreFileSystemClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-10-01-preview`. */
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

/** The result of a request or operation. */
export interface FileOperationResult {
  readonly boolean?: boolean;
}

/** Data Lake Store file or directory information. */
export interface FileStatusProperties {
  readonly accessTime?: number;
  readonly blockSize?: number;
  readonly childrenNum?: number;
  readonly expirationTime?: number;
  readonly group?: string;
  readonly length?: number;
  readonly modificationTime?: number;
  readonly owner?: string;
  readonly pathSuffix?: string;
  readonly permission?: string;
  readonly type?: "FILE" | "DIRECTORY";
}

/** File status response envelope. */
export interface FileStatusResult {
  readonly FileStatus?: FileStatusProperties;
}

/** List of file status properties. */
export interface FileStatuses {
  readonly FileStatus?: readonly FileStatusProperties[];
}

/** File status list response envelope. */
export interface FileStatusesResult {
  readonly FileStatuses?: FileStatuses;
}

/** Access Control List information. */
export interface AclStatus {
  readonly entries?: readonly string[];
  readonly group?: string;
  readonly owner?: string;
  readonly permission?: number;
  readonly stickyBit?: boolean;
}

/** ACL response envelope. */
export interface AclStatusResult {
  readonly AclStatus?: AclStatus;
}

/** Content summary information. */
export interface ContentSummary {
  readonly directoryCount?: number;
  readonly fileCount?: number;
  readonly length?: number;
  readonly spaceConsumed?: number;
}

/** Content summary response envelope. */
export interface ContentSummaryResult {
  readonly ContentSummary?: ContentSummary;
}

/** WebHDFS remote exception. */
export interface AdlsRemoteException {
  readonly exception?: string;
  readonly javaClassName?: string;
  readonly message?: string;
}

/** Filesystem error envelope. */
export interface AdlsError {
  readonly RemoteException?: AdlsRemoteException;
}

/** Expiry option accepted by {@link DataLakeStoreFileSystemClient.setFileExpiry}. */
export type ExpiryOptionType = "NeverExpire" | "RelativeToNow" | "RelativeToCreationDate" | "Absolute";

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2015-10-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: RequestBody;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
  readonly binary?: boolean;
}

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

function encodePathValue(value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error("Missing path parameter value");
  }
  return `/${segments.join("/")}`;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
  return filled.replace(/\/{2,}/g, "/");
}

function splitTemplate(template: string): { pathname: string; query: Record<string, string> } {
  const parts = template.split("?");
  const pathname = parts[0] ?? "";
  const query: Record<string, string> = {};
  const rawQuery = parts[1];
  if (rawQuery !== undefined) {
    for (const chunk of rawQuery.split(/[&;]/)) {
      if (chunk.length === 0) {
        continue;
      }
      const eq = chunk.indexOf("=");
      const key = eq < 0 ? chunk : chunk.slice(0, eq);
      const value = eq < 0 ? "" : chunk.slice(eq + 1);
      if (key.length > 0) {
        query[key] = value;
      }
    }
  }
  return { pathname, query };
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      return text;
    }
    return text;
  }
}

/**
 * Typed client for the Azure Data Lake Store filesystem (WebHDFS) API.
 *
 * @example
 * const client = new DataLakeStoreFileSystemClient({ token: process.env.ADLS_TOKEN });
 * const status = await client.getFileStatus("/data/file.csv");
 */
export class DataLakeStoreFileSystemClient {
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

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(pathname: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = pathname.startsWith("/") ? pathname : `/${pathname}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    return url;
  }

  /** `POST /WebHdfsExt/{filePath}` - appends to a file supporting concurrent appends. */
  async concurrentAppend(
    filePath: string,
    content: RequestBody,
    params: { appendMode?: "autocreate"; transferEncoding?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("POST", "/WebHdfsExt/{filePath}", { filePath }, {
      query: { appendMode: params.appendMode, op: "CONCURRENTAPPEND" },
      body: content,
      headers: { "Transfer-Encoding": params.transferEncoding ?? "chunked" },
      signal: options.signal,
    });
  }

  /** `PUT /WebHdfsExt/{filePath}` - sets or removes the expiration time of a file. */
  async setFileExpiry(
    filePath: string,
    expiryOption: ExpiryOptionType,
    expireTime?: number,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("PUT", "/WebHdfsExt/{filePath}", { filePath }, {
      query: { expiryOption, expireTime, op: "SETEXPIRY" },
      signal: options.signal,
    });
  }

  /** `GET /webhdfs/v1/{path}` - checks access permissions for a path. */
  async checkAccess(
    path: string,
    params: { fsaction?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("GET", "/webhdfs/v1/{path}", { path }, {
      query: { fsaction: params.fsaction, op: "CHECKACCESS" },
      signal: options.signal,
    });
  }

  /** `PUT /webhdfs/v1/{path}` - creates a directory and any missing parents. */
  async mkdirs(path: string, options: RequestOptions = {}): Promise<FileOperationResult> {
    return this.send<FileOperationResult>("PUT", "/webhdfs/v1/{path}", { path }, {
      query: { op: "MKDIRS" },
      signal: options.signal,
    });
  }

  /** `GET /webhdfs/v1/{aclFilePath}` - gets the ACL entries of a file or directory. */
  async getAclStatus(aclFilePath: string, options: RequestOptions = {}): Promise<AclStatusResult> {
    return this.send<AclStatusResult>("GET", "/webhdfs/v1/{aclFilePath}?op=REMOVEACL", { aclFilePath }, {
      query: { op: "MSGETACLSTATUS" },
      signal: options.signal,
    });
  }

  /** `PUT /webhdfs/v1/{aclFilePath}` - removes the ACL of a file or directory. */
  async removeAcl(aclFilePath: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("PUT", "/webhdfs/v1/{aclFilePath}?op=REMOVEACL", { aclFilePath }, {
      signal: options.signal,
    });
  }

  /** `PUT /webhdfs/v1/{defaultAclFilePath}` - removes the default ACL of a directory. */
  async removeDefaultAcl(defaultAclFilePath: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw(
      "PUT",
      "/webhdfs/v1/{defaultAclFilePath}?op=REMOVEDEFAULTACL",
      { defaultAclFilePath },
      { signal: options.signal }
    );
  }

  /** `POST /webhdfs/v1/{destinationPath}` - concatenates source files into a destination file. */
  async concat(destinationPath: string, sources: readonly string[], options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("POST", "/webhdfs/v1/{destinationPath}?op=CONCAT", { destinationPath }, {
      query: { sources },
      signal: options.signal,
    });
  }

  /** `GET /webhdfs/v1/{directFilePath}` - opens and reads from a file. */
  async open(
    directFilePath: string,
    params: { length?: number; offset?: number } = {},
    options: RequestOptions = {}
  ): Promise<Uint8Array> {
    const result = await this.sendRaw("GET", "/webhdfs/v1/{directFilePath}?op=APPEND", { directFilePath }, {
      query: { length: params.length, offset: params.offset, op: "OPEN", read: "true" },
      signal: options.signal,
      binary: true,
    });
    return result.data instanceof Uint8Array ? result.data : new Uint8Array();
  }

  /** `POST /webhdfs/v1/{directFilePath}` - appends to a file (serial append). */
  async append(
    directFilePath: string,
    content: RequestBody,
    params: { offset?: number } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("POST", "/webhdfs/v1/{directFilePath}?op=APPEND", { directFilePath }, {
      query: { offset: params.offset, op: "APPEND", append: "true" },
      body: content,
      signal: options.signal,
    });
  }

  /** `PUT /webhdfs/v1/{directFilePath}` - creates a file with optional content. */
  async create(
    directFilePath: string,
    content?: RequestBody,
    params: { overwrite?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("PUT", "/webhdfs/v1/{directFilePath}?op=APPEND", { directFilePath }, {
      query: { overwrite: params.overwrite, op: "CREATE", write: "true" },
      body: content,
      signal: options.signal,
    });
  }

  /** `DELETE /webhdfs/v1/{filePath}` - deletes a file or directory. */
  async delete(
    filePath: string,
    params: { recursive?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<FileOperationResult> {
    return this.send<FileOperationResult>("DELETE", "/webhdfs/v1/{filePath}?op=DELETE", { filePath }, {
      query: { recursive: params.recursive },
      signal: options.signal,
    });
  }

  /** `POST /webhdfs/v1/{flushFilePath}` - flushes a file written with concurrent appends. */
  async flush(flushFilePath: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw(
      "POST",
      "/webhdfs/v1/{flushFilePath}?op=APPEND;append=true;flush=true",
      { flushFilePath },
      { signal: options.signal }
    );
  }

  /** `GET /webhdfs/v1/{getFilePath}` - gets the status of a file or directory. */
  async getFileStatus(getFilePath: string, options: RequestOptions = {}): Promise<FileStatusResult> {
    return this.send<FileStatusResult>(
      "GET",
      "/webhdfs/v1/{getFilePath}?op=MSGETFILESTATUS",
      { getFilePath },
      { signal: options.signal }
    );
  }

  /** `GET /webhdfs/v1/{listFilePath}` - lists the entries of a directory. */
  async listFileStatus(
    listFilePath: string,
    params: { listSize?: number; listAfter?: string; listBefore?: string } = {},
    options: RequestOptions = {}
  ): Promise<FileStatusesResult> {
    return this.send<FileStatusesResult>(
      "GET",
      "/webhdfs/v1/{listFilePath}?op=MSLISTSTATUS",
      { listFilePath },
      {
        query: {
          listSize: params.listSize,
          listAfter: params.listAfter,
          listBefore: params.listBefore,
        },
        signal: options.signal,
      }
    );
  }

  /** `PUT /webhdfs/v1/{modifyAclFilePath}` - modifies existing ACL entries. */
  async modifyAclEntries(
    modifyAclFilePath: string,
    aclspec: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "PUT",
      "/webhdfs/v1/{modifyAclFilePath}?op=MODIFYACLENTRIES",
      { modifyAclFilePath },
      { query: { aclspec }, signal: options.signal }
    );
  }

  /** `POST /webhdfs/v1/{msConcatDestinationPath}` - concatenates many source files. */
  async msConcat(
    msConcatDestinationPath: string,
    content: RequestBody,
    params: { deleteSourceDirectory?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      "/webhdfs/v1/{msConcatDestinationPath}?op=MSCONCAT",
      { msConcatDestinationPath },
      { query: { deleteSourceDirectory: params.deleteSourceDirectory }, body: content, signal: options.signal }
    );
  }

  /** `PUT /webhdfs/v1/{removeAclFilePath}` - removes existing ACL entries. */
  async removeAclEntries(
    removeAclFilePath: string,
    aclspec: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "PUT",
      "/webhdfs/v1/{removeAclFilePath}?op=REMOVEACLENTRIES",
      { removeAclFilePath },
      { query: { aclspec }, signal: options.signal }
    );
  }

  /** `PUT /webhdfs/v1/{renameFilePath}` - renames or moves a file or directory. */
  async rename(
    renameFilePath: string,
    destination: string,
    options: RequestOptions = {}
  ): Promise<FileOperationResult> {
    return this.send<FileOperationResult>(
      "PUT",
      "/webhdfs/v1/{renameFilePath}?op=RENAME",
      { renameFilePath },
      { query: { destination }, signal: options.signal }
    );
  }

  /** `PUT /webhdfs/v1/{setAclFilePath}` - sets the ACL of a file or directory. */
  async setAcl(setAclFilePath: string, aclspec: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw(
      "PUT",
      "/webhdfs/v1/{setAclFilePath}?op=SETACL",
      { setAclFilePath },
      { query: { aclspec }, signal: options.signal }
    );
  }

  /** `PUT /webhdfs/v1/{setOwnerFilePath}` - sets the owner and/or group of a path. */
  async setOwner(
    setOwnerFilePath: string,
    params: { owner?: string; group?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("PUT", "/webhdfs/v1/{setOwnerFilePath}?op=SETOWNER", { setOwnerFilePath }, {
      query: { owner: params.owner, group: params.group },
      signal: options.signal,
    });
  }

  /** `PUT /webhdfs/v1/{setPermissionFilePath}` - sets the permission of a path. */
  async setPermission(
    setPermissionFilePath: string,
    params: { permission?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "PUT",
      "/webhdfs/v1/{setPermissionFilePath}?op=SETPERMISSION",
      { setPermissionFilePath },
      { query: { permission: params.permission }, signal: options.signal }
    );
  }

  /** `GET /webhdfs/va/{getContentSummaryFilePath}` - gets the content summary of a path. */
  async getContentSummary(
    getContentSummaryFilePath: string,
    options: RequestOptions = {}
  ): Promise<ContentSummaryResult> {
    return this.send<ContentSummaryResult>(
      "GET",
      "/webhdfs/va/{getContentSummaryFilePath}?op=GETCONTENTSUMMARY",
      { getContentSummaryFilePath },
      { signal: options.signal }
    );
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    options: SendOptions
  ): Promise<T> {
    const result = await this.sendRaw(method, template, pathParams, options);
    return result.data as T;
  }

  private async sendRaw(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    options: SendOptions
  ): Promise<RawResult> {
    const { pathname, query: fixedQuery } = splitTemplate(template);
    const resolvedPath = fillPath(pathname, pathParams);
    const url = this.buildUrl(resolvedPath, {
      ...fixedQuery,
      ...options.query,
      "api-version": this.apiVersion,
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/octet-stream");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: options.body,
          signal: controller.signal,
        });

        if (options.binary === true) {
          if (response.ok) {
            const buffer = await response.arrayBuffer();
            return { status: response.status, headers: response.headers, data: new Uint8Array(buffer) };
          }
          const errorText = await response.text();
          const parsedError = parseBody(errorText, false);
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(`HTTP ${response.status} for ${method} ${resolvedPath}`, response.status, parsedError);
        }

        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${resolvedPath}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${resolvedPath}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new DataLakeStoreFileSystemClient(options)`. */
export function createClient(options: ClientOptions = {}): DataLakeStoreFileSystemClient {
  return new DataLakeStoreFileSystemClient(options);
}
