/**
 * Zero-dependency TypeScript SDK for the Azure Network Interface Endpoints API
 * (`apisguru-apis-azure.com-network-interfaceendpoint-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints";
const RESOURCE_PATH = `${RESOURCE_GROUP_PATH}/{interfaceEndpointName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "InterfaceEndpoints_ListBySubscription" },
  { method: "GET", path: RESOURCE_GROUP_PATH, operationId: "InterfaceEndpoints_List" },
  { method: "DELETE", path: RESOURCE_PATH, operationId: "InterfaceEndpoints_Delete" },
  { method: "GET", path: RESOURCE_PATH, operationId: "InterfaceEndpoints_Get" },
  { method: "PUT", path: RESOURCE_PATH, operationId: "InterfaceEndpoints_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Identifies the service brought into the virtual network. */
export interface EndpointService {
  readonly id?: string;
}

/** Subnet reference attached to an interface endpoint. */
export interface Subnet {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
}

/** Network interface reference created for an interface endpoint. */
export interface NetworkInterfaceRef {
  readonly id?: string;
}

/** Properties of an interface endpoint. */
export interface InterfaceEndpointProperties {
  readonly endpointService?: EndpointService;
  readonly fqdn?: string;
  readonly networkInterfaces?: readonly NetworkInterfaceRef[];
  readonly owner?: string;
  readonly provisioningState?: string;
  readonly subnet?: Subnet;
}

/** Interface endpoint resource. */
export interface InterfaceEndpoint {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: InterfaceEndpointProperties;
}

/** Response of the list operations. */
export interface InterfaceEndpointListResult {
  readonly nextLink?: string;
  readonly value?: readonly InterfaceEndpoint[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2018-11-01`). */
  apiVersion?: string;
  /** Bearer credential, either a static token or an async provider. */
  authToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Path parameters shared by every resource-scoped operation. */
export interface ResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  interfaceEndpointName: string;
}

/** Parameters accepted by {@link OrchidClient.get}. */
export interface GetParams extends ResourceParams {
  /** Expands referenced resources. */
  expand?: string;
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
const DEFAULT_API_VERSION = "2018-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([a-zA-Z0-9_]+)\}/g;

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
  return template.replace(PATH_PARAM, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Interface Endpoints API.
 *
 * @example
 * const client = new OrchidClient({ authToken: process.env.AZURE_TOKEN });
 * const page = await client.listBySubscription("0000-0000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly authToken: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints`
   * — every interface endpoint in a subscription.
   */
  async listBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<InterfaceEndpointListResult> {
    const path = fillPath(SUBSCRIPTION_PATH, { subscriptionId });
    return this.request<InterfaceEndpointListResult>("GET", path, {}, undefined, options);
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints`
   * — every interface endpoint in a resource group.
   */
  async list(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<InterfaceEndpointListResult> {
    const path = fillPath(RESOURCE_GROUP_PATH, { subscriptionId, resourceGroupName });
    return this.request<InterfaceEndpointListResult>("GET", path, {}, undefined, options);
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}`
   * — a single interface endpoint.
   */
  async get(params: GetParams, options: RequestOptions = {}): Promise<InterfaceEndpoint> {
    const path = fillPath(RESOURCE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      interfaceEndpointName: params.interfaceEndpointName,
    });
    return this.request<InterfaceEndpoint>("GET", path, { $expand: params.expand }, undefined, options);
  }

  /**
   * `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}`
   * — creates or updates an interface endpoint.
   */
  async createOrUpdate(
    params: ResourceParams,
    body: InterfaceEndpoint,
    options: RequestOptions = {}
  ): Promise<InterfaceEndpoint> {
    const path = fillPath(RESOURCE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      interfaceEndpointName: params.interfaceEndpointName,
    });
    return this.request<InterfaceEndpoint>("PUT", path, {}, body, options);
  }

  /**
   * `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}`
   * — deletes an interface endpoint.
   */
  async delete(params: ResourceParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(RESOURCE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      interfaceEndpointName: params.interfaceEndpointName,
    });
    await this.request<unknown>("DELETE", path, {}, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.authToken === "function") {
      return sanitizeHeaderValue(await this.authToken());
    }
    return this.authToken === undefined ? undefined : sanitizeHeaderValue(this.authToken);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });

    for (let attempt = 0; ; attempt += 1) {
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
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${token}`);
        }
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
