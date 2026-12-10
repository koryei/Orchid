/**
 * Zero-dependency TypeScript SDK for the Azure API Management NamedValue
 * resource, API version `2021-12-01-preview`.
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`. Every operation declared in
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-41.json`
 * is implemented and listed in {@link SDK_ENDPOINTS}.
 */
import type {
  ErrorResponse,
  NamedValueCollection,
  NamedValueContract,
  NamedValueCreateContract,
  NamedValueSecretContract,
  NamedValueUpdateParameters,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options for {@link NamedValueClient}. */
export interface NamedValueClientOptions {
  /** Azure subscription identifier used to build resource paths. */
  subscriptionId: string;
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token. */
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

/** Filters accepted when listing named values. */
export interface ListNamedValuesOptions {
  /** OData filter expression (the `$filter` query parameter). */
  filter?: string;
  /** Maximum number of entries to return (the `$top` query parameter). */
  top?: number;
  /** Number of entries to skip (the `$skip` query parameter). */
  skip?: number;
  /** When true, only entries whose Key Vault refresh failed are returned. */
  isKeyVaultRefreshFailed?: boolean;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: ErrorResponse | undefined;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: ErrorResponse | undefined) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }

  /** Azure error code, when the service returned one. */
  get code(): string | undefined {
    return this.body?.error?.code;
  }
}

const API_VERSION = "2021-12-01-preview";
const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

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
 * Resolves a templated ARM path against the configured base URL, rejecting
 * any input that could escape the configured origin (SSRF / path traversal).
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure API Management NamedValue resource. */
export class NamedValueClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: NamedValueClientOptions) {
    if (!options.subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    this.subscriptionId = options.subscriptionId;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Performs one HTTP exchange, retrying transient failures. */
  async send(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<Response> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt(method, url, opts);
      } catch (err) {
        const retryable = err instanceof ApiManagementError ? RETRYABLE_STATUS.has(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable) {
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

  /** Performs one HTTP exchange and parses the JSON response body. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const response = await this.send(method, pathTemplate, opts);
    const text = await response.text();
    return parseBody(text) as T;
  }

  private async attempt(method: string, url: string, opts: RequestOptions): Promise<Response> {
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
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      if (response.ok) {
        return response;
      }
      const text = await response.text();
      const parsed = parseBody(text);
      const body = typeof parsed === "object" && parsed !== null ? (parsed as ErrorResponse) : undefined;
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, body);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Builds the collection path for a service instance. */
  private servicePath(resourceGroupName: string, serviceName: string, suffix = ""): string {
    return (
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}" +
      suffix
    );
  }

  private serviceParams(resourceGroupName: string, serviceName: string, namedValueId?: string): Record<string, string> {
    const params: Record<string, string> = {
      subscriptionId: this.subscriptionId,
      resourceGroupName,
      serviceName,
    };
    if (namedValueId !== undefined) {
      params.namedValueId = namedValueId;
    }
    return params;
  }

  /** `GET .../namedValues` - Lists named values of a service instance. */
  listByService(
    resourceGroupName: string,
    serviceName: string,
    options: ListNamedValuesOptions = {}
  ): Promise<NamedValueCollection> {
    return this.request<NamedValueCollection>("GET", this.servicePath(resourceGroupName, serviceName, "/namedValues"), {
      pathParams: this.serviceParams(resourceGroupName, serviceName),
      query: {
        "$filter": options.filter,
        "$top": options.top,
        "$skip": options.skip,
        isKeyVaultRefreshFailed: options.isKeyVaultRefreshFailed,
        "api-version": API_VERSION,
      },
    });
  }

  /** `HEAD .../namedValues/{namedValueId}` - Returns the entity ETag. */
  async getEntityTag(resourceGroupName: string, serviceName: string, namedValueId: string): Promise<string | null> {
    const response = await this.send("HEAD", this.servicePath(resourceGroupName, serviceName, "/namedValues/{namedValueId}"), {
      pathParams: this.serviceParams(resourceGroupName, serviceName, namedValueId),
      query: { "api-version": API_VERSION },
    });
    return response.headers.get("ETag");
  }

  /** `GET .../namedValues/{namedValueId}` - Gets one named value. */
  get(resourceGroupName: string, serviceName: string, namedValueId: string): Promise<NamedValueContract> {
    return this.request<NamedValueContract>("GET", this.servicePath(resourceGroupName, serviceName, "/namedValues/{namedValueId}"), {
      pathParams: this.serviceParams(resourceGroupName, serviceName, namedValueId),
      query: { "api-version": API_VERSION },
    });
  }

  /** `PUT .../namedValues/{namedValueId}` - Creates or updates a named value. */
  createOrUpdate(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    body: NamedValueCreateContract,
    ifMatch?: string
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>("PUT", this.servicePath(resourceGroupName, serviceName, "/namedValues/{namedValueId}"), {
      pathParams: this.serviceParams(resourceGroupName, serviceName, namedValueId),
      query: { "api-version": API_VERSION },
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
      body,
    });
  }

  /** `PATCH .../namedValues/{namedValueId}` - Updates a named value. */
  update(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    body: NamedValueUpdateParameters,
    ifMatch: string
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>("PATCH", this.servicePath(resourceGroupName, serviceName, "/namedValues/{namedValueId}"), {
      pathParams: this.serviceParams(resourceGroupName, serviceName, namedValueId),
      query: { "api-version": API_VERSION },
      headers: { "If-Match": ifMatch },
      body,
    });
  }

  /** `DELETE .../namedValues/{namedValueId}` - Deletes a named value. */
  async delete(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    ifMatch: string
  ): Promise<void> {
    await this.request<void>("DELETE", this.servicePath(resourceGroupName, serviceName, "/namedValues/{namedValueId}"), {
      pathParams: this.serviceParams(resourceGroupName, serviceName, namedValueId),
      query: { "api-version": API_VERSION },
      headers: { "If-Match": ifMatch },
    });
  }

  /** `POST .../namedValues/{namedValueId}/listValue` - Reads the secret value. */
  listValue(resourceGroupName: string, serviceName: string, namedValueId: string): Promise<NamedValueSecretContract> {
    return this.request<NamedValueSecretContract>(
      "POST",
      this.servicePath(resourceGroupName, serviceName, "/namedValues/{namedValueId}/listValue"),
      {
        pathParams: this.serviceParams(resourceGroupName, serviceName, namedValueId),
        query: { "api-version": API_VERSION },
      }
    );
  }

  /** `POST .../namedValues/{namedValueId}/refreshSecret` - Refreshes the secret. */
  refreshSecret(resourceGroupName: string, serviceName: string, namedValueId: string): Promise<NamedValueContract> {
    return this.request<NamedValueContract>(
      "POST",
      this.servicePath(resourceGroupName, serviceName, "/namedValues/{namedValueId}/refreshSecret"),
      {
        pathParams: this.serviceParams(resourceGroupName, serviceName, namedValueId),
        query: { "api-version": API_VERSION },
      }
    );
  }
}

const NAMED_VALUES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";
const NAMED_VALUE = `${NAMED_VALUES}/{namedValueId}`;

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: NAMED_VALUES, operationId: "NamedValue_ListByService" },
  { method: "HEAD", path: NAMED_VALUE, operationId: "NamedValue_GetEntityTag" },
  { method: "GET", path: NAMED_VALUE, operationId: "NamedValue_Get" },
  { method: "PUT", path: NAMED_VALUE, operationId: "NamedValue_CreateOrUpdate" },
  { method: "PATCH", path: NAMED_VALUE, operationId: "NamedValue_Update" },
  { method: "DELETE", path: NAMED_VALUE, operationId: "NamedValue_Delete" },
  { method: "POST", path: `${NAMED_VALUE}/listValue`, operationId: "NamedValue_ListValue" },
  { method: "POST", path: `${NAMED_VALUE}/refreshSecret`, operationId: "NamedValue_RefreshSecret" },
];
