/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-21`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GATEWAYS = `${SERVICE_ROOT}/gateways`;
const GATEWAY = `${GATEWAYS}/{gatewayId}`;
const HOSTNAMES = `${GATEWAY}/hostnameConfigurations`;
const HOSTNAME = `${HOSTNAMES}/{hcId}`;
const GATEWAY_APIS = `${GATEWAY}/apis`;
const GATEWAY_API = `${GATEWAY_APIS}/{apiId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: GATEWAYS, operationId: "Gateway_ListByService" },
  { method: "HEAD", path: GATEWAY, operationId: "Gateway_GetEntityTag" },
  { method: "GET", path: GATEWAY, operationId: "Gateway_Get" },
  { method: "PUT", path: GATEWAY, operationId: "Gateway_CreateOrUpdate" },
  { method: "PATCH", path: GATEWAY, operationId: "Gateway_Update" },
  { method: "DELETE", path: GATEWAY, operationId: "Gateway_Delete" },
  { method: "POST", path: `${GATEWAY}/listKeys`, operationId: "Gateway_ListKeys" },
  { method: "POST", path: `${GATEWAY}/regenerateKey`, operationId: "Gateway_RegenerateKey" },
  { method: "POST", path: `${GATEWAY}/generateToken`, operationId: "Gateway_GenerateToken" },
  { method: "GET", path: HOSTNAMES, operationId: "GatewayHostnameConfiguration_ListByService" },
  { method: "HEAD", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_GetEntityTag" },
  { method: "GET", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_Get" },
  { method: "PUT", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_CreateOrUpdate" },
  { method: "DELETE", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_Delete" },
  { method: "GET", path: GATEWAY_APIS, operationId: "GatewayApi_ListByService" },
  { method: "HEAD", path: GATEWAY_API, operationId: "GatewayApi_GetEntityTag" },
  { method: "PUT", path: GATEWAY_API, operationId: "GatewayApi_CreateOrUpdate" },
  { method: "DELETE", path: GATEWAY_API, operationId: "GatewayApi_Delete" },
];

/** A free-form JSON object as used by Azure Resource Manager payloads. */
export type JsonObject = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure API Management gateway entity. */
export interface GatewayContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
  readonly [key: string]: unknown;
}

/** Paged collection of gateway entities. */
export interface GatewayCollection {
  readonly value?: readonly GatewayContract[];
  readonly nextLink?: string;
  readonly [key: string]: unknown;
}

/** Gateway shared keys. */
export interface GatewayKeysContract {
  readonly primary?: string;
  readonly secondary?: string;
  readonly [key: string]: unknown;
}

/** Shared access authorization token issued for a gateway. */
export interface GatewayTokenContract {
  readonly value?: string;
  readonly [key: string]: unknown;
}

/** Gateway hostname configuration entity. */
export interface GatewayHostnameConfigurationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
  readonly [key: string]: unknown;
}

/** Paged collection of gateway hostname configuration entities. */
export interface GatewayHostnameConfigurationCollection {
  readonly value?: readonly GatewayHostnameConfigurationContract[];
  readonly nextLink?: string;
  readonly [key: string]: unknown;
}

/** API entity as returned by the gateway association operations. */
export interface ApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
  readonly [key: string]: unknown;
}

/** Paged collection of API entities. */
export interface ApiCollection {
  readonly value?: readonly ApiContract[];
  readonly nextLink?: string;
  readonly [key: string]: unknown;
}

/** Body accepted when associating an API with a gateway. */
export interface AssociationContract {
  readonly properties?: JsonObject;
  readonly [key: string]: unknown;
}

/** Result of an entity-tag (`HEAD`) probe. */
export interface EntityTagResult {
  readonly exists: boolean;
  readonly etag: string | null;
}

/** Result of an operation that returns no representation. */
export interface StatusResult {
  readonly status: number;
}

/** Path parameters identifying the parent API Management service. */
export interface ServiceScope {
  /** Subscription id; falls back to the client default. */
  subscriptionId?: string;
  /** Resource group name; falls back to the client default. */
  resourceGroupName?: string;
  /** API Management service name; falls back to the client default. */
  serviceName?: string;
}

/** Parameters accepted by every gateway-scoped operation. */
export interface GatewayScope extends ServiceScope {
  gatewayId: string;
  signal?: AbortSignal;
}

/** Parameters accepted by every gateway hostname configuration operation. */
export interface HostnameScope extends GatewayScope {
  hcId: string;
}

/** Parameters accepted by every gateway API operation. */
export interface GatewayApiScope extends GatewayScope {
  apiId: string;
}

/** Paging parameters shared by the list operations. */
export interface PagingParams {
  top?: number;
  skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends ServiceScope {
  /** Resource manager endpoint, defaults to the OpenAPI server. */
  baseUrl?: string;
  /** API version query parameter, defaults to the documented preview version. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string): string {
  return encodeURIComponent(value);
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

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string | undefined>;
  readonly signal?: AbortSignal;
}

interface SendResult {
  readonly status: number;
  readonly etag: string | null;
  readonly data: unknown;
}

/**
 * Typed client for the Azure API Management gateway API.
 *
 * @example
 * const client = new OrchidClient({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 *   token: process.env.AZURE_TOKEN,
 * });
 * const gateways = await client.listGateways({ gatewayId: "gw" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly serviceName: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.token = options.token;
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

  /** `GET .../gateways` — list gateways registered with the service. */
  async listGateways(
    params: ServiceScope & PagingParams & { signal?: AbortSignal } = {}
  ): Promise<GatewayCollection> {
    const result = await this.send("GET", `${this.servicePath(params)}/gateways`, {
      query: { $top: params.top, $skip: params.skip },
      signal: params.signal,
    });
    return result.data as GatewayCollection;
  }

  /** `HEAD .../gateways/{gatewayId}` — entity tag of a gateway. */
  async getGatewayEntityTag(params: GatewayScope): Promise<EntityTagResult> {
    const result = await this.send("HEAD", this.gatewayPath(params), { signal: params.signal });
    return { exists: result.status === 200, etag: result.etag };
  }

  /** `GET .../gateways/{gatewayId}` — gateway details. */
  async getGateway(params: GatewayScope): Promise<GatewayContract> {
    const result = await this.send("GET", this.gatewayPath(params), { signal: params.signal });
    return result.data as GatewayContract;
  }

  /** `PUT .../gateways/{gatewayId}` — create or update a gateway. */
  async createOrUpdateGateway(
    params: GatewayScope & { body: JsonObject; ifMatch?: string }
  ): Promise<GatewayContract> {
    const result = await this.send("PUT", this.gatewayPath(params), {
      body: params.body,
      headers: { "If-Match": params.ifMatch },
      signal: params.signal,
    });
    return result.data as GatewayContract;
  }

  /** `PATCH .../gateways/{gatewayId}` — update a gateway. */
  async updateGateway(params: GatewayScope & { body: JsonObject; ifMatch: string }): Promise<StatusResult> {
    const result = await this.send("PATCH", this.gatewayPath(params), {
      body: params.body,
      headers: { "If-Match": params.ifMatch },
      signal: params.signal,
    });
    return { status: result.status };
  }

  /** `DELETE .../gateways/{gatewayId}` — delete a gateway. */
  async deleteGateway(params: GatewayScope & { ifMatch: string }): Promise<StatusResult> {
    const result = await this.send("DELETE", this.gatewayPath(params), {
      headers: { "If-Match": params.ifMatch },
      signal: params.signal,
    });
    return { status: result.status };
  }

  /** `POST .../gateways/{gatewayId}/listKeys` — retrieve gateway keys. */
  async listGatewayKeys(params: GatewayScope): Promise<GatewayKeysContract> {
    const result = await this.send("POST", `${this.gatewayPath(params)}/listKeys`, {
      signal: params.signal,
    });
    return result.data as GatewayKeysContract;
  }

  /** `POST .../gateways/{gatewayId}/regenerateKey` — regenerate a gateway key. */
  async regenerateGatewayKey(params: GatewayScope & { body: JsonObject }): Promise<StatusResult> {
    const result = await this.send("POST", `${this.gatewayPath(params)}/regenerateKey`, {
      body: params.body,
      signal: params.signal,
    });
    return { status: result.status };
  }

  /** `POST .../gateways/{gatewayId}/generateToken` — issue a shared access token. */
  async generateGatewayToken(params: GatewayScope & { body: JsonObject }): Promise<GatewayTokenContract> {
    const result = await this.send("POST", `${this.gatewayPath(params)}/generateToken`, {
      body: params.body,
      signal: params.signal,
    });
    return result.data as GatewayTokenContract;
  }

  /** `GET .../gateways/{gatewayId}/hostnameConfigurations` — list hostname configurations. */
  async listGatewayHostnameConfigurations(
    params: GatewayScope & PagingParams
  ): Promise<GatewayHostnameConfigurationCollection> {
    const result = await this.send("GET", `${this.gatewayPath(params)}/hostnameConfigurations`, {
      query: { $top: params.top, $skip: params.skip },
      signal: params.signal,
    });
    return result.data as GatewayHostnameConfigurationCollection;
  }

  /** `HEAD .../hostnameConfigurations/{hcId}` — entity tag of a hostname configuration. */
  async getGatewayHostnameConfigurationEntityTag(params: HostnameScope): Promise<EntityTagResult> {
    const result = await this.send("HEAD", this.hostnamePath(params), { signal: params.signal });
    return { exists: result.status === 200, etag: result.etag };
  }

  /** `GET .../hostnameConfigurations/{hcId}` — hostname configuration details. */
  async getGatewayHostnameConfiguration(
    params: HostnameScope
  ): Promise<GatewayHostnameConfigurationContract> {
    const result = await this.send("GET", this.hostnamePath(params), { signal: params.signal });
    return result.data as GatewayHostnameConfigurationContract;
  }

  /** `PUT .../hostnameConfigurations/{hcId}` — create or update a hostname configuration. */
  async createOrUpdateGatewayHostnameConfiguration(
    params: HostnameScope & { body: JsonObject }
  ): Promise<GatewayHostnameConfigurationContract> {
    const result = await this.send("PUT", this.hostnamePath(params), {
      body: params.body,
      signal: params.signal,
    });
    return result.data as GatewayHostnameConfigurationContract;
  }

  /** `DELETE .../hostnameConfigurations/{hcId}` — delete a hostname configuration. */
  async deleteGatewayHostnameConfiguration(params: HostnameScope): Promise<StatusResult> {
    const result = await this.send("DELETE", this.hostnamePath(params), { signal: params.signal });
    return { status: result.status };
  }

  /** `GET .../gateways/{gatewayId}/apis` — list APIs associated with a gateway. */
  async listGatewayApis(
    params: GatewayScope & PagingParams
  ): Promise<ApiCollection> {
    const result = await this.send("GET", `${this.gatewayPath(params)}/apis`, {
      query: { $top: params.top, $skip: params.skip },
      signal: params.signal,
    });
    return result.data as ApiCollection;
  }

  /** `HEAD .../apis/{apiId}` — entity tag of an API association. */
  async getGatewayApiEntityTag(params: GatewayApiScope): Promise<EntityTagResult> {
    const result = await this.send("HEAD", this.apiPath(params), { signal: params.signal });
    return { exists: result.status === 200, etag: result.etag };
  }

  /** `PUT .../apis/{apiId}` — associate an API with a gateway. */
  async createOrUpdateGatewayApi(
    params: GatewayApiScope & { body?: AssociationContract }
  ): Promise<ApiContract> {
    const result = await this.send("PUT", this.apiPath(params), {
      body: params.body,
      signal: params.signal,
    });
    return result.data as ApiContract;
  }

  /** `DELETE .../apis/{apiId}` — remove an API from a gateway. */
  async deleteGatewayApi(params: GatewayApiScope): Promise<StatusResult> {
    const result = await this.send("DELETE", this.apiPath(params), { signal: params.signal });
    return { status: result.status };
  }

  private resolveScope(scope: ServiceScope): {
    subscriptionId: string;
    resourceGroupName: string;
    serviceName: string;
  } {
    const subscriptionId = scope.subscriptionId ?? this.subscriptionId;
    const resourceGroupName = scope.resourceGroupName ?? this.resourceGroupName;
    const serviceName = scope.serviceName ?? this.serviceName;
    if (!subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    if (!resourceGroupName) {
      throw new Error("resourceGroupName is required");
    }
    if (!serviceName) {
      throw new Error("serviceName is required");
    }
    return { subscriptionId, resourceGroupName, serviceName };
  }

  private servicePath(scope: ServiceScope): string {
    const resolved = this.resolveScope(scope);
    return `/subscriptions/${segment(resolved.subscriptionId)}/resourceGroups/${segment(
      resolved.resourceGroupName
    )}/providers/Microsoft.ApiManagement/service/${segment(resolved.serviceName)}`;
  }

  private gatewayPath(scope: GatewayScope): string {
    if (!scope.gatewayId) {
      throw new Error("gatewayId is required");
    }
    return `${this.servicePath(scope)}/gateways/${segment(scope.gatewayId)}`;
  }

  private hostnamePath(scope: HostnameScope): string {
    if (!scope.hcId) {
      throw new Error("hcId is required");
    }
    return `${this.gatewayPath(scope)}/hostnameConfigurations/${segment(scope.hcId)}`;
  }

  private apiPath(scope: GatewayApiScope): string {
    if (!scope.apiId) {
      throw new Error("apiId is required");
    }
    return `${this.gatewayPath(scope)}/apis/${segment(scope.apiId)}`;
  }

  private async send(method: string, path: string, options: SendOptions): Promise<SendResult> {
    const url = this.buildUrl(path, options.query);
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
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        let body: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed };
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
