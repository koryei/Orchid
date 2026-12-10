/**
 * Zero-dependency TypeScript SDK for the Azure API Management ApiVersionSet
 * API (`2021-12-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-39.json`
 * is implemented and declared in {@link SDK_ENDPOINTS}.
 */
import type {
  ApiVersionSetCollection,
  ApiVersionSetContract,
  ApiVersionSetUpdateParameters,
  ErrorResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiVersionSetClient}. */
export interface ApiVersionSetClientOptions {
  /** Management plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token (Azure AD access token). */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Management API version, defaults to `2021-12-01-preview`. */
  apiVersion?: string;
  /** Default subscription identifier used when a call omits it. */
  subscriptionId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

/** Identifiers addressing one Api Version Set resource. */
export interface VersionSetPath {
  /** Azure subscription identifier. */
  subscriptionId: string;
  /** Resource group holding the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
  /** Api Version Set identifier. */
  versionSetId: string;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-12-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Templated collection path shared by every operation of this SDK. */
export const VERSION_SETS_PATH = `${SERVICE_PATH}/apiVersionSets`;

/** Templated single-resource path shared by every operation of this SDK. */
export const VERSION_SET_PATH = `${VERSION_SETS_PATH}/{versionSetId}`;

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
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

/**
 * Extracts the opaque `ETag` header from a response. The management plane
 * returns it on both read and write operations for optimistic concurrency.
 */
export function readETag(response: Response): string | undefined {
  const etag = response.headers.get("ETag");
  return etag ?? undefined;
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
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Result of an operation that returns no JSON payload. */
export interface EmptyResult {
  readonly status: number;
  readonly etag?: string;
}

/** Result of a read operation: the entity plus its concurrency tag. */
export interface EntityResult<T> {
  readonly status: number;
  readonly etag?: string;
  readonly value: T;
}

/** Typed client for the Azure API Management ApiVersionSet API. */
export class ApiVersionSetClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId?: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  /** Last observed `ETag`, handy for conditional requests. */
  lastETag?: string;

  constructor(options: ApiVersionSetClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<Response> {
    const pathParams = { ...opts.pathParams };
    if (this.subscriptionId !== undefined && pathParams["subscriptionId"] === undefined) {
      pathParams["subscriptionId"] = this.subscriptionId;
    }
    const query = { "api-version": this.apiVersion, ...opts.query };
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt(method: string, url: string, opts: RequestOptions): Promise<Response> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      if (response.ok) {
        this.lastETag = readETag(response) ?? this.lastETag;
        return response;
      }
      const text = await response.text();
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parseBody(text));
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private async readJson<T>(response: Response): Promise<T> {
    const text = await response.text();
    return parseBody(text) as T;
  }

  /** `GET /apiVersionSets` - Lists the Api Version Sets of a service. */
  async listByService(
    path: Omit<VersionSetPath, "versionSetId">,
    options: { filter?: string; top?: number; skip?: number } = {}
  ): Promise<ApiVersionSetCollection> {
    const response = await this.request("GET", VERSION_SETS_PATH, {
      pathParams: { subscriptionId: path.subscriptionId, resourceGroupName: path.resourceGroupName, serviceName: path.serviceName },
      query: { $filter: options.filter, $top: options.top, $skip: options.skip },
    });
    return this.readJson<ApiVersionSetCollection>(response);
  }

  /** `GET /apiVersionSets/{versionSetId}` - Gets one Api Version Set. */
  async get(path: VersionSetPath): Promise<ApiVersionSetContract> {
    const response = await this.request("GET", VERSION_SET_PATH, { pathParams: toPathParams(path) });
    return this.readJson<ApiVersionSetContract>(response);
  }

  /** `HEAD /apiVersionSets/{versionSetId}` - Reads the entity tag only. */
  async getEntityTag(path: VersionSetPath): Promise<string | undefined> {
    const response = await this.request("HEAD", VERSION_SET_PATH, { pathParams: toPathParams(path) });
    return readETag(response);
  }

  /** `PUT /apiVersionSets/{versionSetId}` - Creates or replaces a version set. */
  async createOrUpdate(
    path: VersionSetPath,
    body: ApiVersionSetUpdateParameters,
    ifMatch?: string
  ): Promise<ApiVersionSetContract> {
    const response = await this.request("PUT", VERSION_SET_PATH, {
      pathParams: toPathParams(path),
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
      body,
    });
    return this.readJson<ApiVersionSetContract>(response);
  }

  /** `PATCH /apiVersionSets/{versionSetId}` - Updates a version set. */
  async update(
    path: VersionSetPath,
    body: ApiVersionSetUpdateParameters,
    ifMatch: string
  ): Promise<ApiVersionSetContract> {
    const response = await this.request("PATCH", VERSION_SET_PATH, {
      pathParams: toPathParams(path),
      headers: { "If-Match": requireIfMatch(ifMatch) },
      body,
    });
    return this.readJson<ApiVersionSetContract>(response);
  }

  /** `DELETE /apiVersionSets/{versionSetId}` - Deletes a version set. */
  async remove(path: VersionSetPath, ifMatch: string): Promise<EmptyResult> {
    const response = await this.request("DELETE", VERSION_SET_PATH, {
      pathParams: toPathParams(path),
      headers: { "If-Match": requireIfMatch(ifMatch) },
    });
    const etag = readETag(response);
    return etag === undefined ? { status: response.status } : { status: response.status, etag };
  }

  /** Returns the parsed {@link ErrorResponse} of a failed call, when available. */
  static errorResponse(err: unknown): ErrorResponse | undefined {
    if (err instanceof ApiManagementError && err.body && typeof err.body === "object") {
      return err.body as ErrorResponse;
    }
    return undefined;
  }
}

function toPathParams(path: VersionSetPath): Record<string, string> {
  return {
    subscriptionId: path.subscriptionId,
    resourceGroupName: path.resourceGroupName,
    serviceName: path.serviceName,
    versionSetId: path.versionSetId,
  };
}

function requireIfMatch(ifMatch: string): string {
  if (!ifMatch) {
    throw new Error("If-Match entity tag is required for this operation");
  }
  return ifMatch;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: VERSION_SETS_PATH, operationId: "ApiVersionSet_ListByService" },
  { method: "HEAD", path: VERSION_SET_PATH, operationId: "ApiVersionSet_GetEntityTag" },
  { method: "GET", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Get" },
  { method: "PUT", path: VERSION_SET_PATH, operationId: "ApiVersionSet_CreateOrUpdate" },
  { method: "PATCH", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Update" },
  { method: "DELETE", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Delete" },
];
