/**
 * Zero-dependency TypeScript SDK for the Azure Network ApplicationGateways API
 * (`apisguru-apis-azure.com-network-applicationgateway-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_SSL_OPTIONS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_SSL_OPTIONS, operationId: "ApplicationGateways_ListAvailableSslOptions" },
  {
    method: "GET",
    path: `${SUBSCRIPTION_SSL_OPTIONS}/predefinedPolicies`,
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION_SSL_OPTIONS}/predefinedPolicies/{predefinedPolicyName}`,
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
    operationId: "ApplicationGateways_ListAvailableWafRuleSets",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
    operationId: "ApplicationGateways_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
    operationId: "ApplicationGateways_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
    operationId: "ApplicationGateways_BackendHealth",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
    operationId: "ApplicationGateways_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
    operationId: "ApplicationGateways_Stop",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON object used for request bodies and decoded responses. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to the document version. */
  apiVersion?: string;
  /** Optional OAuth2 bearer token sent as `Authorization`. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by the backend health operation. */
export interface BackendHealthOptions extends RequestOptions {
  /** Expands BackendAddressPool and BackendHttpSettings in the response. */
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
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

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

/**
 * Typed client for the Azure Network ApplicationGateways API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.listAll("sub-id");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `GET` available Ssl options for configuring Ssl policy. */
  async listAvailableSslOptions(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", `${SUBSCRIPTION_SSL_OPTIONS.replace("{subscriptionId}", encodeSegment(subscriptionId))}`, options);
  }

  /** `GET` all Ssl predefined policies. */
  async listAvailableSslPredefinedPolicies(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    const path = `${SUBSCRIPTION_SSL_OPTIONS.replace("{subscriptionId}", encodeSegment(subscriptionId))}/predefinedPolicies`;
    return this.call<JsonObject>("GET", path, options);
  }

  /** `GET` one Ssl predefined policy by name. */
  async getSslPredefinedPolicy(
    subscriptionId: string,
    predefinedPolicyName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const path = `${SUBSCRIPTION_SSL_OPTIONS.replace("{subscriptionId}", encodeSegment(subscriptionId))}/predefinedPolicies/${encodeSegment(predefinedPolicyName)}`;
    return this.call<JsonObject>("GET", path, options);
  }

  /** `GET` all available web application firewall rule sets. */
  async listAvailableWafRuleSets(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    const path = `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`;
    return this.call<JsonObject>("GET", path, options);
  }

  /** `GET` all application gateways in a subscription. */
  async listAll(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    const path = `/subscriptions/${encodeSegment(subscriptionId)}/providers/Microsoft.Network/applicationGateways`;
    return this.call<JsonObject>("GET", path, options);
  }

  /** `GET` all application gateways in a resource group. */
  async list(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<JsonObject> {
    const path = `/subscriptions/${encodeSegment(subscriptionId)}/resourceGroups/${encodeSegment(resourceGroupName)}/providers/Microsoft.Network/applicationGateways`;
    return this.call<JsonObject>("GET", path, options);
  }

  /** `GET` one application gateway. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", this.gatewayPath(subscriptionId, resourceGroupName, applicationGatewayName), options);
  }

  /** `PUT` create or update an application gateway. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      this.gatewayPath(subscriptionId, resourceGroupName, applicationGatewayName),
      options,
      body
    );
  }

  /** `PATCH` update the tags of an application gateway. */
  async updateTags(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PATCH",
      this.gatewayPath(subscriptionId, resourceGroupName, applicationGatewayName),
      options,
      body
    );
  }

  /** `DELETE` an application gateway. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<unknown>("DELETE", this.gatewayPath(subscriptionId, resourceGroupName, applicationGatewayName), options);
  }

  /** `POST` backend health of an application gateway. */
  async backendHealth(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: BackendHealthOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      `${this.gatewayPath(subscriptionId, resourceGroupName, applicationGatewayName)}/backendhealth`,
      options,
      undefined,
      { $expand: options.expand }
    );
  }

  /** `POST` start an application gateway. */
  async start(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<unknown>(
      "POST",
      `${this.gatewayPath(subscriptionId, resourceGroupName, applicationGatewayName)}/start`,
      options
    );
  }

  /** `POST` stop an application gateway. */
  async stop(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<unknown>(
      "POST",
      `${this.gatewayPath(subscriptionId, resourceGroupName, applicationGatewayName)}/stop`,
      options
    );
  }

  private gatewayPath(subscriptionId: string, resourceGroupName: string, applicationGatewayName: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId)}/resourceGroups/${encodeSegment(resourceGroupName)}/providers/Microsoft.Network/applicationGateways/${encodeSegment(applicationGatewayName)}`;
  }

  private async call<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: JsonObject,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
