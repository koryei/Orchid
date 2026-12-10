/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API, api-version 2022-04-01-preview (logger operations).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-18.json`.
 */
import type {
  LoggerCollection,
  LoggerContract,
  LoggerUpdateContract,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientOptions {
  /** Management-plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link ApiManagementClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Azure API version, defaults to `2022-04-01-preview`. */
  apiVersion?: string;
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

/** Options shared by the paged logger listing. */
export interface ListLoggersOptions {
  /** OData filter, e.g. `name eq 'my-logger'`. */
  filter?: string;
  /** Maximum number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Conditional request headers accepted by the logger mutations. */
export interface ConditionalOptions {
  /** `If-Match` entity tag; `*` forces the operation on the current entity. */
  ifMatch?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Parsed `Retry-After` delay in milliseconds, when the server supplied one. */
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-04-01-preview";
const LOGGERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const LOGGER_PATH = `${LOGGERS_PATH}/{loggerId}`;

function assertNoCrLf(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`${what} must not contain CR or LF`);
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  assertNoCrLf(raw, "Path parameter");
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
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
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
    return JSON.parse(text) as unknown;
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

/** Typed client for the Azure API Management resource manager API. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async send(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<Response> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  /** Typed JSON request helper. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const response = await this.send(method, pathTemplate, opts);
    return parseBody(await response.text()) as T;
  }

  private async attempt(method: string, url: string, opts: RequestOptions): Promise<Response> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertNoCrLf(value, "Header value"));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, assertNoCrLf(value, "Header value"));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertNoCrLf(`Bearer ${bearer}`, "Authorization header"));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      if (response.ok) {
        return response;
      }
      const text = await response.text();
      const error = new ApiManagementError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parseBody(text)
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

  private basePath(pathParams: {
    subscriptionId: string;
    resourceGroupName: string;
    serviceName: string;
  }): Record<string, string> {
    return {
      subscriptionId: pathParams.subscriptionId,
      resourceGroupName: pathParams.resourceGroupName,
      serviceName: pathParams.serviceName,
    };
  }

  /** `GET .../loggers` - Lists a collection of loggers in the specified service instance. */
  listLoggers(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    options: ListLoggersOptions = {}
  ): Promise<LoggerCollection> {
    return this.request<LoggerCollection>("GET", LOGGERS_PATH, {
      pathParams: this.basePath({ subscriptionId, resourceGroupName, serviceName }),
      query: {
        "$filter": options.filter,
        "$top": options.top,
        "$skip": options.skip,
        "api-version": this.apiVersion,
      },
    });
  }

  /** `HEAD .../loggers/{loggerId}` - Gets the entity state (Etag) version of the logger. */
  async getLoggerEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    loggerId: string
  ): Promise<string | undefined> {
    const response = await this.send("HEAD", LOGGER_PATH, {
      pathParams: { ...this.basePath({ subscriptionId, resourceGroupName, serviceName }), loggerId },
      query: { "api-version": this.apiVersion },
    });
    return response.headers.get("ETag") ?? undefined;
  }

  /** `GET .../loggers/{loggerId}` - Gets the details of the logger. */
  getLogger(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    loggerId: string
  ): Promise<LoggerContract> {
    return this.request<LoggerContract>("GET", LOGGER_PATH, {
      pathParams: { ...this.basePath({ subscriptionId, resourceGroupName, serviceName }), loggerId },
      query: { "api-version": this.apiVersion },
    });
  }

  /** `PUT .../loggers/{loggerId}` - Creates or updates a logger. */
  createOrUpdateLogger(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    loggerId: string,
    body: LoggerContract,
    options: ConditionalOptions = {}
  ): Promise<LoggerContract> {
    return this.request<LoggerContract>("PUT", LOGGER_PATH, {
      pathParams: { ...this.basePath({ subscriptionId, resourceGroupName, serviceName }), loggerId },
      query: { "api-version": this.apiVersion },
      body,
      headers: options.ifMatch ? { "If-Match": options.ifMatch } : undefined,
    });
  }

  /** `PATCH .../loggers/{loggerId}` - Updates an existing logger. */
  updateLogger(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    loggerId: string,
    body: LoggerUpdateContract,
    options: ConditionalOptions = {}
  ): Promise<LoggerContract> {
    return this.request<LoggerContract>("PATCH", LOGGER_PATH, {
      pathParams: { ...this.basePath({ subscriptionId, resourceGroupName, serviceName }), loggerId },
      query: { "api-version": this.apiVersion },
      body,
      headers: { "If-Match": options.ifMatch ?? "*" },
    });
  }

  /** `DELETE .../loggers/{loggerId}` - Deletes the specified logger. */
  async deleteLogger(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    loggerId: string,
    options: ConditionalOptions = {}
  ): Promise<void> {
    await this.send("DELETE", LOGGER_PATH, {
      pathParams: { ...this.basePath({ subscriptionId, resourceGroupName, serviceName }), loggerId },
      query: { "api-version": this.apiVersion },
      headers: { "If-Match": options.ifMatch ?? "*" },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: LOGGERS_PATH, operationId: "Logger_ListByService" },
  { method: "HEAD", path: LOGGER_PATH, operationId: "Logger_GetEntityTag" },
  { method: "GET", path: LOGGER_PATH, operationId: "Logger_Get" },
  { method: "PUT", path: LOGGER_PATH, operationId: "Logger_CreateOrUpdate" },
  { method: "PATCH", path: LOGGER_PATH, operationId: "Logger_Update" },
  { method: "DELETE", path: LOGGER_PATH, operationId: "Logger_Delete" },
];
