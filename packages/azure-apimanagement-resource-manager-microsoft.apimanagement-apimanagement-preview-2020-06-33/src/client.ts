/**
 * Zero-dependency TypeScript SDK for the Azure API Management ApiVersionSet API
 * (`2020-06-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-33.json`.
 */
import type {
  ApiVersionSetCollection,
  ApiVersionSetContract,
  ApiVersionSetCreateOrUpdateParameters,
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
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link ApiVersionSetClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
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
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Query options accepted by {@link ApiVersionSetClient.listByService}. */
export interface ListByServiceOptions {
  /** OData filter expression (`$filter`). */
  filter?: string;
  /** Maximum number of entries to return (`$top`). */
  top?: number;
  /** Number of entries to skip (`$skip`). */
  skip?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: ErrorResponse | string | undefined;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: ErrorResponse | string | undefined) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2020-06-01-preview";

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

function asErrorBody(parsed: unknown): ErrorResponse | string | undefined {
  if (parsed === undefined || parsed === null) {
    return undefined;
  }
  if (typeof parsed === "string") {
    return parsed;
  }
  return parsed as ErrorResponse;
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

/** Typed client for the Azure API Management ApiVersionSet API. */
export class ApiVersionSetClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiVersionSetClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, {
      "api-version": this.apiVersion,
      ...opts.query,
    });
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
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

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    headers.set("Accept", "application/json");
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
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
      const error = new ApiManagementError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        asErrorBody(parsed)
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private static readonly COLLECTION_PATH =
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";

  private static readonly ITEM_PATH =
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}";

  /** `GET .../apiVersionSets` - Lists a collection of API Version Sets in the specified service instance. */
  listByService(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    options: ListByServiceOptions = {}
  ): Promise<ApiVersionSetCollection> {
    return this.request<ApiVersionSetCollection>("GET", ApiVersionSetClient.COLLECTION_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName },
      query: { $filter: options.filter, $top: options.top, $skip: options.skip },
    });
  }

  /** `HEAD .../apiVersionSets/{versionSetId}` - Gets the entity state (Etag) version of the Api Version Set. */
  async getEntityTag(subscriptionId: string, resourceGroupName: string, serviceName: string, versionSetId: string): Promise<void> {
    await this.request<void>("HEAD", ApiVersionSetClient.ITEM_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, versionSetId },
    });
  }

  /** `GET .../apiVersionSets/{versionSetId}` - Gets the details of the Api Version Set. */
  get(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    versionSetId: string
  ): Promise<ApiVersionSetContract> {
    return this.request<ApiVersionSetContract>("GET", ApiVersionSetClient.ITEM_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, versionSetId },
    });
  }

  /** `PUT .../apiVersionSets/{versionSetId}` - Creates or Updates an Api Version Set. */
  createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    versionSetId: string,
    body: ApiVersionSetCreateOrUpdateParameters,
    ifMatch?: string
  ): Promise<ApiVersionSetContract> {
    return this.request<ApiVersionSetContract>("PUT", ApiVersionSetClient.ITEM_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, versionSetId },
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
      body,
    });
  }

  /** `PATCH .../apiVersionSets/{versionSetId}` - Updates the details of the Api VersionSet. */
  update(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    versionSetId: string,
    body: ApiVersionSetUpdateParameters,
    ifMatch: string
  ): Promise<ApiVersionSetContract> {
    return this.request<ApiVersionSetContract>("PATCH", ApiVersionSetClient.ITEM_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, versionSetId },
      headers: { "If-Match": ifMatch },
      body,
    });
  }

  /** `DELETE .../apiVersionSets/{versionSetId}` - Deletes specific Api Version Set. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    versionSetId: string,
    ifMatch: string
  ): Promise<void> {
    await this.request<void>("DELETE", ApiVersionSetClient.ITEM_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, versionSetId },
      headers: { "If-Match": ifMatch },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets",
    operationId: "ApiVersionSet_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_Delete",
  },
];
