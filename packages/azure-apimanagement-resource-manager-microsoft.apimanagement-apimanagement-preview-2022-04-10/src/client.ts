/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * API (Microsoft.ApiManagement, version 2022-04-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} mirrors every `(METHOD, path)` pair declared in
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-10.json`.
 */

/** HTTP methods that can appear in an OpenAPI path item. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** A JSON-compatible value returned by the ARM API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A single query-string value; arrays become repeated parameters. */
export type QueryParamValue = string | number | boolean | readonly string[] | undefined;

/** Query parameters keyed by their OpenAPI parameter name. */
export type QueryParams = Record<string, QueryParamValue>;

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operation metadata: everything needed to build a request or an MCP tool. */
export interface EndpointDef extends SdkEndpoint {
  readonly summary: string;
  readonly queryParams: readonly string[];
  readonly hasBody: boolean;
}

/** Arguments accepted by {@link ApiManagementClient.request} and {@link ApiManagementClient.callOperation}. */
export interface OperationArgs {
  /** Values for `{placeholders}` in the path template. */
  pathParams?: Record<string, string | number>;
  /** Query string parameters; `undefined` values are dropped. */
  query?: QueryParams;
  /** JSON body (objects are serialised) or a pre-built `BodyInit`. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller-provided abort signal. */
  signal?: AbortSignal;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientOptions {
  /** ARM endpoint; defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token, sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Token provider invoked per request so refreshed tokens are always used. */
  getToken?: () => string | Promise<string>;
  /** `api-version` query value; defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 250. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for every non-2xx response or exhausted retry. */
export class ApiManagementApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly requestId?: string;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown, requestId?: string) {
    super(message);
    this.name = "ApiManagementApiError";
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }
}

/** Default ARM endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` for this specification. */
export const DEFAULT_API_VERSION = "2022-04-01-preview";

/** Path template of the `productsByTags` collection. */
export const PRODUCTS_BY_TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags";

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

function endpoint(
  method: HttpMethod,
  path: string,
  operationId: string,
  summary: string,
  queryParams: readonly string[] = [],
  hasBody = false
): EndpointDef {
  return { method, path, operationId, summary, queryParams, hasBody };
}

/**
 * Every operation of the specification, in document order.
 * `pathParams` are derived from the `{placeholder}` names in `path`.
 */
export const ENDPOINTS: readonly EndpointDef[] = [
  endpoint(
    "GET",
    PRODUCTS_BY_TAGS_PATH,
    "Product_ListByTags",
    "Lists a collection of products associated with tags.",
    ["$filter", "$top", "$skip", "includeNotTaggedProducts", "api-version"]
  ),
];

const ENDPOINT_BY_OPERATION: ReadonlyMap<string, EndpointDef> = new Map(
  ENDPOINTS.map((def) => [def.operationId, def])
);

const ENDPOINT_BY_KEY: ReadonlyMap<string, EndpointDef> = new Map(
  ENDPOINTS.map((def) => [`${def.method} ${def.path}`, def])
);

/** Extracts the `{placeholder}` names from a path template. */
export function pathParamNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/**
 * Machine-readable manifest of every operation implemented by this SDK:
 * one entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((def) => ({
  method: def.method,
  path: def.path,
  operationId: def.operationId,
}));

function assertHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string, name: string): string {
  if (raw.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error(`Path parameter "${name}" must not contain CR or LF`);
  }
  if (raw.split(/[/\\]/).some((segment) => segment === "..")) {
    throw new Error(`Path parameter "${name}" must not contain traversal segments`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the configured origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: QueryParams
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
    return encodePathValue(String(value), name);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): JsonValue {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(err: unknown): boolean {
  return err instanceof ApiManagementApiError && RETRYABLE_STATUS.has(err.status);
}

function retryAfterFromHeaders(headers: Headers): number | undefined {
  const ms = Number(headers.get("x-ms-retry-after-ms") ?? "");
  if (Number.isFinite(ms) && ms > 0) {
    return Math.min(ms, 30_000);
  }
  const seconds = Number(headers.get("Retry-After") ?? "");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 30_000);
  }
  return undefined;
}

/** Query parameters supported by `Product_ListByTags`. */
export type ProductsByTagsQuery = {
  /** OData filter over name, displayName, description, terms and state. */
  "$filter"?: string;
  /** Number of records to return. */
  "$top"?: number;
  /** Number of records to skip. */
  "$skip"?: number;
  /** Include products that carry no tags. */
  includeNotTaggedProducts?: boolean;
  /** ARM API version, defaults to {@link DEFAULT_API_VERSION}. */
  "api-version"?: string;
};

/** Path parameters shared by every operation in this specification. */
export interface ServicePathParams {
  /** Azure subscription identifier. */
  subscriptionId: string;
  /** Resource group containing the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

function toQueryParams(query: ProductsByTagsQuery | undefined): QueryParams | undefined {
  if (!query) return undefined;
  const out: QueryParams = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    out[key] = value;
  }
  return out;
}

/** Typed client for the Azure API Management resource manager API. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly tokenProvider?: () => string | Promise<string>;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 250;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider) return await this.tokenProvider();
    return this.token;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T = JsonValue>(method: string, pathTemplate: string, args: OperationArgs = {}): Promise<T> {
    const def = ENDPOINT_BY_KEY.get(`${method.toUpperCase()} ${pathTemplate}`);
    const query: QueryParams = { ...args.query };
    if (def?.queryParams.includes("api-version") && query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, args.pathParams, query);
    for (let attemptIndex = 0; ; attemptIndex++) {
      try {
        return (await this.attempt(method, url, args)) as T;
      } catch (err) {
        if (attemptIndex >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attemptIndex;
        await sleep(hinted);
      }
    }
  }

  private async attempt(method: string, url: string, args: OperationArgs): Promise<JsonValue> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderValue(value));
    }
    if (args.headers) {
      for (const [key, value] of Object.entries(args.headers)) {
        headers.set(key, assertHeaderValue(value));
      }
    }
    const token = await this.resolveToken();
    if (token) {
      headers.set("Authorization", assertHeaderValue(`Bearer ${token}`));
    }
    headers.set("Accept", "application/json");
    let payload: BodyInit | undefined;
    if (args.body !== undefined) {
      if (typeof args.body === "string" || args.body instanceof FormData || args.body instanceof URLSearchParams) {
        payload = args.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(args.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    args.signal?.addEventListener("abort", onAbort);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed;
      }
      const error = new ApiManagementApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed,
        response.headers.get("x-ms-request-id") ?? undefined
      );
      if (RETRYABLE_STATUS.has(response.status)) {
        const hinted = retryAfterFromHeaders(response.headers);
        if (hinted !== undefined) error.retryAfterMs = hinted;
      }
      throw error;
    } finally {
      clearTimeout(timer);
      args.signal?.removeEventListener("abort", onAbort);
    }
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  callOperation(operationId: string, args: OperationArgs = {}): Promise<JsonValue> {
    const def = ENDPOINT_BY_OPERATION.get(operationId);
    if (!def) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<JsonValue>(def.method, def.path, args);
  }

  /** Resolves the metadata of an operation, or `undefined` when unknown. */
  describe(operationId: string): EndpointDef | undefined {
    return ENDPOINT_BY_OPERATION.get(operationId);
  }

  /** `Product_ListByTags`: lists products associated with tags. */
  listProductsByTags(path: ServicePathParams, query?: ProductsByTagsQuery): Promise<JsonValue> {
    return this.callOperation("Product_ListByTags", {
      pathParams: {
        subscriptionId: path.subscriptionId,
        resourceGroupName: path.resourceGroupName,
        serviceName: path.serviceName,
      },
      query: toQueryParams(query),
    });
  }
}
