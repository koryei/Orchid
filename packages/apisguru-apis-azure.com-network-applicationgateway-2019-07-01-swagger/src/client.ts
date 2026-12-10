/**
 * Zero-dependency TypeScript SDK for the Azure Application Gateway API
 * (`apisguru-apis-azure.com-network-applicationgateway-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supplies a bearer token, sync or async. */
export type TokenProvider = () => string | undefined | Promise<string | undefined>;

/** Any JSON value returned by the ARM API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

/** A JSON object returned by the ARM API. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** ARM `api-version` query value (default `2019-07-01`). */
  apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Static OAuth2 bearer token. */
  accessToken?: string;
  /** Dynamic OAuth2 bearer token provider (wins over `accessToken`). */
  getAccessToken?: TokenProvider;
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
  apiVersion?: string;
}

/** Internal call description shared by every operation. */
interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

const BASE_PATH = "/subscriptions/{subscriptionId}";
const GROUP_PATH = `${BASE_PATH}/resourceGroups/{resourceGroupName}`;
const NETWORK = "/providers/Microsoft.Network";
const GATEWAYS_PATH = `${GROUP_PATH}${NETWORK}/applicationGateways`;
const GATEWAY_PATH = `${GATEWAYS_PATH}/{applicationGatewayName}`;
const AVAILABLE_PATH = `${BASE_PATH}${NETWORK}/applicationGatewayAvailable`;
const SSL_OPTIONS_PATH = `${AVAILABLE_PATH}SslOptions/default`;
const PREDEFINED_PATH = `${SSL_OPTIONS_PATH}/predefinedPolicies`;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${AVAILABLE_PATH}RequestHeaders`,
    operationId: "ApplicationGateways_ListAvailableRequestHeaders",
  },
  {
    method: "GET",
    path: `${AVAILABLE_PATH}ResponseHeaders`,
    operationId: "ApplicationGateways_ListAvailableResponseHeaders",
  },
  {
    method: "GET",
    path: `${AVAILABLE_PATH}ServerVariables`,
    operationId: "ApplicationGateways_ListAvailableServerVariables",
  },
  {
    method: "GET",
    path: SSL_OPTIONS_PATH,
    operationId: "ApplicationGateways_ListAvailableSslOptions",
  },
  {
    method: "GET",
    path: PREDEFINED_PATH,
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  {
    method: "GET",
    path: `${PREDEFINED_PATH}/{predefinedPolicyName}`,
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
  },
  {
    method: "GET",
    path: `${AVAILABLE_PATH}WafRuleSets`,
    operationId: "ApplicationGateways_ListAvailableWafRuleSets",
  },
  {
    method: "GET",
    path: `${BASE_PATH}${NETWORK}/applicationGateways`,
    operationId: "ApplicationGateways_ListAll",
  },
  {
    method: "GET",
    path: GATEWAYS_PATH,
    operationId: "ApplicationGateways_List",
  },
  {
    method: "DELETE",
    path: GATEWAY_PATH,
    operationId: "ApplicationGateways_Delete",
  },
  {
    method: "GET",
    path: GATEWAY_PATH,
    operationId: "ApplicationGateways_Get",
  },
  {
    method: "PATCH",
    path: GATEWAY_PATH,
    operationId: "ApplicationGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: GATEWAY_PATH,
    operationId: "ApplicationGateways_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/backendhealth`,
    operationId: "ApplicationGateways_BackendHealth",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/getBackendHealthOnDemand`,
    operationId: "ApplicationGateways_BackendHealthOnDemand",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/start`,
    operationId: "ApplicationGateways_Start",
  },
  {
    method: "POST",
    path: `${GATEWAY_PATH}/stop`,
    operationId: "ApplicationGateways_Stop",
  },
];

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("\u0000")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(() => resolve(), ms);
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

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for the Azure Application Gateway management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, getAccessToken: () => token });
 * const gateway = await client.get("rg1", "appgw");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headerValues: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.getAccessToken;
    this.headerValues = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve a subscription id from the argument or the client default. */
  subscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("Missing required subscription id");
    }
    return value;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../applicationGatewayAvailableRequestHeaders` */
  listAvailableRequestHeaders(subscriptionId?: string, options: RequestOptions = {}): Promise<string[]> {
    return this.call<string[]>("GET", `${AVAILABLE_PATH}RequestHeaders`, {
      ...options,
      pathParams: { subscriptionId: this.subscription(subscriptionId) },
    });
  }

  /** `GET .../applicationGatewayAvailableResponseHeaders` */
  listAvailableResponseHeaders(subscriptionId?: string, options: RequestOptions = {}): Promise<string[]> {
    return this.call<string[]>("GET", `${AVAILABLE_PATH}ResponseHeaders`, {
      ...options,
      pathParams: { subscriptionId: this.subscription(subscriptionId) },
    });
  }

  /** `GET .../applicationGatewayAvailableServerVariables` */
  listAvailableServerVariables(subscriptionId?: string, options: RequestOptions = {}): Promise<string[]> {
    return this.call<string[]>("GET", `${AVAILABLE_PATH}ServerVariables`, {
      ...options,
      pathParams: { subscriptionId: this.subscription(subscriptionId) },
    });
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default` */
  listAvailableSslOptions(subscriptionId?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", SSL_OPTIONS_PATH, {
      ...options,
      pathParams: { subscriptionId: this.subscription(subscriptionId) },
    });
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies` */
  listAvailableSslPredefinedPolicies(subscriptionId?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", PREDEFINED_PATH, {
      ...options,
      pathParams: { subscriptionId: this.subscription(subscriptionId) },
    });
  }

  /** `GET .../predefinedPolicies/{predefinedPolicyName}` */
  getSslPredefinedPolicy(
    predefinedPolicyName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", `${PREDEFINED_PATH}/{predefinedPolicyName}`, {
      ...options,
      pathParams: { subscriptionId: this.subscription(subscriptionId), predefinedPolicyName },
    });
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` */
  listAvailableWafRuleSets(subscriptionId?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", `${AVAILABLE_PATH}WafRuleSets`, {
      ...options,
      pathParams: { subscriptionId: this.subscription(subscriptionId) },
    });
  }

  /** `GET /subscriptions/{subscriptionId}/.../applicationGateways` */
  listAll(subscriptionId?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", `${BASE_PATH}${NETWORK}/applicationGateways`, {
      ...options,
      pathParams: { subscriptionId: this.subscription(subscriptionId) },
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../applicationGateways` */
  list(resourceGroupName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", GATEWAYS_PATH, {
      ...options,
      pathParams: { subscriptionId: this.subscription(subscriptionId), resourceGroupName },
    });
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` */
  deleteApplicationGateway(
    resourceGroupName: string,
    applicationGatewayName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("DELETE", GATEWAY_PATH, {
      ...options,
      pathParams: {
        subscriptionId: this.subscription(subscriptionId),
        resourceGroupName,
        applicationGatewayName,
      },
    });
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` */
  get(
    resourceGroupName: string,
    applicationGatewayName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", GATEWAY_PATH, {
      ...options,
      pathParams: {
        subscriptionId: this.subscription(subscriptionId),
        resourceGroupName,
        applicationGatewayName,
      },
    });
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` */
  updateTags(
    resourceGroupName: string,
    applicationGatewayName: string,
    body: TagsObject,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("PATCH", GATEWAY_PATH, {
      ...options,
      body,
      pathParams: {
        subscriptionId: this.subscription(subscriptionId),
        resourceGroupName,
        applicationGatewayName,
      },
    });
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` */
  createOrUpdate(
    resourceGroupName: string,
    applicationGatewayName: string,
    body: JsonObject,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", GATEWAY_PATH, {
      ...options,
      body,
      pathParams: {
        subscriptionId: this.subscription(subscriptionId),
        resourceGroupName,
        applicationGatewayName,
      },
    });
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` */
  backendHealth(
    resourceGroupName: string,
    applicationGatewayName: string,
    expand?: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", `${GATEWAY_PATH}/backendhealth`, {
      ...options,
      query: { $expand: expand },
      pathParams: {
        subscriptionId: this.subscription(subscriptionId),
        resourceGroupName,
        applicationGatewayName,
      },
    });
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand` */
  backendHealthOnDemand(
    resourceGroupName: string,
    applicationGatewayName: string,
    body: JsonObject,
    expand?: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", `${GATEWAY_PATH}/getBackendHealthOnDemand`, {
      ...options,
      body,
      query: { $expand: expand },
      pathParams: {
        subscriptionId: this.subscription(subscriptionId),
        resourceGroupName,
        applicationGatewayName,
      },
    });
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` */
  start(
    resourceGroupName: string,
    applicationGatewayName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("POST", `${GATEWAY_PATH}/start`, {
      ...options,
      pathParams: {
        subscriptionId: this.subscription(subscriptionId),
        resourceGroupName,
        applicationGatewayName,
      },
    });
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` */
  stop(
    resourceGroupName: string,
    applicationGatewayName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("POST", `${GATEWAY_PATH}/stop`, {
      ...options,
      pathParams: {
        subscriptionId: this.subscription(subscriptionId),
        resourceGroupName,
        applicationGatewayName,
      },
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider) {
      return this.tokenProvider();
    }
    return this.accessToken;
  }

  private async call<T>(method: string, pathTemplate: string, opts: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, opts.pathParams ?? {}, {
      ...opts.query,
      "api-version": opts.apiVersion ?? this.apiVersion,
    });
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headerValues)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
