/**
 * Zero-dependency TypeScript SDK for the Apideck File Storage API
 * (`apisguru-apis-apideck.com-file-storage-10.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function endpoint(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** 100% of the operations defined in the File Storage OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("GET", "/file-storage/drive-groups", "driveGroupsAll"),
  endpoint("POST", "/file-storage/drive-groups", "driveGroupsAdd"),
  endpoint("DELETE", "/file-storage/drive-groups/{id}", "driveGroupsDelete"),
  endpoint("GET", "/file-storage/drive-groups/{id}", "driveGroupsOne"),
  endpoint("PATCH", "/file-storage/drive-groups/{id}", "driveGroupsUpdate"),
  endpoint("GET", "/file-storage/drives", "drivesAll"),
  endpoint("POST", "/file-storage/drives", "drivesAdd"),
  endpoint("DELETE", "/file-storage/drives/{id}", "drivesDelete"),
  endpoint("GET", "/file-storage/drives/{id}", "drivesOne"),
  endpoint("PATCH", "/file-storage/drives/{id}", "drivesUpdate"),
  endpoint("GET", "/file-storage/files", "filesAll"),
  endpoint("POST", "/file-storage/files", "filesUpload"),
  endpoint("POST", "/file-storage/files/search", "filesSearch"),
  endpoint("DELETE", "/file-storage/files/{id}", "filesDelete"),
  endpoint("GET", "/file-storage/files/{id}", "filesOne"),
  endpoint("PATCH", "/file-storage/files/{id}", "filesUpdate"),
  endpoint("GET", "/file-storage/files/{id}/download", "filesDownload"),
  endpoint("GET", "/file-storage/files/{id}/export", "filesExport"),
  endpoint("POST", "/file-storage/folders", "foldersAdd"),
  endpoint("POST", "/file-storage/folders/{id}/copy", "foldersCopy"),
  endpoint("DELETE", "/file-storage/folders/{id}", "foldersDelete"),
  endpoint("GET", "/file-storage/folders/{id}", "foldersOne"),
  endpoint("PATCH", "/file-storage/folders/{id}", "foldersUpdate"),
  endpoint("GET", "/file-storage/shared-links", "sharedLinksAll"),
  endpoint("POST", "/file-storage/shared-links", "sharedLinksAdd"),
  endpoint("DELETE", "/file-storage/shared-links/{id}", "sharedLinksDelete"),
  endpoint("GET", "/file-storage/shared-links/{id}", "sharedLinksOne"),
  endpoint("PATCH", "/file-storage/shared-links/{id}", "sharedLinksUpdate"),
  endpoint("POST", "/file-storage/upload-sessions", "uploadSessionsAdd"),
  endpoint("DELETE", "/file-storage/upload-sessions/{id}", "uploadSessionsDelete"),
  endpoint("GET", "/file-storage/upload-sessions/{id}", "uploadSessionsOne"),
  endpoint("PUT", "/file-storage/upload-sessions/{id}", "uploadSessionsUpload"),
  endpoint("POST", "/file-storage/upload-sessions/{id}/finish", "uploadSessionsFinish"),
];

/** Collection path of every resource exposed by the File Storage API. */
export const RESOURCE_PATHS = {
  driveGroups: "/file-storage/drive-groups",
  drives: "/file-storage/drives",
  files: "/file-storage/files",
  folders: "/file-storage/folders",
  sharedLinks: "/file-storage/shared-links",
  uploadSessions: "/file-storage/upload-sessions",
} as const;

/** Name of a resource supported by the File Storage API. */
export type ResourceKey = keyof typeof RESOURCE_PATHS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query object: plain values plus `deepObject` style nested filters. */
export type QueryParams = Readonly<Record<string, QueryValue | Readonly<Record<string, QueryValue>>>>;

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** JSON object shape shared by the loosely typed OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Standard Apideck response envelope. */
export interface ApideckResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly data?: T;
  readonly meta?: JsonObject;
  readonly links?: JsonObject;
}

/** Binary payload returned by download and export operations. */
export interface BinaryResponse {
  readonly contentType: string | null;
  readonly body: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Upload root used by the upload endpoints, defaults to `https://upload.apideck.com`. */
  uploadBaseUrl?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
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

/** Parameters shared by every operation (headers can override the client). */
export interface HeaderParams {
  readonly consumerId?: string;
  readonly serviceId?: string;
}

/** Common query switches available on most operations. */
export interface CommonParams extends HeaderParams {
  readonly raw?: boolean;
  readonly fields?: string;
}

/** Parameters for list operations (`cursor`, `limit`, `filter`, `sort`, ...). */
export interface ListParams extends CommonParams {
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly filter?: Readonly<Record<string, QueryValue>>;
  readonly sort?: Readonly<Record<string, QueryValue>>;
  readonly passThrough?: Readonly<Record<string, QueryValue>>;
}

/** Parameters for single-record reads. */
export type ReadParams = CommonParams;

/** Parameters for record writes. */
export interface WriteParams extends HeaderParams {
  readonly raw?: boolean;
}

/** Parameters for delete operations. */
export type DeleteParams = WriteParams;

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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
const DEFAULT_UPLOAD_BASE_URL = "https://upload.apideck.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly rawBody?: string;
  readonly contentType?: string;
  readonly baseUrl?: string;
  readonly signal?: AbortSignal;
}

interface RawResponse {
  readonly text: string;
  readonly contentType: string | null;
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
      for (const [subKey, subValue] of Object.entries(value)) {
        if (subValue === undefined || subValue === null || subValue === "") {
          continue;
        }
        url.searchParams.set(`${key}[${subKey}]`, String(subValue));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function listQuery(params: ListParams): QueryParams {
  return {
    raw: params.raw,
    cursor: params.cursor,
    limit: params.limit,
    fields: params.fields,
    filter: params.filter,
    sort: params.sort,
    pass_through: params.passThrough,
  };
}

function readQuery(params: ReadParams): QueryParams {
  return { raw: params.raw, fields: params.fields };
}

function headerOverrides(params: HeaderParams): Record<string, string> {
  const headers: Record<string, string> = {};
  if (params.consumerId !== undefined) {
    headers["x-apideck-consumer-id"] = params.consumerId;
  }
  if (params.serviceId !== undefined) {
    headers["x-apideck-service-id"] = params.serviceId;
  }
  return headers;
}

/** Base class shared by every resource group of the SDK. */
export class ResourceClient {
  readonly path: string;
  protected readonly client: OrchidClient;

  constructor(client: OrchidClient, path: string) {
    this.client = client;
    this.path = path;
  }

  /** Item path with the record id interpolated and encoded. */
  itemPath(id: string): string {
    return `${this.path}/${encodeURIComponent(id)}`;
  }
}

/** Resource group offering list, read, update and delete operations. */
export class CrudClient extends ResourceClient {
  /** `GET <collection>` — list records. */
  all(params: ListParams = {}): Promise<ApideckResponse<readonly JsonObject[]>> {
    return this.client.request<ApideckResponse<readonly JsonObject[]>>("GET", this.path, {
      query: listQuery(params),
      headers: headerOverrides(params),
    });
  }

  /** `GET <collection>/{id}` — read one record. */
  one(id: string, params: ReadParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("GET", this.itemPath(id), {
      query: readQuery(params),
      headers: headerOverrides(params),
    });
  }

  /** `PATCH <collection>/{id}` — update one record. */
  update(
    id: string,
    body: JsonObject,
    params: WriteParams = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("PATCH", this.itemPath(id), {
      query: { raw: params.raw },
      headers: headerOverrides(params),
      body,
    });
  }

  /** `DELETE <collection>/{id}` — delete one record. */
  remove(id: string, params: DeleteParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("DELETE", this.itemPath(id), {
      query: { raw: params.raw },
      headers: headerOverrides(params),
    });
  }
}

/** Drive Groups resource group. */
export class DriveGroupsClient extends CrudClient {
  /** `POST /file-storage/drive-groups` — create a drive group. */
  add(body: JsonObject, params: WriteParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("POST", this.path, {
      query: { raw: params.raw },
      headers: headerOverrides(params),
      body,
    });
  }
}

/** Drives resource group. */
export class DrivesClient extends CrudClient {
  /** `POST /file-storage/drives` — create a drive. */
  add(body: JsonObject, params: WriteParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("POST", this.path, {
      query: { raw: params.raw },
      headers: headerOverrides(params),
      body,
    });
  }
}

/** Shared Links resource group. */
export class SharedLinksClient extends CrudClient {
  /** `POST /file-storage/shared-links` — create a shared link. */
  add(body: JsonObject, params: WriteParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("POST", this.path, {
      query: { raw: params.raw },
      headers: headerOverrides(params),
      body,
    });
  }
}

/** Files resource group. */
export class FilesClient extends CrudClient {
  /** `POST /file-storage/files` — upload a file (multipart body, max 100MB). */
  upload(
    file: string,
    metadata: JsonObject,
    params: WriteParams = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("POST", this.path, {
      baseUrl: this.client.uploadBaseUrl,
      query: { raw: params.raw },
      headers: {
        ...headerOverrides(params),
        "x-apideck-metadata": JSON.stringify(metadata),
      },
      rawBody: file,
      contentType: "application/octet-stream",
    });
  }

  /** `POST /file-storage/files/search` — search files. */
  search(body: JsonObject, params: ListParams = {}): Promise<ApideckResponse<readonly JsonObject[]>> {
    return this.client.request<ApideckResponse<readonly JsonObject[]>>(
      "POST",
      `${this.path}/search`,
      {
        query: {
          cursor: params.cursor,
          limit: params.limit,
          fields: params.fields,
          pass_through: params.passThrough,
        },
        headers: headerOverrides(params),
        body,
      }
    );
  }

  /** `GET /file-storage/files/{id}/download` — download a file. */
  download(id: string, params: ReadParams = {}): Promise<BinaryResponse> {
    return this.client.requestBinary("GET", `${this.itemPath(id)}/download`, {
      query: { fields: params.fields },
      headers: headerOverrides(params),
    });
  }

  /** `GET /file-storage/files/{id}/export` — export a file to another format. */
  export(id: string, format: string, params: ReadParams = {}): Promise<BinaryResponse> {
    return this.client.requestBinary("GET", `${this.itemPath(id)}/export`, {
      query: { fields: params.fields, format },
      headers: headerOverrides(params),
    });
  }
}

/** Folders resource group. */
export class FoldersClient extends ResourceClient {
  /** `POST /file-storage/folders` — create a folder. */
  add(body: JsonObject, params: ReadParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("POST", this.path, {
      query: { raw: params.raw, fields: params.fields },
      headers: headerOverrides(params),
      body,
    });
  }

  /** `GET /file-storage/folders/{id}` — read one folder. */
  one(id: string, params: ReadParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("GET", this.itemPath(id), {
      query: readQuery(params),
      headers: headerOverrides(params),
    });
  }

  /** `PATCH /file-storage/folders/{id}` — rename or move a folder. */
  update(
    id: string,
    body: JsonObject,
    params: WriteParams = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("PATCH", this.itemPath(id), {
      query: { raw: params.raw },
      headers: headerOverrides(params),
      body,
    });
  }

  /** `DELETE /file-storage/folders/{id}` — delete a folder. */
  remove(id: string, params: DeleteParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("DELETE", this.itemPath(id), {
      query: { raw: params.raw },
      headers: headerOverrides(params),
    });
  }

  /** `POST /file-storage/folders/{id}/copy` — copy a folder. */
  copy(
    id: string,
    body: JsonObject,
    params: ReadParams = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("POST", `${this.itemPath(id)}/copy`, {
      query: { raw: params.raw, fields: params.fields },
      headers: headerOverrides(params),
      body,
    });
  }
}

/** Upload Sessions resource group. */
export class UploadSessionsClient extends ResourceClient {
  /** `POST /file-storage/upload-sessions` — start an upload session. */
  add(body: JsonObject, params: WriteParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("POST", this.path, {
      baseUrl: this.client.uploadBaseUrl,
      query: { raw: params.raw },
      headers: headerOverrides(params),
      body,
    });
  }

  /** `GET /file-storage/upload-sessions/{id}` — read an upload session. */
  one(id: string, params: ReadParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("GET", this.itemPath(id), {
      baseUrl: this.client.uploadBaseUrl,
      query: readQuery(params),
      headers: headerOverrides(params),
    });
  }

  /** `DELETE /file-storage/upload-sessions/{id}` — abort an upload session. */
  remove(id: string, params: DeleteParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("DELETE", this.itemPath(id), {
      baseUrl: this.client.uploadBaseUrl,
      query: { raw: params.raw },
      headers: headerOverrides(params),
    });
  }

  /** `PUT /file-storage/upload-sessions/{id}` — upload one part of the file. */
  uploadPart(
    id: string,
    partNumber: number,
    part: string,
    params: HeaderParams & { readonly digest?: string; readonly raw?: boolean } = {}
  ): Promise<ApideckResponse<JsonObject>> {
    const headers: Record<string, string> = headerOverrides(params);
    if (params.digest !== undefined) {
      headers.digest = params.digest;
    }
    return this.client.request<ApideckResponse<JsonObject>>("PUT", this.itemPath(id), {
      baseUrl: this.client.uploadBaseUrl,
      query: { part_number: partNumber, raw: params.raw },
      headers,
      rawBody: part,
      contentType: "application/octet-stream",
    });
  }

  /** `POST /file-storage/upload-sessions/{id}/finish` — finish an upload session. */
  finish(
    id: string,
    body: JsonObject = {},
    params: HeaderParams & { readonly digest?: string; readonly raw?: boolean } = {}
  ): Promise<ApideckResponse<JsonObject>> {
    const headers: Record<string, string> = headerOverrides(params);
    if (params.digest !== undefined) {
      headers.digest = params.digest;
    }
    return this.client.request<ApideckResponse<JsonObject>>(
      "POST",
      `${this.itemPath(id)}/finish`,
      {
        baseUrl: this.client.uploadBaseUrl,
        query: { raw: params.raw },
        headers,
        body,
      }
    );
  }
}

/** Typed client for the Apideck File Storage API. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly uploadBaseUrl: string;
  readonly driveGroups: DriveGroupsClient;
  readonly drives: DrivesClient;
  readonly files: FilesClient;
  readonly folders: FoldersClient;
  readonly sharedLinks: SharedLinksClient;
  readonly uploadSessions: UploadSessionsClient;
  private readonly appId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.uploadBaseUrl = options.uploadBaseUrl ?? DEFAULT_UPLOAD_BASE_URL;
    this.appId = options.appId;
    this.apiKey = options.apiKey;
    this.consumerId = options.consumerId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.driveGroups = new DriveGroupsClient(this, RESOURCE_PATHS.driveGroups);
    this.drives = new DrivesClient(this, RESOURCE_PATHS.drives);
    this.files = new FilesClient(this, RESOURCE_PATHS.files);
    this.folders = new FoldersClient(this, RESOURCE_PATHS.folders);
    this.sharedLinks = new SharedLinksClient(this, RESOURCE_PATHS.sharedLinks);
    this.uploadSessions = new UploadSessionsClient(this, RESOURCE_PATHS.uploadSessions);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams, baseUrl?: string): URL {
    const root = baseUrl ?? this.baseUrl;
    const base = root.endsWith("/") ? root.slice(0, -1) : root;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Execute one HTTP call and parse its JSON envelope. */
  async request<T>(method: string, path: string, params: CallParams = {}): Promise<T> {
    const response = await this.send(method, path, params);
    if (response.text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(response.text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, response.text);
    }
  }

  /** Execute one HTTP call and keep the raw body (binary endpoints). */
  async requestBinary(method: string, path: string, params: CallParams = {}): Promise<BinaryResponse> {
    const response = await this.send(method, path, params);
    return { contentType: response.contentType, body: response.text };
  }

  private buildHeaders(params: CallParams, accept: string): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.appId !== undefined) {
      headers.set("x-apideck-app-id", sanitizeHeaderValue(this.appId));
    }
    if (this.consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", sanitizeHeaderValue(this.consumerId));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    for (const [key, value] of Object.entries(params.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", accept);
    if (params.body !== undefined) {
      headers.set("Content-Type", "application/json");
    } else if (params.rawBody !== undefined && params.contentType !== undefined) {
      headers.set("Content-Type", params.contentType);
    }
    return headers;
  }

  private async send(method: string, path: string, params: CallParams): Promise<RawResponse> {
    const url = this.buildUrl(path, params.path, params.query, params.baseUrl);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const accept = path.includes("/download") || path.includes("/export") ? "*/*" : "application/json";
        const headers = this.buildHeaders(params, accept);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (params.body !== undefined) {
          init.body = JSON.stringify(params.body);
        } else if (params.rawBody !== undefined) {
          init.body = params.rawBody;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return { text, contentType: response.headers.get("Content-Type") };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text)
        );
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
