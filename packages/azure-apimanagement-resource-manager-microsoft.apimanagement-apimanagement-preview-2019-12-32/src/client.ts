/**
 * Zero-dependency TypeScript SDK for the Azure API Management NamedValue API
 * (`2019-12-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-32.json`.
 */
import type {
  NamedValueCollection,
  NamedValueContract,
  NamedValueCreateContract,
  NamedValueUpdateParameters,
  PropertyValueContract,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientOptions {
  /** Management plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static OAuth2 bearer token. Prefer {@link ApiManagementClientOptions.getToken} for refreshable credentials. */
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
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-12-01-preview";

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

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Path parameters shared by every NamedValue operation. */
export interface NamedValueScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Query options accepted by the NamedValue list operation. */
export interface ListNamedValuesOptions {
  /** OData filter, e.g. `displayName eq 'demo'`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Result of a successful `NamedValue` call: parsed payload plus response headers. */
export interface NamedValueResult<T> {
  readonly data: T;
  /** Entity state version returned in the `ETag` header, when present. */
  readonly etag?: string;
}

/** Typed client for the Azure API Management NamedValue API. */
export class ApiManagementClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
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
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    headers.set("Accept", "application/json");
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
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
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Shared templated path of the NamedValue collection. */
  private collectionPath(): string {
    return (
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
      "/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues"
    );
  }

  /** Interpolated path parameters for a single NamedValue scope. */
  private collectionParams(scope: NamedValueScope): Record<string, string> {
    return {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    };
  }

  // ---- NamedValue ---------------------------------------------------------

  /** `GET /namedValues` - `NamedValue_ListByService`: lists NamedValues in a service instance. */
  listByService(scope: NamedValueScope, options: ListNamedValuesOptions = {}): Promise<NamedValueCollection> {
    return this.request<NamedValueCollection>("GET", this.collectionPath(), {
      pathParams: this.collectionParams(scope),
      query: {
        "$filter": options.filter,
        "$top": options.top,
        "$skip": options.skip,
        "api-version": API_VERSION,
      },
    });
  }

  /** `HEAD /namedValues/{namedValueId}` - `NamedValue_GetEntityTag`: reads the entity state version. */
  async getEntityTag(scope: NamedValueScope, namedValueId: string): Promise<NamedValueResult<undefined>> {
    const response = await this.entityRequest("HEAD", scope, namedValueId, undefined, undefined);
    return { data: undefined, etag: response.etag };
  }

  /** `GET /namedValues/{namedValueId}` - `NamedValue_Get`: fetches one NamedValue. */
  async get(scope: NamedValueScope, namedValueId: string): Promise<NamedValueResult<NamedValueContract>> {
    const response = await this.entityRequest("GET", scope, namedValueId, undefined, undefined);
    return { data: (response.data ?? {}) as NamedValueContract, etag: response.etag };
  }

  /** `PUT /namedValues/{namedValueId}` - `NamedValue_CreateOrUpdate`: creates or replaces a NamedValue. */
  async createOrUpdate(
    scope: NamedValueScope,
    namedValueId: string,
    body: NamedValueCreateContract,
    ifMatch?: string
  ): Promise<NamedValueResult<NamedValueContract>> {
    const response = await this.entityRequest("PUT", scope, namedValueId, body, ifMatch);
    return { data: (response.data ?? {}) as NamedValueContract, etag: response.etag };
  }

  /** `PATCH /namedValues/{namedValueId}` - `NamedValue_Update`: updates a NamedValue. */
  async update(
    scope: NamedValueScope,
    namedValueId: string,
    body: NamedValueUpdateParameters,
    ifMatch: string
  ): Promise<NamedValueResult<NamedValueContract | undefined>> {
    const response = await this.entityRequest("PATCH", scope, namedValueId, body, ifMatch);
    return { data: response.data as NamedValueContract | undefined, etag: response.etag };
  }

  /** `DELETE /namedValues/{namedValueId}` - `NamedValue_Delete`: deletes a NamedValue. */
  async delete(scope: NamedValueScope, namedValueId: string, ifMatch: string): Promise<void> {
    await this.entityRequest("DELETE", scope, namedValueId, undefined, ifMatch);
  }

  /** `POST /namedValues/{namedValueId}/listValue` - `NamedValue_ListValue`: reveals the secret value. */
  listValue(scope: NamedValueScope, namedValueId: string): Promise<PropertyValueContract> {
    return this.request<PropertyValueContract>("POST", `${this.collectionPath()}/{namedValueId}/listValue`, {
      pathParams: { ...this.collectionParams(scope), namedValueId },
      query: { "api-version": API_VERSION },
    });
  }

  /** Shared transport for the `{namedValueId}` operations, preserving the `ETag` header. */
  private async entityRequest(
    method: string,
    scope: NamedValueScope,
    namedValueId: string,
    body: unknown,
    ifMatch: string | undefined
  ): Promise<{ data: unknown; etag?: string }> {
    const url = buildUrl(
      this.baseUrl,
      `${this.collectionPath()}/{namedValueId}`,
      { ...this.collectionParams(scope), namedValueId },
      { "api-version": API_VERSION }
    );
    const headers: Record<string, string> = {};
    if (ifMatch !== undefined) {
      headers["If-Match"] = rejectHeaderInjection(ifMatch);
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers["Authorization"] = rejectHeaderInjection(`Bearer ${bearer}`);
    }
    headers["Accept"] = "application/json";
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (!response.ok) {
        throw new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      }
      return { data: parsed, etag: response.headers.get("ETag") ?? undefined };
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues",
    operationId: "NamedValue_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/listValue",
    operationId: "NamedValue_ListValue",
  },
];
