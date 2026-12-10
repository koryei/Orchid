/**
 * Zero-dependency TypeScript SDK for the Google Cloud Resource Manager API v2beta1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-cloudresourcemanager-v2beta1-openapi.json`.
 */
import type {
  Folder,
  GetIamPolicyRequest,
  ListFoldersResponse,
  MoveFolderRequest,
  Operation,
  Policy,
  SearchFoldersRequest,
  SearchFoldersResponse,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  UndeleteFolderRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Scalar values accepted in a query string. */
export type QueryValue = string | number | boolean | undefined;

/** Configuration for {@link CloudResourceManagerClient}. */
export interface CloudResourceManagerClientOptions {
  /** API root, defaults to `https://cloudresourcemanager.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. Prefer {@link CloudResourceManagerClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async access-token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values substituted into `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; `undefined` values are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON body, serialized with `JSON.stringify` when present. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Fields accepted by `folders.list`. */
export interface ListFoldersParams {
  /** Optional. The maximum number of Folders to return in the response. */
  pageSize?: number;
  /** Optional. A pagination token returned from a previous `ListFolders` call. */
  pageToken?: string;
  /** Required. The resource name of the Organization or Folder whose Folders are being listed. */
  parent?: string;
  /** Optional. Controls whether Folders in the DELETE_REQUESTED state are returned. */
  showDeleted?: boolean;
}

/** Fields accepted by `folders.patch`. */
export interface PatchFolderParams {
  /** Required. Fields to be updated. Only the `display_name` can be updated. */
  updateMask?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class CloudResourceManagerError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudResourceManagerError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://cloudresourcemanager.googleapis.com";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function rejectUnsafeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a resource name such as `folders/1234` for use inside a path.
 *
 * Google resource names are slash-delimited, so each segment is encoded
 * separately. Traversal sequences, backslashes, control characters and empty
 * segments are rejected so a caller cannot escape the configured path.
 */
function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n\u0000]/.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  return segments
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams ? pathParams[name] : undefined;
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourceName(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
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

function isRetryable(err: unknown): boolean {
  if (err instanceof CloudResourceManagerError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Resource Manager API v2beta1. */
export class CloudResourceManagerClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: CloudResourceManagerClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof CloudResourceManagerError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectUnsafeHeader(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectUnsafeHeader(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectUnsafeHeader(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new CloudResourceManagerError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- operations ---------------------------------------------------------

  /** `GET /v1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { pathParams: { name } });
  }

  // ---- folders ------------------------------------------------------------

  /** `GET /v2/folders` - Lists the Folders that are direct descendants of the parent. */
  listFolders(params: ListFoldersParams = {}): Promise<ListFoldersResponse> {
    return this.request<ListFoldersResponse>("GET", "/v2/folders", {
      query: {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        parent: params.parent,
        showDeleted: params.showDeleted,
      },
    });
  }

  /** `POST /v2/folders` - Creates a Folder in the resource hierarchy. */
  createFolder(body: Folder, parent?: string): Promise<Operation> {
    return this.request<Operation>("POST", "/v2/folders", { query: { parent }, body });
  }

  /** `POST /v2/folders:search` - Searches for folders matching filter criteria. */
  searchFolders(body: SearchFoldersRequest = {}): Promise<SearchFoldersResponse> {
    return this.request<SearchFoldersResponse>("POST", "/v2/folders:search", { body });
  }

  /** `GET /v2/{name}` - Retrieves a Folder identified by the supplied resource name. */
  getFolder(name: string): Promise<Folder> {
    return this.request<Folder>("GET", "/v2/{name}", { pathParams: { name } });
  }

  /** `DELETE /v2/{name}` - Requests deletion of a Folder. */
  deleteFolder(name: string): Promise<Folder> {
    return this.request<Folder>("DELETE", "/v2/{name}", { pathParams: { name } });
  }

  /** `PATCH /v2/{name}` - Updates a Folder, changing its display_name. */
  patchFolder(name: string, body: Folder, params: PatchFolderParams = {}): Promise<Folder> {
    return this.request<Folder>("PATCH", "/v2/{name}", {
      pathParams: { name },
      query: { updateMask: params.updateMask },
      body,
    });
  }

  /** `POST /v2/{name}:move` - Moves a Folder under a new resource parent. */
  moveFolder(name: string, body: MoveFolderRequest): Promise<Operation> {
    return this.request<Operation>("POST", "/v2/{name}:move", { pathParams: { name }, body });
  }

  /** `POST /v2/{name}:undelete` - Cancels the deletion request for a Folder. */
  undeleteFolder(name: string, body: UndeleteFolderRequest = {}): Promise<Folder> {
    return this.request<Folder>("POST", "/v2/{name}:undelete", { pathParams: { name }, body });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `POST /v2/{resource}:getIamPolicy` - Gets the access control policy for a Folder. */
  getIamPolicy(resource: string, body: GetIamPolicyRequest = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v2/{resource}:getIamPolicy", { pathParams: { resource }, body });
  }

  /** `POST /v2/{resource}:setIamPolicy` - Sets the access control policy on a Folder. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest): Promise<Policy> {
    return this.request<Policy>("POST", "/v2/{resource}:setIamPolicy", { pathParams: { resource }, body });
  }

  /** `POST /v2/{resource}:testIamPermissions` - Returns permissions the caller has on a Folder. */
  testIamPermissions(resource: string, body: TestIamPermissionsRequest): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v2/{resource}:testIamPermissions", {
      pathParams: { resource },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/{name}", operationId: "cloudresourcemanager.operations.get" },
  { method: "GET", path: "/v2/folders", operationId: "cloudresourcemanager.folders.list" },
  { method: "POST", path: "/v2/folders", operationId: "cloudresourcemanager.folders.create" },
  { method: "POST", path: "/v2/folders:search", operationId: "cloudresourcemanager.folders.search" },
  { method: "DELETE", path: "/v2/{name}", operationId: "cloudresourcemanager.folders.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "cloudresourcemanager.folders.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "cloudresourcemanager.folders.patch" },
  { method: "POST", path: "/v2/{name}:move", operationId: "cloudresourcemanager.folders.move" },
  { method: "POST", path: "/v2/{name}:undelete", operationId: "cloudresourcemanager.folders.undelete" },
  { method: "POST", path: "/v2/{resource}:getIamPolicy", operationId: "cloudresourcemanager.folders.getIamPolicy" },
  { method: "POST", path: "/v2/{resource}:setIamPolicy", operationId: "cloudresourcemanager.folders.setIamPolicy" },
  {
    method: "POST",
    path: "/v2/{resource}:testIamPermissions",
    operationId: "cloudresourcemanager.folders.testIamPermissions",
  },
];
