/**
 * Zero-dependency TypeScript SDK for the Azure App Service Web Apps API
 * (2019-08-01).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`. Every `(METHOD, path)` pair declared in
 * `specs/valid/apisguru-apis-azure.com-web-webapps-2019-08-01-swagger.json` is
 * reachable through {@link WebAppsClient.send} and listed in
 * {@link SDK_ENDPOINTS}.
 */
import { ENDPOINTS } from "./endpoints";
import type { EndpointSpec, HttpMethod, OperationId } from "./endpoints";
import type { PathValue, QueryValue, RequestOptions, WebAppsResponse } from "./types";

export type { EndpointSpec, HttpMethod, OperationId };
export type { PathValue, QueryValue, RequestOptions, WebAppsResponse };

/** Default Azure Resource Manager host. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query parameter sent with every request. */
export const DEFAULT_API_VERSION = "2019-08-01";

/** Status codes that are retried automatically. */
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([408, 429, 500, 502, 503, 504]);

/** Configuration accepted by {@link WebAppsClient}. */
export interface WebAppsClientOptions {
  /** ARM host, defaults to {@link DEFAULT_BASE_URL}. */
  readonly baseUrl?: string;
  /** `api-version` query value, defaults to {@link DEFAULT_API_VERSION}. */
  readonly apiVersion?: string;
  /** Static bearer token. Prefer {@link WebAppsClientOptions.getToken} for refreshable credentials. */
  readonly token?: string;
  /** Called before every attempt to obtain a bearer token. */
  readonly getToken?: () => Promise<string | undefined> | string | undefined;
  /** Headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Custom fetch implementation, defaults to `globalThis.fetch`. */
  readonly fetch?: typeof globalThis.fetch;
  /** Retries after the first attempt, defaults to 2. */
  readonly maxRetries?: number;
  /** Base exponential backoff delay in milliseconds, defaults to 50. */
  readonly baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  readonly timeoutMs?: number;
}

/** Error raised for transport failures, invalid input and non-2xx responses. */
export class WebAppsError extends Error {
  /** HTTP status, or `0` when the failure happened before a response. */
  readonly status: number;
  /** Parsed response body, when one was received. */
  readonly body: unknown;
  /** Server hinted delay before retrying, in milliseconds. */
  retryAfterMs?: number;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "WebAppsError";
    this.status = status;
    this.body = body;
  }
}

/** Machine readable manifest entry for one OpenAPI operation. */
export interface SdkEndpoint {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: OperationId;
}

/**
 * Manifest of every operation implemented by this SDK: one entry per
 * `(METHOD, path)` pair of the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS;

/** Operations indexed by operation id. */
const OPERATIONS: ReadonlyMap<string, EndpointSpec> = new Map(ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

/** Rejects header values that could inject extra header lines. */
function guardHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new WebAppsError("Refusing to send a header value containing CR or LF", 0);
  }
  return value;
}

/** Encodes one path parameter, rejecting values that could escape the path. */
function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new WebAppsError("Path parameter must not be empty", 0);
  }
  if (/[\r\n]/.test(value)) {
    throw new WebAppsError("Path parameter must not contain CR or LF", 0);
  }
  if (value === "." || value === ".." || value.includes("..") || value.includes("\\")) {
    throw new WebAppsError(`Unsafe path parameter: ${value}`, 0);
  }
  return encodeURIComponent(value);
}

/** Substitutes `{name}` template segments with encoded path parameter values. */
function fillPath(template: string, params: Readonly<Record<string, PathValue>> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const raw = params?.[name];
    if (raw === undefined) {
      throw new WebAppsError(`Missing required path parameter: ${name}`, 0);
    }
    return encodePathValue(String(raw));
  });
}

/** Parses a response body according to its content type, falling back to text. */
function parseBody(text: string, headers: Headers): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const contentType = headers.get("content-type") ?? "";
  if (contentType.includes("json") || /^\s*[[{]/.test(text)) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

function isRetryable(err: unknown): boolean {
  if (err instanceof WebAppsError) {
    return err.status === 0 || RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof TypeError;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Merges extra path parameters into request options. */
function withPath(options: RequestOptions, pathParams: Record<string, PathValue>): RequestOptions {
  return { ...options, pathParams: { ...options.pathParams, ...pathParams } };
}

/** Typed client for the Azure App Service Web Apps API. */
export class WebAppsClient {
  /** Configured ARM host. */
  readonly baseUrl: string;
  /** Configured `api-version` query value. */
  readonly apiVersion: string;

  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: WebAppsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Resolves an operation path template into an absolute URL. */
  buildUrl(template: string, options: RequestOptions = {}): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new WebAppsError(`Unsupported protocol: ${base.protocol}`, 0);
    }
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${fillPath(template, options.pathParams)}`);
    if (url.origin !== base.origin) {
      throw new WebAppsError("Resolved URL escaped the configured origin", 0);
    }
    const version = options.apiVersion === undefined ? this.apiVersion : options.apiVersion;
    if (version !== null && version !== "") {
      url.searchParams.set("api-version", version);
    }
    if (options.query) {
      for (const [key, value] of Object.entries(options.query) as [string, QueryValue][]) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  /** Returns the manifest entry for an operation id, or `undefined`. */
  operation(operationId: string): EndpointSpec | undefined {
    return OPERATIONS.get(operationId);
  }

  /**
   * Executes an operation and returns the parsed response body.
   * Retries retryable failures with exponential backoff.
   */
  async request<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.send<T>(operationId, options);
    return response.data;
  }

  /**
   * Executes an operation and returns the full response (status, headers and
   * parsed body). Retryable failures are retried honouring `Retry-After`.
   */
  async send<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<WebAppsResponse<T>> {
    const endpoint = OPERATIONS.get(operationId);
    if (!endpoint) {
      throw new WebAppsError(`Unknown operation: ${operationId}`, 0);
    }
    const url = this.buildUrl(endpoint.path, options);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(endpoint, url, options);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted = err instanceof WebAppsError ? err.retryAfterMs : undefined;
        await sleep(hinted ?? this.baseDelayMs * 2 ** attempt);
      }
    }
  }

  private async attempt<T>(endpoint: EndpointSpec, url: string, options: RequestOptions): Promise<WebAppsResponse<T>> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, guardHeader(value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, guardHeader(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("authorization", guardHeader(`Bearer ${bearer}`));
    }
    if (!headers.has("accept")) {
      headers.set("accept", "application/json");
    }
    let payload: string | undefined;
    if (options.body !== undefined) {
      if (typeof options.body === "string") {
        payload = options.body;
      } else {
        payload = JSON.stringify(options.body);
        if (!headers.has("content-type")) {
          headers.set("content-type", "application/json");
        }
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort);
    try {
      const response = await this.fetchFn(url, {
        method: endpoint.method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        const error = new WebAppsError(
          `HTTP ${response.status} for ${endpoint.method} ${endpoint.operationId}`,
          response.status,
          parseBody(text, response.headers)
        );
        const retryAfter = Number(response.headers.get("retry-after") ?? NaN);
        if (Number.isFinite(retryAfter) && retryAfter > 0) {
          error.retryAfterMs = Math.min(retryAfter * 1000, 10_000);
        }
        throw error;
      }
      const data = (options.raw ? text : parseBody(text, response.headers)) as T;
      return { status: response.status, headers: response.headers, data };
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  /** `WebApps_List` - Gets all apps for a subscription. */
  listSites(subscriptionId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("WebApps_List", withPath(options, { subscriptionId }));
  }

  /** `WebApps_ListByResourceGroup` - Gets all apps in a resource group. */
  listSitesByResourceGroup(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("WebApps_ListByResourceGroup", withPath(options, { subscriptionId, resourceGroupName }));
  }

  /** `WebApps_Get` - Gets the details of a web, mobile, or API app. */
  getSite(target: { subscriptionId: string; resourceGroupName: string; name: string }, options: RequestOptions = {}): Promise<unknown> {
    return this.request("WebApps_Get", withPath(options, { ...target }));
  }

  /** `WebApps_CreateOrUpdate` - Creates or updates an app. */
  createOrUpdateSite(
    target: { subscriptionId: string; resourceGroupName: string; name: string },
    body: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("WebApps_CreateOrUpdate", { ...withPath(options, { ...target }), body });
  }

  /** `WebApps_Update` - Updates an existing app. */
  updateSite(
    target: { subscriptionId: string; resourceGroupName: string; name: string },
    body: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("WebApps_Update", { ...withPath(options, { ...target }), body });
  }

  /** `WebApps_Delete` - Deletes an app or one of its deployment slots. */
  deleteSite(target: { subscriptionId: string; resourceGroupName: string; name: string }, options: RequestOptions = {}): Promise<unknown> {
    return this.request("WebApps_Delete", withPath(options, { ...target }));
  }
}
