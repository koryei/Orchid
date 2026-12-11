/**
 * Zero-dependency TypeScript SDK for the Azure API Management Authorization
 * Server resource manager API (2023-03-01-preview).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers",
    operationId: "AuthorizationServer_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}/listSecrets",
    operationId: "AuthorizationServer_ListSecrets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path/query parameters shared by every operation. */
export interface ResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}

/** Parameters for operations targeting a single authorization server. */
export interface AuthorizationServerParams extends ResourceParams {
  authsid: string;
}

/** Paging parameters accepted by the list operation. */
export interface ListParams extends ResourceParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** A single authorization server entity. */
export interface AuthorizationServerContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Collection envelope returned by the list operation. */
export interface AuthorizationServerCollection {
  readonly value?: readonly AuthorizationServerContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Client secret envelope returned by the listSecrets operation. */
export interface AuthorizationServerSecretsContract {
  readonly clientSecret?: string;
  readonly resourceOwnerUsername?: string;
  readonly resourceOwnerPassword?: string;
}

/** Entity tag returned by the HEAD operation. */
export interface EntityTagResult {
  readonly etag: string | null;
  readonly status: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter (default `2023-03-01-preview`). */
  apiVersion?: string;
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
  ifMatch?: string;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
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

function segment(value: string, label: string): string {
  if (value.length === 0 || value.includes("/") || value.includes("\\") || value === "." || value === "..") {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management authorization server API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const servers = await client.authorizationServerListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` authorizationServers — list every authorization server of a service. */
  async authorizationServerListByService(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    return this.request<AuthorizationServerCollection>(
      "GET",
      this.collectionPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip, "api-version": params.apiVersion },
      options
    );
  }

  /** `HEAD` authorizationServers/{authsid} — read the entity tag of one server. */
  async authorizationServerGetEntityTag(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.send("HEAD", this.itemPath(params), { "api-version": params.apiVersion }, options);
    return { etag: response.headers.get("ETag"), status: response.status };
  }

  /** `GET` authorizationServers/{authsid} — read one authorization server. */
  async authorizationServerGet(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion },
      options
    );
  }

  /** `PUT` authorizationServers/{authsid} — create or replace one server. */
  async authorizationServerCreateOrUpdate(
    params: AuthorizationServerParams,
    body: AuthorizationServerContract,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "PUT",
      this.itemPath(params),
      { "api-version": params.apiVersion },
      options,
      body
    );
  }

  /** `PATCH` authorizationServers/{authsid} — update one server. */
  async authorizationServerUpdate(
    params: AuthorizationServerParams,
    body: AuthorizationServerContract,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "PATCH",
      this.itemPath(params),
      { "api-version": params.apiVersion },
      options,
      body
    );
  }

  /** `DELETE` authorizationServers/{authsid} — delete one server. */
  async authorizationServerDelete(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", this.itemPath(params), { "api-version": params.apiVersion }, options);
  }

  /** `POST` authorizationServers/{authsid}/listSecrets — read the client secret. */
  async authorizationServerListSecrets(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerSecretsContract> {
    return this.request<AuthorizationServerSecretsContract>(
      "POST",
      `${this.itemPath(params)}/listSecrets`,
      { "api-version": params.apiVersion },
      options
    );
  }

  private collectionPath(params: ResourceParams): string {
    return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.ApiManagement/service/${segment(params.serviceName, "serviceName")}/authorizationServers`;
  }

  private itemPath(params: AuthorizationServerParams): string {
    return `${this.collectionPath(params)}/${segment(params.authsid, "authsid")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, query, options, body);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
