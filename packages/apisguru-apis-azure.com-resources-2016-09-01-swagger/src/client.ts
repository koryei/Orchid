/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`apisguru-apis-azure.com-resources-2016-09-01-swagger`).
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
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/providers/Microsoft.Resources/calculateTemplateHash", operationId: "Deployments_CalculateTemplateHash" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers", operationId: "Providers_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", operationId: "Providers_Get" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", operationId: "Providers_Register" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", operationId: "Providers_Unregister" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources", operationId: "ResourceGroups_ListResources" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources", operationId: "Resources_MoveResources" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups", operationId: "ResourceGroups_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Get" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_CheckExistence" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Patch" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations", operationId: "DeploymentOperations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}", operationId: "DeploymentOperations_Get" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate", operationId: "ResourceGroups_ExportTemplate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/", operationId: "Deployments_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_Get" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CheckExistence" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", operationId: "Deployments_Cancel" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", operationId: "Deployments_ExportTemplate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", operationId: "Deployments_Validate" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Get" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_CheckExistence" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resources", operationId: "Resources_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/tagNames", operationId: "Tags_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}", operationId: "Tags_Delete" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}", operationId: "Tags_CreateOrUpdate" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", operationId: "Tags_DeleteValue" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", operationId: "Tags_CreateOrUpdateValue" },
  { method: "DELETE", path: "/{resourceId}", operationId: "Resources_DeleteById" },
  { method: "GET", path: "/{resourceId}", operationId: "Resources_GetById" },
  { method: "HEAD", path: "/{resourceId}", operationId: "Resources_CheckExistenceById" },
  { method: "PATCH", path: "/{resourceId}", operationId: "Resources_UpdateById" },
  { method: "PUT", path: "/{resourceId}", operationId: "Resources_CreateOrUpdateById" },
] as const satisfies readonly EndpointSpec[];

/** Union of every `operationId` defined in the OpenAPI document. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((entry): [string, EndpointSpec] => [entry.operationId, entry])
);

/** Look up the endpoint descriptor for an operation id. */
export function operationSpec(operationId: OperationId): EndpointSpec {
  const spec = ENDPOINTS_BY_ID.get(operationId);
  if (spec === undefined) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return spec;
}

/**
 * Path parameters the OpenAPI document marks `x-ms-skip-url-encoding`.
 * Their value is a resource path, so slashes are preserved segment by segment.
 */
export const RAW_PATH_PARAMS: ReadonlySet<string> = new Set(["resourceId", "parentResourcePath", "resourceType"]);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload sent as a request body. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** Per-call options shared by every generated method. */
export interface RequestOptions {
  /** Query-string parameters (`api-version`, `$filter`, `$top`, ...). */
  query?: Record<string, ParamValue>;
  /** JSON request body for `PUT`, `POST` and `PATCH` operations. */
  body?: JsonBody;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
  /** Path parameter names whose slashes must be preserved. */
  rawPathParams?: Iterable<string>;
}

/** Typed input accepted by {@link OrchidClient.operation}. */
export interface OperationInput {
  /** Values for the `{placeholder}` segments of the operation path. */
  pathParams?: Record<string, ParamValue>;
  /** Query-string parameters. */
  query?: Record<string, ParamValue>;
  /** JSON request body. */
  body?: JsonBody;
  /** Extra HTTP headers. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription id substituted into `{subscriptionId}` path parameters. */
  subscriptionId?: string;
  /** Default `api-version` query parameter (default `2016-09-01`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-09-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, params: Record<string, ParamValue>, rawParams: ReadonlySet<string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    const text = String(value);
    if (!rawParams.has(name)) {
      return encodeURIComponent(text);
    }
    const segments = text.split("/").filter((segment) => segment.length > 0);
    if (segments.some((segment) => segment === "." || segment === "..")) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    return segments.map((segment) => encodeURIComponent(segment)).join("/");
  });
}

/**
 * Typed client for the Azure Resource Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const groups = await client.operation("ResourceGroups_List");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, ParamValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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

  /** Escape a single path segment (empty input is rejected). */
  segment(value: string): string {
    if (value.length === 0) {
      throw new Error("Path segment must not be empty");
    }
    return encodeURIComponent(value);
  }

  /**
   * Invoke any operation by method and OpenAPI path template.
   * `{param}` placeholders are filled from `pathParams` (or the constructor
   * `subscriptionId` for `{subscriptionId}`) and strictly percent-encoded.
   */
  async call(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const merged: Record<string, ParamValue> = { subscriptionId: this.subscriptionId, ...pathParams };
    const rawParams = new Set<string>(RAW_PATH_PARAMS);
    for (const name of options.rawPathParams ?? []) {
      rawParams.add(name);
    }
    const path = fillPath(pathTemplate, merged, rawParams);
    const query: Record<string, ParamValue> = { "api-version": this.apiVersion, ...options.query };
    return this.request(method.toUpperCase(), path, query, options);
  }

  /** Invoke an operation by its OpenAPI `operationId` with typed input. */
  async operation(operationId: OperationId, input: OperationInput = {}): Promise<unknown> {
    const spec = operationSpec(operationId);
    const options: RequestOptions = { query: input.query };
    if (input.body !== undefined) options.body = input.body;
    if (input.headers !== undefined) options.headers = input.headers;
    if (input.signal !== undefined) options.signal = input.signal;
    return this.call(spec.method, spec.path, input.pathParams ?? {}, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, ParamValue>,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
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
