/**
 * Zero-dependency TypeScript SDK for the Google API Gateway API v1
 * (`apisguru-apis-googleapis.com-apigateway-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "apigateway.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "apigateway.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "apigateway.projects.locations.gateways.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "apigateway.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "apigateway.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "apigateway.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/apis", operationId: "apigateway.projects.locations.apis.list" },
  { method: "POST", path: "/v1/{parent}/apis", operationId: "apigateway.projects.locations.apis.create" },
  { method: "GET", path: "/v1/{parent}/configs", operationId: "apigateway.projects.locations.apis.configs.list" },
  { method: "POST", path: "/v1/{parent}/configs", operationId: "apigateway.projects.locations.apis.configs.create" },
  { method: "GET", path: "/v1/{parent}/gateways", operationId: "apigateway.projects.locations.gateways.list" },
  { method: "POST", path: "/v1/{parent}/gateways", operationId: "apigateway.projects.locations.gateways.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "apigateway.projects.locations.gateways.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "apigateway.projects.locations.gateways.setIamPolicy" },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "apigateway.projects.locations.gateways.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object, used for request and response payloads. */
export type JsonObject = Record<string, unknown>;

/** Standard Google API system parameters accepted by every operation. */
export interface SystemParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identity, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. `raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (e.g. `media`, `multipart`). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as the `access_token` query parameter. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://apigateway.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Percent-encode a resource name while preserving `/` separators. */
function encodePathValue(value: string): string {
  return value.split("/").map(encodeURIComponent).join("/");
}

/**
 * Typed client for the Google API Gateway API v1.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const page = await client.listApis("projects/my-project/locations/global");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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

  /** Expand `{param}` placeholders of an OpenAPI path template. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
  }

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  deleteOperation(name: string, params: SystemParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name }, this.query(params), undefined, options);
  }

  /** `GET /v1/{name}` — get the latest state of a long-running operation. */
  getOperation(
    name: string,
    params: SystemParams & { view?: "CONFIG_VIEW_UNSPECIFIED" | "BASIC" | "FULL" } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{name}",
      { name },
      this.query(params, { view: params.view }),
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — update the parameters of a single Gateway. */
  patchGateway(
    name: string,
    body: JsonObject,
    params: SystemParams & { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/v1/{name}",
      { name },
      this.query(params, { updateMask: params.updateMask }),
      body,
      options
    );
  }

  /** `GET /v1/{name}/locations` — list supported locations. */
  listLocations(
    name: string,
    params: SystemParams & { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{name}/locations",
      { name },
      this.query(params, { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken }),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — list operations for a parent resource. */
  listOperations(
    name: string,
    params: SystemParams & { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{name}/operations",
      { name },
      this.query(params, { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken }),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  cancelOperation(
    name: string,
    body: JsonObject = {},
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:cancel", { name }, this.query(params), body, options);
  }

  /** `GET /v1/{parent}/apis` — list Apis in a project and location. */
  listApis(
    parent: string,
    params: SystemParams & { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/apis",
      { parent },
      this.query(params, {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/apis` — create a new Api. */
  createApi(
    parent: string,
    body: JsonObject,
    params: SystemParams & { apiId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/apis",
      { parent },
      this.query(params, { apiId: params.apiId }),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/configs` — list ApiConfigs of an Api. */
  listApiConfigs(
    parent: string,
    params: SystemParams & { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/configs",
      { parent },
      this.query(params, {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/configs` — create a new ApiConfig. */
  createApiConfig(
    parent: string,
    body: JsonObject,
    params: SystemParams & { apiConfigId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/configs",
      { parent },
      this.query(params, { apiConfigId: params.apiConfigId }),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/gateways` — list Gateways in a project and location. */
  listGateways(
    parent: string,
    params: SystemParams & { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/gateways",
      { parent },
      this.query(params, {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/gateways` — create a new Gateway. */
  createGateway(
    parent: string,
    body: JsonObject,
    params: SystemParams & { gatewayId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/gateways",
      { parent },
      this.query(params, { gatewayId: params.gatewayId }),
      body,
      options
    );
  }

  /** `GET /v1/{resource}:getIamPolicy` — read the IAM policy of a resource. */
  getIamPolicy(
    resource: string,
    params: SystemParams & { requestedPolicyVersion?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{resource}:getIamPolicy",
      { resource },
      this.query(params, { "options.requestedPolicyVersion": params.requestedPolicyVersion }),
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — replace the IAM policy of a resource. */
  setIamPolicy(
    resource: string,
    body: JsonObject,
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{resource}:setIamPolicy", { resource }, this.query(params), body, options);
  }

  /** `POST /v1/{resource}:testIamPermissions` — check caller permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: JsonObject,
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      this.query(params),
      body,
      options
    );
  }

  /** Merge the standard Google system parameters with operation-specific ones. */
  private query(params: SystemParams, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
    const out: Record<string, QueryValue> = {
      "$.xgafv": params.xgafv,
      access_token: params.accessToken ?? this.accessToken,
      alt: params.alt,
      callback: params.callback,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      upload_protocol: params.uploadProtocol,
      uploadType: params.uploadType,
    };
    for (const [key, value] of Object.entries(extra)) {
      out[key] = value;
    }
    return out;
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(this.expandPath(template, pathParams), query);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
