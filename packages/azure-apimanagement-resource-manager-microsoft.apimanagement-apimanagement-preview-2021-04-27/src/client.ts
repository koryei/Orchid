/**
 * Zero-dependency TypeScript SDK for Azure API Management authorization
 * servers (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-27`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_PATH = `${SERVICE_PATH}/{authsid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PATH, operationId: "AuthorizationServer_ListByService" },
  { method: "HEAD", path: SERVER_PATH, operationId: "AuthorizationServer_GetEntityTag" },
  { method: "GET", path: SERVER_PATH, operationId: "AuthorizationServer_Get" },
  { method: "PUT", path: SERVER_PATH, operationId: "AuthorizationServer_CreateOrUpdate" },
  { method: "PATCH", path: SERVER_PATH, operationId: "AuthorizationServer_Update" },
  { method: "DELETE", path: SERVER_PATH, operationId: "AuthorizationServer_Delete" },
  { method: "POST", path: `${SERVER_PATH}/listSecrets`, operationId: "AuthorizationServer_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload sent to and received from the management plane. */
export type JsonObject = Record<string, unknown>;

/** Path parameters shared by every operation of this API. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters identifying a single authorization server. */
export interface AuthorizationServerRef extends ServiceScope {
  authsid: string;
}

/** An Azure API Management authorization server resource. */
export interface AuthorizationServerContract extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
}

/** Paged collection returned by the list operation. */
export interface AuthorizationServerCollection extends JsonObject {
  value?: AuthorizationServerContract[];
  nextLink?: string;
  count?: number;
}

/** Client secret details of an authorization server. */
export interface AuthorizationServerSecretsContract extends JsonObject {
  clientSecret?: string;
}

/** Query options accepted by {@link OrchidClient.listAuthorizationServers}. */
export interface ListAuthorizationServersParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2021-04-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  bearerToken?: string;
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

/** Result of a HEAD request: the opaque entity tag of the resource. */
export interface EntityTagResult {
  etag: string;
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for Azure API Management authorization servers.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: token });
 * const servers = await client.listAuthorizationServers({
 *   subscriptionId: sub,
 *   resourceGroupName: rg,
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../authorizationServers` — lists authorization servers of a service. */
  async listAuthorizationServers(
    params: ListAuthorizationServersParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    const path = fillPath(SERVICE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<AuthorizationServerCollection>(
      "GET",
      path,
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      {},
      options
    );
  }

  /** `HEAD .../authorizationServers/{authsid}` — reads the entity tag. */
  async getAuthorizationServerEntityTag(
    params: AuthorizationServerRef,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.send("HEAD", this.serverPath(params), {}, {}, options);
    return { etag: response.headers.get("ETag") ?? "" };
  }

  /** `GET .../authorizationServers/{authsid}` — reads one authorization server. */
  async getAuthorizationServer(
    params: AuthorizationServerRef,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>("GET", this.serverPath(params), {}, undefined, {}, options);
  }

  /** `PUT .../authorizationServers/{authsid}` — creates or replaces a server. */
  async createOrUpdateAuthorizationServer(
    params: AuthorizationServerRef & { body: AuthorizationServerContract; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "PUT",
      this.serverPath(params),
      {},
      params.body,
      this.conditionalHeaders(params.ifMatch),
      options
    );
  }

  /** `PATCH .../authorizationServers/{authsid}` — updates a server. */
  async updateAuthorizationServer(
    params: AuthorizationServerRef & { body: AuthorizationServerContract; ifMatch: string },
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "PATCH",
      this.serverPath(params),
      {},
      params.body,
      this.conditionalHeaders(params.ifMatch),
      options
    );
  }

  /** `DELETE .../authorizationServers/{authsid}` — deletes a server. */
  async deleteAuthorizationServer(
    params: AuthorizationServerRef & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.serverPath(params),
      {},
      undefined,
      this.conditionalHeaders(params.ifMatch),
      options
    );
  }

  /** `POST .../authorizationServers/{authsid}/listSecrets` — reads client secrets. */
  async listAuthorizationServerSecrets(
    params: AuthorizationServerRef,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerSecretsContract> {
    return this.request<AuthorizationServerSecretsContract>(
      "POST",
      `${this.serverPath(params)}/listSecrets`,
      {},
      undefined,
      {},
      options
    );
  }

  private serverPath(params: AuthorizationServerRef): string {
    return fillPath(SERVER_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      authsid: params.authsid,
    });
  }

  private conditionalHeaders(ifMatch: string | undefined): Record<string, string> {
    return ifMatch === undefined || ifMatch.length === 0 ? {} : { "If-Match": ifMatch };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, extraHeaders, options, body);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, string>,
    options: RequestOptions,
    body?: JsonObject
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(extraHeaders, body !== undefined);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);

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

  private buildHeaders(extraHeaders: Record<string, string>, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.bearerToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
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
