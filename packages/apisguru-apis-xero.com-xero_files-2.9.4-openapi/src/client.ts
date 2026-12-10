/**
 * Zero-dependency TypeScript SDK for the Xero Files API
 * (`apisguru-apis-xero.com-xero_files-2.9.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/Associations/{ObjectId}", operationId: "getAssociationsByObject" },
  { method: "GET", path: "/Files", operationId: "getFiles" },
  { method: "POST", path: "/Files", operationId: "uploadFile" },
  { method: "DELETE", path: "/Files/{FileId}", operationId: "deleteFile" },
  { method: "GET", path: "/Files/{FileId}", operationId: "getFile" },
  { method: "PUT", path: "/Files/{FileId}", operationId: "updateFile" },
  { method: "GET", path: "/Files/{FileId}/Associations", operationId: "getFileAssociations" },
  { method: "POST", path: "/Files/{FileId}/Associations", operationId: "createFileAssociation" },
  { method: "DELETE", path: "/Files/{FileId}/Associations/{ObjectId}", operationId: "deleteFileAssociation" },
  { method: "GET", path: "/Files/{FileId}/Content", operationId: "getFileContent" },
  { method: "GET", path: "/Folders", operationId: "getFolders" },
  { method: "POST", path: "/Folders", operationId: "createFolder" },
  { method: "DELETE", path: "/Folders/{FolderId}", operationId: "deleteFolder" },
  { method: "GET", path: "/Folders/{FolderId}", operationId: "getFolder" },
  { method: "PUT", path: "/Folders/{FolderId}", operationId: "updateFolder" },
  { method: "GET", path: "/Inbox", operationId: "getInbox" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A user that created or updated a file. */
export interface User {
  readonly Id?: string;
  readonly Name?: string;
  readonly FirstName?: string;
  readonly LastName?: string;
  readonly FullName?: string;
}

/** A file stored in Xero Files. */
export interface FileObject {
  readonly Id?: string;
  readonly Name?: string;
  readonly MimeType?: string;
  readonly Size?: number;
  readonly CreatedDateUtc?: string;
  readonly UpdatedDateUtc?: string;
  readonly User?: User;
  readonly FolderId?: string;
}

/** Paged file listing. */
export interface Files {
  readonly TotalCount?: number;
  readonly Page?: number;
  readonly PerPage?: number;
  readonly Items?: readonly FileObject[];
}

/** A folder (or the inbox) in Xero Files. */
export interface Folder {
  readonly Id?: string;
  readonly Name?: string;
  readonly FileCount?: number;
  readonly IsInbox?: boolean;
  readonly Email?: string;
}

/** Association between a file and an object of the Xero accounting API. */
export interface Association {
  readonly FileId?: string;
  readonly ObjectId?: string;
  readonly ObjectGroup?: string;
  readonly ObjectType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent in the Authorization header. */
  token?: string;
  /** Xero tenant id sent as the required `xero-tenant-id` header. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly tenantId?: string;
}

/** Query parameters accepted by `GET /Files`. */
export interface GetFilesParams {
  /** Optional page size (maximum 100). */
  pagesize?: number;
  /** Number of records to skip for pagination. */
  page?: number;
  /** Sort order, one of `Name`, `Size`, `CreatedDateUTC`. */
  sort?: string;
}

/** Query parameters accepted by `GET /Folders`. */
export interface GetFoldersParams {
  /** Sort order, one of `Name`, `Size`, `CreatedDateUTC`. */
  sort?: string;
}

/** Payload accepted by `POST /Files` (multipart/form-data). */
export interface UploadFileParams {
  /** Exact name of the file being uploaded. */
  name?: string;
  /** File name including extension. */
  filename?: string;
  /** Mime type of the payload, e.g. `image/jpeg`. */
  mimeType?: string;
  /** Raw file bytes (Blob, Uint8Array or string). */
  body?: Blob | Uint8Array | string;
  /** Optional folder id to save the file into. */
  FolderId?: string;
}

/** Mutable properties of a file accepted by `PUT /Files/{FileId}`. */
export interface FileUpdate {
  readonly Name?: string;
  readonly FolderId?: string;
}

/** Mutable properties of a folder accepted by `POST /Folders` and `PUT /Folders/{FolderId}`. */
export interface FolderInput {
  readonly Name?: string;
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

const DEFAULT_BASE_URL = "https://api.xero.com/files.xro/1.0/";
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

function toBlob(body: Blob | Uint8Array | string): Blob {
  if (body instanceof Blob) {
    return body;
  }
  if (typeof body === "string") {
    return new Blob([body]);
  }
  return new Blob([Uint8Array.from(body)]);
}

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function toJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (text.length === 0) {
    throw new ApiError("Empty response body", response.status, undefined);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", response.status, text);
  }
}

function fillPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

interface CallOptions extends RequestOptions {
  readonly pathParams?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly form?: FormData;
  readonly accept?: string;
}

/**
 * Typed client for the Xero Files API.
 *
 * @example
 * const client = new OrchidClient({ token, tenantId });
 * const folders = await client.getFolders();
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
  buildUrl(
    template: string,
    pathParams?: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${fillPath(template, pathParams)}`);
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

  /** `GET /Associations/{ObjectId}` — associations for a single object id. */
  async getAssociationsByObject(objectId: string, options: RequestOptions = {}): Promise<Association[]> {
    return toJson<Association[]>(
      await this.send("GET", "/Associations/{ObjectId}", { ...options, pathParams: { ObjectId: objectId } })
    );
  }

  /** `GET /Files` — paged list of files. */
  async getFiles(params: GetFilesParams = {}, options: RequestOptions = {}): Promise<Files> {
    return toJson<Files>(
      await this.send("GET", "/Files", {
        ...options,
        query: { pagesize: params.pagesize, page: params.page, sort: params.sort },
      })
    );
  }

  /** `POST /Files` — uploads a file as multipart/form-data. */
  async uploadFile(params: UploadFileParams = {}, options: RequestOptions = {}): Promise<FileObject> {
    const form = new FormData();
    if (params.name !== undefined) form.set("name", params.name);
    if (params.filename !== undefined) form.set("filename", params.filename);
    if (params.mimeType !== undefined) form.set("mimeType", params.mimeType);
    if (params.body !== undefined) form.set("body", toBlob(params.body));
    return toJson<FileObject>(
      await this.send("POST", "/Files", { ...options, form, query: { FolderId: params.FolderId } })
    );
  }

  /** `DELETE /Files/{FileId}` — deletes a file. */
  async deleteFile(fileId: string, options: RequestOptions = {}): Promise<void> {
    const response = await this.send("DELETE", "/Files/{FileId}", {
      ...options,
      pathParams: { FileId: fileId },
    });
    await response.arrayBuffer();
  }

  /** `GET /Files/{FileId}` — retrieves a file by id. */
  async getFile(fileId: string, options: RequestOptions = {}): Promise<FileObject> {
    return toJson<FileObject>(
      await this.send("GET", "/Files/{FileId}", { ...options, pathParams: { FileId: fileId } })
    );
  }

  /** `PUT /Files/{FileId}` — updates file properties. */
  async updateFile(fileId: string, body: FileUpdate, options: RequestOptions = {}): Promise<FileObject> {
    return toJson<FileObject>(
      await this.send("PUT", "/Files/{FileId}", { ...options, pathParams: { FileId: fileId }, body })
    );
  }

  /** `GET /Files/{FileId}/Associations` — associations of one file. */
  async getFileAssociations(fileId: string, options: RequestOptions = {}): Promise<Association[]> {
    return toJson<Association[]>(
      await this.send("GET", "/Files/{FileId}/Associations", {
        ...options,
        pathParams: { FileId: fileId },
      })
    );
  }

  /** `POST /Files/{FileId}/Associations` — creates a file association. */
  async createFileAssociation(
    fileId: string,
    body: Association,
    options: RequestOptions = {}
  ): Promise<Association> {
    return toJson<Association>(
      await this.send("POST", "/Files/{FileId}/Associations", {
        ...options,
        pathParams: { FileId: fileId },
        body,
      })
    );
  }

  /** `DELETE /Files/{FileId}/Associations/{ObjectId}` — deletes a file association. */
  async deleteFileAssociation(
    fileId: string,
    objectId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const response = await this.send("DELETE", "/Files/{FileId}/Associations/{ObjectId}", {
      ...options,
      pathParams: { FileId: fileId, ObjectId: objectId },
    });
    await response.arrayBuffer();
  }

  /** `GET /Files/{FileId}/Content` — raw bytes of a file. */
  async getFileContent(fileId: string, options: RequestOptions = {}): Promise<Uint8Array> {
    const response = await this.send("GET", "/Files/{FileId}/Content", {
      ...options,
      pathParams: { FileId: fileId },
      accept: "application/octet-stream",
    });
    return new Uint8Array(await response.arrayBuffer());
  }

  /** `GET /Folders` — lists folders. */
  async getFolders(params: GetFoldersParams = {}, options: RequestOptions = {}): Promise<Folder[]> {
    return toJson<Folder[]>(
      await this.send("GET", "/Folders", { ...options, query: { sort: params.sort } })
    );
  }

  /** `POST /Folders` — creates a folder. */
  async createFolder(body: FolderInput, options: RequestOptions = {}): Promise<Folder> {
    return toJson<Folder>(await this.send("POST", "/Folders", { ...options, body }));
  }

  /** `DELETE /Folders/{FolderId}` — deletes a folder. */
  async deleteFolder(folderId: string, options: RequestOptions = {}): Promise<void> {
    const response = await this.send("DELETE", "/Folders/{FolderId}", {
      ...options,
      pathParams: { FolderId: folderId },
    });
    await response.arrayBuffer();
  }

  /** `GET /Folders/{FolderId}` — retrieves one folder. */
  async getFolder(folderId: string, options: RequestOptions = {}): Promise<Folder> {
    return toJson<Folder>(
      await this.send("GET", "/Folders/{FolderId}", { ...options, pathParams: { FolderId: folderId } })
    );
  }

  /** `PUT /Folders/{FolderId}` — renames a folder. */
  async updateFolder(
    folderId: string,
    body: FolderInput,
    options: RequestOptions = {}
  ): Promise<Folder> {
    return toJson<Folder>(
      await this.send("PUT", "/Folders/{FolderId}", {
        ...options,
        pathParams: { FolderId: folderId },
        body,
      })
    );
  }

  /** `GET /Inbox` — the user inbox folder. */
  async getInbox(options: RequestOptions = {}): Promise<Folder> {
    return toJson<Folder>(await this.send("GET", "/Inbox", options));
  }

  private async send(method: string, template: string, options: CallOptions = {}): Promise<Response> {
    const url = this.buildUrl(template, options.pathParams, options.query);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        const tenant = options.tenantId ?? this.tenantId;
        if (tenant !== undefined) {
          headers.set("xero-tenant-id", sanitizeHeaderValue(tenant));
        }
        headers.set("Accept", options.accept ?? "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.form !== undefined) {
          init.body = options.form;
        } else if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parseMaybeJson(text)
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
        options.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
