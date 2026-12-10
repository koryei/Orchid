/**
 * Zero-dependency TypeScript SDK for the HubSpot Files API (v3).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `Blob` and
 * `AbortController`. Every operation of the OpenAPI document is exposed as a
 * typed method and mirrored in {@link SDK_ENDPOINTS}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/files/v3/files", operationId: "post-/files/v3/files_upload" },
  {
    method: "POST",
    path: "/files/v3/files/import-from-url/async",
    operationId: "post-/files/v3/files/import-from-url/async_importFromUrl",
  },
  {
    method: "GET",
    path: "/files/v3/files/import-from-url/async/tasks/{taskId}/status",
    operationId: "get-/files/v3/files/import-from-url/async/tasks/{taskId}/status_checkImport",
  },
  {
    method: "GET",
    path: "/files/v3/files/search",
    operationId: "get-/files/v3/files/search_doSearch",
  },
  {
    method: "GET",
    path: "/files/v3/files/stat/{path}",
    operationId: "get-/files/v3/files/stat/{path}_getMetadata",
  },
  {
    method: "DELETE",
    path: "/files/v3/files/{fileId}",
    operationId: "delete-/files/v3/files/{fileId}_archive",
  },
  {
    method: "GET",
    path: "/files/v3/files/{fileId}",
    operationId: "get-/files/v3/files/{fileId}_getById",
  },
  {
    method: "PATCH",
    path: "/files/v3/files/{fileId}",
    operationId: "patch-/files/v3/files/{fileId}_updateProperties",
  },
  {
    method: "PUT",
    path: "/files/v3/files/{fileId}",
    operationId: "put-/files/v3/files/{fileId}_replace",
  },
  {
    method: "DELETE",
    path: "/files/v3/files/{fileId}/gdpr-delete",
    operationId: "delete-/files/v3/files/{fileId}/gdpr-delete_archiveGDPR",
  },
  {
    method: "GET",
    path: "/files/v3/files/{fileId}/signed-url",
    operationId: "get-/files/v3/files/{fileId}/signed-url_getSignedUrl",
  },
  { method: "POST", path: "/files/v3/folders", operationId: "post-/files/v3/folders_create" },
  {
    method: "GET",
    path: "/files/v3/folders/search",
    operationId: "get-/files/v3/folders/search_doSearch",
  },
  {
    method: "POST",
    path: "/files/v3/folders/update/async",
    operationId: "post-/files/v3/folders/update/async_updateProperties",
  },
  {
    method: "GET",
    path: "/files/v3/folders/update/async/tasks/{taskId}/status",
    operationId: "get-/files/v3/folders/update/async/tasks/{taskId}/status_checkUpdateStatus",
  },
  {
    method: "DELETE",
    path: "/files/v3/folders/{folderId}",
    operationId: "delete-/files/v3/folders/{folderId}_archive",
  },
  {
    method: "GET",
    path: "/files/v3/folders/{folderId}",
    operationId: "get-/files/v3/folders/{folderId}_getById",
  },
  {
    method: "DELETE",
    path: "/files/v3/folders/{folderPath}",
    operationId: "delete-/files/v3/folders/{folderPath}_archiveByPath",
  },
  {
    method: "GET",
    path: "/files/v3/folders/{folderPath}",
    operationId: "get-/files/v3/folders/{folderPath}_getByPath",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | null
  | undefined;

/** Value accepted as a path parameter. Slashes are preserved for path-like ids. */
export type PathValue = string | number;

/** File access level accepted by the API. */
export type FileAccess =
  | "PUBLIC_INDEXABLE"
  | "PUBLIC_NOT_INDEXABLE"
  | "HIDDEN_INDEXABLE"
  | "HIDDEN_NOT_INDEXABLE"
  | "HIDDEN_PRIVATE"
  | "PRIVATE";

/** Duplicate validation strategy for imports. */
export type DuplicateValidationStrategy = "NONE" | "REJECT" | "RETURN_EXISTING";

/** Duplicate validation scope for imports. */
export type DuplicateValidationScope = "ENTIRE_PORTAL" | "EXACT_FOLDER";

/** Async task status. */
export type TaskStatus = "PENDING" | "PROCESSING" | "CANCELED" | "COMPLETE";

/** Image size presets accepted by the signed URL operation. */
export type SignedUrlSize = "thumb" | "icon" | "medium" | "preview";

/** Link to the next page of a collection. */
export interface NextPage {
  after: string;
  link?: string;
}

/** Link to the previous page of a collection. */
export interface PreviousPage {
  before: string;
  link?: string;
}

/** Cursor pagination of a collection response. */
export interface Paging {
  next?: NextPage;
  prev?: PreviousPage;
}

/** A file stored in the file manager. */
export interface HubSpotFile {
  id?: string;
  name?: string;
  path?: string;
  parentFolderId?: string;
  size?: number;
  height?: number;
  width?: number;
  encoding?: string;
  type?: string;
  extension?: string;
  access?: FileAccess;
  archived?: boolean;
  archivedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  expiresAt?: number;
  defaultHostingUrl?: string;
  url?: string;
  isUsableInContent?: boolean;
}

/** A folder stored in the file manager. */
export interface Folder {
  id?: string;
  name?: string;
  path?: string;
  parentFolderId?: string;
  archived?: boolean;
  archivedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Collection of files with optional paging. */
export interface CollectionResponseFile {
  results: HubSpotFile[];
  paging?: Paging;
}

/** Collection of folders with optional paging. */
export interface CollectionResponseFolder {
  results: Folder[];
  paging?: Paging;
}

/** Metadata of a path that can resolve to a file or a folder. */
export interface FileStat {
  file?: HubSpotFile;
  folder?: Folder;
}

/** Signed URL granting temporary access to a private file. */
export interface SignedUrl {
  url: string;
  expiresAt: string;
  name: string;
  extension: string;
  size: number;
  type: string;
  height?: number;
  width?: number;
}

/** Locator of an asynchronous import-from-URL task. */
export interface ImportFromUrlTaskLocator {
  id: string;
  links: Record<string, string>;
}

/** Locator of an asynchronous folder update task. */
export interface FolderUpdateTaskLocator {
  id: string;
  links: Record<string, string>;
}

/** Detailed error entry. */
export interface ErrorDetail {
  message: string;
  code?: string;
  context?: Record<string, string[]>;
  in?: string;
  subCategory?: string;
}

/** Error entry attached to asynchronous action results. */
export interface StandardError {
  category: string;
  context: Record<string, string[]>;
  errors: ErrorDetail[];
  links: Record<string, string>;
  message: string;
  status: string;
  id?: string;
  subCategory?: Record<string, never>;
}

/** Top level error payload returned by the API. */
export interface HubSpotError {
  category: string;
  correlationId: string;
  message: string;
  context?: Record<string, string[]>;
  errors?: ErrorDetail[];
  links?: Record<string, string>;
  subCategory?: string;
}

/** Result of an asynchronous file action. */
export interface FileActionResponse {
  taskId: string;
  status: TaskStatus;
  startedAt: string;
  completedAt: string;
  requestedAt?: string;
  numErrors?: number;
  errors?: StandardError[];
  links?: Record<string, string>;
  result?: HubSpotFile;
}

/** Result of an asynchronous folder action. */
export interface FolderActionResponse {
  taskId: string;
  status: TaskStatus;
  startedAt: string;
  completedAt: string;
  requestedAt?: string;
  numErrors?: number;
  errors?: StandardError[];
  links?: Record<string, string>;
  result?: Folder;
}

/** Body of `POST /files/v3/files/import-from-url/async`. */
export interface ImportFromUrlInput {
  access: FileAccess;
  url: string;
  name?: string;
  folderId?: string;
  folderPath?: string;
  overwrite?: boolean;
  duplicateValidationScope?: DuplicateValidationScope;
  duplicateValidationStrategy?: DuplicateValidationStrategy;
  ttl?: string;
}

/** Body of `PATCH /files/v3/files/{fileId}`. */
export interface FileUpdateInput {
  access?: FileAccess;
  expiresAt?: number;
  isUsableInContent?: boolean;
  name?: string;
  parentFolderId?: string;
  parentFolderPath?: string;
}

/** Body of `POST /files/v3/folders`. */
export interface FolderInput {
  name: string;
  parentFolderId?: string;
  parentPath?: string;
}

/** Body of `POST /files/v3/folders/update/async`. */
export interface FolderUpdateInput {
  id: string;
  name?: string;
  parentFolderId?: number;
}

/** Input of `POST /files/v3/files` (multipart upload). */
export interface UploadFileInput {
  file: Blob | string;
  fileName?: string;
  folderId?: string;
  folderPath?: string;
  options?: string;
  charsetHunch?: string;
}

/** Input of `PUT /files/v3/files/{fileId}` (multipart replace). */
export interface ReplaceFileInput {
  file: Blob | string;
  options?: string;
  charsetHunch?: string;
}

/** The `properties` query parameter shared by read operations. */
export interface PropertiesParams {
  properties?: readonly string[];
}

/** Query parameters of `GET /files/v3/files/search`. */
export interface FileSearchParams {
  properties?: readonly string[];
  after?: string;
  before?: string;
  limit?: number;
  sort?: readonly string[];
  id?: string;
  createdAt?: string;
  createdAtLte?: string;
  createdAtGte?: string;
  updatedAt?: string;
  updatedAtLte?: string;
  updatedAtGte?: string;
  name?: string;
  path?: string;
  parentFolderId?: number;
  size?: number;
  height?: number;
  width?: number;
  encoding?: string;
  type?: string;
  extension?: string;
  url?: string;
  isUsableInContent?: boolean;
  allowsAnonymousAccess?: boolean;
}

/** Query parameters of `GET /files/v3/folders/search`. */
export interface FolderSearchParams {
  properties?: readonly string[];
  after?: string;
  before?: string;
  limit?: number;
  sort?: readonly string[];
  id?: string;
  createdAt?: string;
  createdAtLte?: string;
  createdAtGte?: string;
  updatedAt?: string;
  updatedAtLte?: string;
  updatedAtGte?: string;
  name?: string;
  path?: string;
  parentFolderId?: number;
}

/** Query parameters of `GET /files/v3/files/{fileId}/signed-url`. */
export interface SignedUrlParams {
  size?: SignedUrlSize;
  expirationSeconds?: number;
  upscale?: boolean;
}

/** Constructor options for {@link HubSpotFilesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Private app key sent as the `private-app-legacy` header. */
  apiKey?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://api.hubapi.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NUMERIC_ID = /^\d+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a path parameter segment by segment so that path-like ids
 * (`{path}`, `{folderPath}`) keep their slashes while traversal is rejected.
 */
function encodePathValue(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("\0") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/").filter((segment) => segment.length > 0);
  for (const segment of segments) {
    if (segment === ".." || segment === ".") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  if (segments.length === 0) {
    throw new Error(`Empty path parameter: ${raw}`);
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function numericId(name: string, value: string): string {
  if (!NUMERIC_ID.test(value)) {
    throw new Error(`Invalid ${name} (expected numeric id): ${value}`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function buildForm(fields: Record<string, Blob | string | undefined>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) {
      form.append(key, value);
    }
  }
  return form;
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
 * Typed client for the HubSpot Files API (v3).
 *
 * @example
 * const client = new HubSpotFilesClient({ apiKey: process.env.HUBSPOT_KEY });
 * const files = await client.searchFiles({ name: "logo", limit: 10 });
 */
export class HubSpotFilesClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl<Q extends object = Record<string, QueryValue>>(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Q = {} as Q
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /files/v3/files` - upload a single file as multipart form data. */
  async uploadFile(input: UploadFileInput, options: RequestOptions = {}): Promise<HubSpotFile> {
    const form = buildForm({
      file: input.file,
      fileName: input.fileName,
      folderId: input.folderId,
      folderPath: input.folderPath,
      options: input.options,
      charsetHunch: input.charsetHunch,
    });
    return this.request<HubSpotFile>("POST", "/files/v3/files", { form, options });
  }

  /** `POST /files/v3/files/import-from-url/async` - import the file at a URL. */
  async importFromUrl(
    body: ImportFromUrlInput,
    options: RequestOptions = {}
  ): Promise<ImportFromUrlTaskLocator> {
    if (!/^https?:\/\//i.test(body.url)) {
      throw new Error(`Invalid import URL: ${body.url}`);
    }
    return this.request<ImportFromUrlTaskLocator>(
      "POST",
      "/files/v3/files/import-from-url/async",
      { body, options }
    );
  }

  /** `GET /files/v3/files/import-from-url/async/tasks/{taskId}/status` - poll an import. */
  async checkImportStatus(
    taskId: string,
    options: RequestOptions = {}
  ): Promise<FileActionResponse> {
    return this.request<FileActionResponse>(
      "GET",
      "/files/v3/files/import-from-url/async/tasks/{taskId}/status",
      { pathParams: { taskId }, options }
    );
  }

  /** `GET /files/v3/files/search` - search files in the file manager. */
  async searchFiles(
    params: FileSearchParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionResponseFile> {
    return this.request<CollectionResponseFile>("GET", "/files/v3/files/search", {
      query: params,
      options,
    });
  }

  /** `GET /files/v3/files/stat/{path}` - metadata of a file or folder path. */
  async getMetadataByPath(
    filePath: string,
    params: PropertiesParams = {},
    options: RequestOptions = {}
  ): Promise<FileStat> {
    return this.request<FileStat>("GET", "/files/v3/files/stat/{path}", {
      pathParams: { path: filePath },
      query: params,
      options,
    });
  }

  /** `DELETE /files/v3/files/{fileId}` - archive a file. */
  async archiveFile(fileId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/files/v3/files/{fileId}", {
      pathParams: { fileId: numericId("fileId", fileId) },
      options,
    });
  }

  /** `GET /files/v3/files/{fileId}` - read a file by id. */
  async getFileById(
    fileId: string,
    params: PropertiesParams = {},
    options: RequestOptions = {}
  ): Promise<HubSpotFile> {
    return this.request<HubSpotFile>("GET", "/files/v3/files/{fileId}", {
      pathParams: { fileId: numericId("fileId", fileId) },
      query: params,
      options,
    });
  }

  /** `PATCH /files/v3/files/{fileId}` - update file properties. */
  async updateFileProperties(
    fileId: string,
    body: FileUpdateInput,
    options: RequestOptions = {}
  ): Promise<HubSpotFile> {
    return this.request<HubSpotFile>("PATCH", "/files/v3/files/{fileId}", {
      pathParams: { fileId: numericId("fileId", fileId) },
      body,
      options,
    });
  }

  /** `PUT /files/v3/files/{fileId}` - replace the content of a file. */
  async replaceFile(
    fileId: string,
    input: ReplaceFileInput,
    options: RequestOptions = {}
  ): Promise<HubSpotFile> {
    const form = buildForm({
      file: input.file,
      options: input.options,
      charsetHunch: input.charsetHunch,
    });
    return this.request<HubSpotFile>("PUT", "/files/v3/files/{fileId}", {
      pathParams: { fileId: numericId("fileId", fileId) },
      form,
      options,
    });
  }

  /** `DELETE /files/v3/files/{fileId}/gdpr-delete` - GDPR delete a file. */
  async archiveFileGDPR(fileId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/files/v3/files/{fileId}/gdpr-delete", {
      pathParams: { fileId: numericId("fileId", fileId) },
      options,
    });
  }

  /** `GET /files/v3/files/{fileId}/signed-url` - signed URL of a private file. */
  async getSignedUrl(
    fileId: string,
    params: SignedUrlParams = {},
    options: RequestOptions = {}
  ): Promise<SignedUrl> {
    return this.request<SignedUrl>("GET", "/files/v3/files/{fileId}/signed-url", {
      pathParams: { fileId: numericId("fileId", fileId) },
      query: params,
      options,
    });
  }

  /** `POST /files/v3/folders` - create a folder. */
  async createFolder(body: FolderInput, options: RequestOptions = {}): Promise<Folder> {
    if (body.name.trim().length === 0) {
      throw new Error("Folder name must not be empty");
    }
    if (body.parentFolderId !== undefined && body.parentPath !== undefined) {
      throw new Error("parentFolderId and parentPath cannot be set at the same time");
    }
    return this.request<Folder>("POST", "/files/v3/folders", { body, options });
  }

  /** `GET /files/v3/folders/search` - search folders. */
  async searchFolders(
    params: FolderSearchParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionResponseFolder> {
    return this.request<CollectionResponseFolder>("GET", "/files/v3/folders/search", {
      query: params,
      options,
    });
  }

  /** `POST /files/v3/folders/update/async` - update folder properties. */
  async updateFolderProperties(
    body: FolderUpdateInput,
    options: RequestOptions = {}
  ): Promise<FolderUpdateTaskLocator> {
    if (body.id.trim().length === 0) {
      throw new Error("Folder id must not be empty");
    }
    return this.request<FolderUpdateTaskLocator>("POST", "/files/v3/folders/update/async", {
      body,
      options,
    });
  }

  /** `GET /files/v3/folders/update/async/tasks/{taskId}/status` - poll a folder update. */
  async checkFolderUpdateStatus(
    taskId: string,
    options: RequestOptions = {}
  ): Promise<FolderActionResponse> {
    return this.request<FolderActionResponse>(
      "GET",
      "/files/v3/folders/update/async/tasks/{taskId}/status",
      { pathParams: { taskId }, options }
    );
  }

  /** `DELETE /files/v3/folders/{folderId}` - delete a folder by id. */
  async archiveFolder(folderId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/files/v3/folders/{folderId}", {
      pathParams: { folderId: numericId("folderId", folderId) },
      options,
    });
  }

  /** `GET /files/v3/folders/{folderId}` - read a folder by id. */
  async getFolderById(
    folderId: string,
    params: PropertiesParams = {},
    options: RequestOptions = {}
  ): Promise<Folder> {
    return this.request<Folder>("GET", "/files/v3/folders/{folderId}", {
      pathParams: { folderId: numericId("folderId", folderId) },
      query: params,
      options,
    });
  }

  /** `DELETE /files/v3/folders/{folderPath}` - delete a folder by path. */
  async archiveFolderByPath(folderPath: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/files/v3/folders/{folderPath}", {
      pathParams: { folderPath },
      options,
    });
  }

  /** `GET /files/v3/folders/{folderPath}` - read a folder by path. */
  async getFolderByPath(
    folderPath: string,
    params: PropertiesParams = {},
    options: RequestOptions = {}
  ): Promise<Folder> {
    return this.request<Folder>("GET", "/files/v3/folders/{folderPath}", {
      pathParams: { folderPath },
      query: params,
      options,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    opts: {
      pathParams?: Record<string, PathValue>;
      query?: object;
      body?: unknown;
      form?: FormData;
      options?: RequestOptions;
    } = {}
  ): Promise<T> {
    const url = this.buildUrl(path, opts.pathParams, opts.query);
    const options = opts.options ?? {};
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
        if (this.apiKey !== undefined) {
          headers.set("private-app-legacy", sanitizeHeaderValue(this.apiKey));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (opts.form !== undefined) {
          init.body = opts.form;
        } else if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(opts.body);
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

/** Convenience factory mirroring `new HubSpotFilesClient(options)`. */
export function createClient(options: ClientOptions = {}): HubSpotFilesClient {
  return new HubSpotFilesClient(options);
}
