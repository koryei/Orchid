/**
 * Zero-dependency TypeScript SDK for the Google Cloud Resource Manager API
 * (`apisguru-apis-googleapis.com-cloudresourcemanager-v2-openapi`).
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
  { method: "GET", path: "/v1/{name}", operationId: "cloudresourcemanager.operations.get" },
  { method: "GET", path: "/v2/folders", operationId: "cloudresourcemanager.folders.list" },
  { method: "POST", path: "/v2/folders", operationId: "cloudresourcemanager.folders.create" },
  { method: "POST", path: "/v2/folders:search", operationId: "cloudresourcemanager.folders.search" },
  { method: "DELETE", path: "/v2/{name}", operationId: "cloudresourcemanager.folders.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "cloudresourcemanager.folders.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "cloudresourcemanager.folders.patch" },
  { method: "POST", path: "/v2/{name}:move", operationId: "cloudresourcemanager.folders.move" },
  { method: "POST", path: "/v2/{name}:undelete", operationId: "cloudresourcemanager.folders.undelete" },
  {
    method: "POST",
    path: "/v2/{resource}:getIamPolicy",
    operationId: "cloudresourcemanager.folders.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v2/{resource}:setIamPolicy",
    operationId: "cloudresourcemanager.folders.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v2/{resource}:testIamPermissions",
    operationId: "cloudresourcemanager.folders.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** A `Folder` in an Organization's resource hierarchy. */
export interface Folder {
  readonly name?: string;
  readonly parent?: string;
  readonly displayName?: string;
  readonly lifecycleState?: string;
  readonly createTime?: string;
}

/** A `google.rpc.Status` error payload. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running `Operation` returned by mutating folder calls. */
export interface Operation {
  readonly name?: string;
  readonly metadata?: JsonObject;
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: JsonObject;
}

/** An IAM policy attached to a folder. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly JsonObject[];
  readonly auditConfigs?: readonly JsonObject[];
}

/** The `ListFolders` response message. */
export interface ListFoldersResponse {
  readonly folders?: readonly Folder[];
  readonly nextPageToken?: string;
}

/** The `SearchFolders` response message. */
export interface SearchFoldersResponse {
  readonly folders?: readonly Folder[];
  readonly nextPageToken?: string;
}

/** The `TestIamPermissions` response message. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** The `MoveFolder` request message. */
export interface MoveFolderRequest {
  readonly destinationParent?: string;
}

/** The `UndeleteFolder` request message. */
export interface UndeleteFolderRequest {
  readonly [field: string]: unknown;
}

/** The `GetIamPolicy` request message. */
export interface GetIamPolicyRequest {
  readonly options?: { readonly requestedPolicyVersion?: number };
}

/** The `SetIamPolicy` request message. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** The `TestIamPermissions` request message. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** The `SearchFolders` request message. */
export interface SearchFoldersRequest {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly query?: string;
}

/** Google's common cross-cutting query parameters. */
export interface GoogleQueryOptions {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static OAuth 2.0 bearer token. */
  accessToken?: string;
  /** Lazily resolved bearer token (single-flight, cached after success). */
  tokenProvider?: () => Promise<string>;
  /** Google API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  query?: GoogleQueryOptions;
}

/** Low-level call descriptor accepted by {@link OrchidClient.call}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string>;
  queryParams?: Record<string, QueryValue>;
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://cloudresourcemanager.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RETRY_AFTER_CAP_MS = 2_000;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode a resource name segment-by-segment, keeping `/` separators. */
function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function toQueryMap(query: GoogleQueryOptions | undefined): Record<string, QueryValue> {
  if (!query) {
    return {};
  }
  return {
    "$.xgafv": query.xgafv,
    access_token: query.accessToken,
    alt: query.alt,
    callback: query.callback,
    fields: query.fields,
    key: query.key,
    oauth_token: query.oauthToken,
    prettyPrint: query.prettyPrint,
    quotaUser: query.quotaUser,
    upload_protocol: query.uploadProtocol,
    uploadType: query.uploadType,
  };
}

/**
 * Typed client for the Google Cloud Resource Manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: await getToken() });
 * const folders = await client.foldersList({ parent: "organizations/123" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private accessToken: string | undefined;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const filled = pathTemplate.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeResourceName(value);
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/{name}` — latest state of a long-running operation. */
  async operationsGet(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("GET", "/v1/{name}", { ...options, pathParams: { name } });
  }

  /** `GET /v2/folders` — list Folders that are direct descendants of a parent. */
  async foldersList(
    params: { parent?: string; pageSize?: number; pageToken?: string; showDeleted?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ListFoldersResponse> {
    return this.call<ListFoldersResponse>("GET", "/v2/folders", {
      ...options,
      queryParams: {
        parent: params.parent,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        showDeleted: params.showDeleted,
      },
    });
  }

  /** `POST /v2/folders` — create a Folder in the resource hierarchy. */
  async foldersCreate(
    params: { parent?: string; body?: Folder } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("POST", "/v2/folders", {
      ...options,
      queryParams: { parent: params.parent },
      body: params.body,
    });
  }

  /** `POST /v2/folders:search` — search folders matching filter criteria. */
  async foldersSearch(
    body: SearchFoldersRequest = {},
    options: RequestOptions = {}
  ): Promise<SearchFoldersResponse> {
    return this.call<SearchFoldersResponse>("POST", "/v2/folders:search", { ...options, body });
  }

  /** `DELETE /v2/{name}` — request deletion of a Folder. */
  async foldersDelete(name: string, options: RequestOptions = {}): Promise<Folder> {
    return this.call<Folder>("DELETE", "/v2/{name}", { ...options, pathParams: { name } });
  }

  /** `GET /v2/{name}` — retrieve a Folder by resource name. */
  async foldersGet(name: string, options: RequestOptions = {}): Promise<Folder> {
    return this.call<Folder>("GET", "/v2/{name}", { ...options, pathParams: { name } });
  }

  /** `PATCH /v2/{name}` — update a Folder's display name. */
  async foldersPatch(
    name: string,
    params: { body?: Folder; updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Folder> {
    return this.call<Folder>("PATCH", "/v2/{name}", {
      ...options,
      pathParams: { name },
      queryParams: { updateMask: params.updateMask },
      body: params.body,
    });
  }

  /** `POST /v2/{name}:move` — move a Folder under a new parent. */
  async foldersMove(
    name: string,
    body: MoveFolderRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("POST", "/v2/{name}:move", { ...options, pathParams: { name }, body });
  }

  /** `POST /v2/{name}:undelete` — cancel a pending Folder deletion. */
  async foldersUndelete(
    name: string,
    body: UndeleteFolderRequest = {},
    options: RequestOptions = {}
  ): Promise<Folder> {
    return this.call<Folder>("POST", "/v2/{name}:undelete", {
      ...options,
      pathParams: { name },
      body,
    });
  }

  /** `POST /v2/{resource}:getIamPolicy` — read a Folder's IAM policy. */
  async foldersGetIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.call<Policy>("POST", "/v2/{resource}:getIamPolicy", {
      ...options,
      pathParams: { resource },
      body,
    });
  }

  /** `POST /v2/{resource}:setIamPolicy` — replace a Folder's IAM policy. */
  async foldersSetIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.call<Policy>("POST", "/v2/{resource}:setIamPolicy", {
      ...options,
      pathParams: { resource },
      body,
    });
  }

  /** `POST /v2/{resource}:testIamPermissions` — check caller permissions on a Folder. */
  async foldersTestIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.call<TestIamPermissionsResponse>("POST", "/v2/{resource}:testIamPermissions", {
      ...options,
      pathParams: { resource },
      body,
    });
  }

  /** Execute any OpenAPI operation of this document by method and path template. */
  async call<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const query: Record<string, QueryValue> = {
      ...toQueryMap(options.query),
      ...(options.queryParams ?? {}),
    };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(pathTemplate, options.pathParams ?? {}, query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (!this.tokenProvider) {
      return undefined;
    }
    if (this.pendingToken === null) {
      this.pendingToken = this.tokenProvider().then(
        (token) => {
          this.accessToken = token;
          this.pendingToken = null;
          return token;
        },
        (error: unknown) => {
          this.pendingToken = null;
          throw error;
        }
      );
    }
    return this.pendingToken;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, RETRY_AFTER_CAP_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
