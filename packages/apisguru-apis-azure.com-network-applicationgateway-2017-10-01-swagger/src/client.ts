/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway
 * Resource Provider (`apisguru-apis-azure.com-network-applicationgateway-2017-10-01-swagger`).
 *
 * Built only on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const GATEWAY = `${RG}/providers/Microsoft.Network/applicationGateways`;
const GATEWAY_NAME = `${GATEWAY}/{applicationGatewayName}`;
const SSL_OPTIONS = `${SUB}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SSL_OPTIONS, operationId: "ApplicationGateways_ListAvailableSslOptions" },
  {
    method: "GET",
    path: `${SSL_OPTIONS}/predefinedPolicies`,
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  {
    method: "GET",
    path: `${SSL_OPTIONS}/predefinedPolicies/{predefinedPolicyName}`,
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
  },
  {
    method: "GET",
    path: `${SUB}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`,
    operationId: "ApplicationGateways_ListAvailableWafRuleSets",
  },
  {
    method: "GET",
    path: `${SUB}/providers/Microsoft.Network/applicationGateways`,
    operationId: "ApplicationGateways_ListAll",
  },
  { method: "GET", path: GATEWAY, operationId: "ApplicationGateways_List" },
  { method: "DELETE", path: GATEWAY_NAME, operationId: "ApplicationGateways_Delete" },
  { method: "GET", path: GATEWAY_NAME, operationId: "ApplicationGateways_Get" },
  { method: "PATCH", path: GATEWAY_NAME, operationId: "ApplicationGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY_NAME, operationId: "ApplicationGateways_CreateOrUpdate" },
  { method: "POST", path: `${GATEWAY_NAME}/backendhealth`, operationId: "ApplicationGateways_BackendHealth" },
  { method: "POST", path: `${GATEWAY_NAME}/start`, operationId: "ApplicationGateways_Start" },
  { method: "POST", path: `${GATEWAY_NAME}/stop`, operationId: "ApplicationGateways_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sub-resource reference (`{ id }`) used throughout the ARM payloads. */
export interface SubResource {
  readonly id?: string;
}

/** Common ARM resource envelope. */
export interface ArmResource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** SKU of an application gateway. */
export interface ApplicationGatewaySku {
  readonly capacity?: number;
  readonly name?: string;
  readonly tier?: string;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Application gateway resource. */
export interface ApplicationGateway extends ArmResource {
  readonly etag?: string;
  readonly properties?: Record<string, unknown>;
  readonly sku?: ApplicationGatewaySku;
}

/** Paged list of application gateways. */
export interface ApplicationGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationGateway[];
}

/** Response of the available SSL options call. */
export interface ApplicationGatewayAvailableSslOptions extends ArmResource {
  readonly properties?: {
    readonly availableCipherSuites?: readonly string[];
    readonly availableProtocols?: readonly string[];
    readonly defaultPolicy?: string;
    readonly predefinedPolicies?: readonly SubResource[];
  };
}

/** One SSL predefined policy. */
export interface ApplicationGatewaySslPredefinedPolicy extends SubResource {
  readonly name?: string;
  readonly properties?: {
    readonly cipherSuites?: readonly string[];
    readonly minProtocolVersion?: string;
  };
}

/** Paged list of SSL predefined policies. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationGatewaySslPredefinedPolicy[];
}

/** Response of the available WAF rule sets call. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly {
    readonly name?: string;
    readonly properties?: Record<string, unknown>;
  }[];
}

/** Backend health of an application gateway. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly {
    readonly backendAddressPool?: SubResource;
    readonly backendHttpSettingsCollection?: readonly Record<string, unknown>[];
  }[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options shared by every operation that takes `subscriptionId`. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options of the operations scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options of the operations addressing a single application gateway. */
export interface GatewayParams extends ResourceGroupParams {
  applicationGatewayName: string;
}

/** Options of `ApplicationGateways_GetSslPredefinedPolicy`. */
export interface SslPredefinedPolicyParams extends SubscriptionParams {
  predefinedPolicyName: string;
}

/** Options of `ApplicationGateways_BackendHealth`. */
export interface BackendHealthParams extends GatewayParams {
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
const DEFAULT_API_VERSION = "2017-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_POLLS = 50;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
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

/**
 * Typed client for the Azure Network Application Gateway Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.listAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** `GET` the available SSL options of application gateways. */
  listAvailableSslOptions(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslOptions> {
    return this.request<ApplicationGatewayAvailableSslOptions>(
      "GET",
      `${SSL_OPTIONS}`.replace("{subscriptionId}", encodeSegment(params.subscriptionId, "subscriptionId")),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET` every SSL predefined policy. */
  listAvailableSslPredefinedPolicies(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    return this.request<ApplicationGatewayAvailableSslPredefinedPolicies>(
      "GET",
      `${SSL_OPTIONS}/predefinedPolicies`.replace(
        "{subscriptionId}",
        encodeSegment(params.subscriptionId, "subscriptionId")
      ),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET` a single SSL predefined policy by name. */
  getSslPredefinedPolicy(
    params: SslPredefinedPolicyParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    const path =
      `${SSL_OPTIONS}/predefinedPolicies/${encodeSegment(params.predefinedPolicyName, "predefinedPolicyName")}`.replace(
        "{subscriptionId}",
        encodeSegment(params.subscriptionId, "subscriptionId")
      );
    return this.request<ApplicationGatewaySslPredefinedPolicy>(
      "GET",
      path,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET` the available web application firewall rule sets. */
  listAvailableWafRuleSets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    return this.request<ApplicationGatewayAvailableWafRuleSetsResult>(
      "GET",
      `${SUB}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`.replace(
        "{subscriptionId}",
        encodeSegment(params.subscriptionId, "subscriptionId")
      ),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET` all application gateways in a subscription. */
  listAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      `${SUB}/providers/Microsoft.Network/applicationGateways`.replace(
        "{subscriptionId}",
        encodeSegment(params.subscriptionId, "subscriptionId")
      ),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET` all application gateways in a resource group. */
  list(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      this.collectionPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE` an application gateway. */
  delete(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("DELETE", this.itemPath(params), params.apiVersion, undefined, options);
  }

  /** `GET` one application gateway. */
  get(params: GatewayParams, options: RequestOptions = {}): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "GET",
      this.itemPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PATCH` the tags of an application gateway. */
  updateTags(
    params: GatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PATCH",
      this.itemPath(params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `PUT` (create or update) an application gateway. */
  createOrUpdate(
    params: GatewayParams,
    body: ApplicationGateway,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PUT",
      this.itemPath(params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `POST` the backend health probe of an application gateway. */
  backendHealth(
    params: BackendHealthParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealth> {
    return this.request<ApplicationGatewayBackendHealth>(
      "POST",
      `${this.itemPath(params)}/backendhealth`,
      params.apiVersion,
      undefined,
      options,
      params.expand === undefined ? undefined : { $expand: params.expand }
    );
  }

  /** `POST` to start an application gateway. */
  start(params: GatewayParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.itemPath(params)}/start`,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `POST` to stop an application gateway. */
  stop(params: GatewayParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.itemPath(params)}/stop`,
      params.apiVersion,
      undefined,
      options
    );
  }

  private collectionPath(params: ResourceGroupParams): string {
    return GATEWAY.replace("{subscriptionId}", encodeSegment(params.subscriptionId, "subscriptionId")).replace(
      "{resourceGroupName}",
      encodeSegment(params.resourceGroupName, "resourceGroupName")
    );
  }

  private itemPath(params: GatewayParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.applicationGatewayName, "applicationGatewayName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions,
    extraQuery?: Record<string, QueryValue>
  ): Promise<T> {
    const query: Record<string, QueryValue> = { "api-version": apiVersion ?? this.apiVersion, ...extraQuery };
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          if (response.status === 202) {
            return (await this.pollOperation(url, response, options)) as T;
          }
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

  private async pollOperation(
    url: URL,
    response: Response,
    options: RequestOptions
  ): Promise<unknown> {
    const asyncOperation = response.headers.get("Azure-AsyncOperation");
    const location = response.headers.get("Location");
    const target = asyncOperation ?? location;
    if (target === null || target.length === 0) {
      return undefined;
    }
    const pollUrl = new URL(target, url.origin);
    if (pollUrl.origin !== url.origin) {
      throw new Error("Poll URL origin mismatch (SSRF blocked)");
    }
    const headers = new Headers({ Accept: "application/json" });
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    let delay = this.baseDelayMs;
    for (let poll = 0; poll < MAX_POLLS; poll += 1) {
      await sleep(delay);
      const res = await this.fetchFn(pollUrl, { method: "GET", headers, signal: options.signal });
      const text = await res.text();
      if (!res.ok) {
        throw new ApiError(`HTTP ${res.status} while polling ${pollUrl.pathname}`, res.status, parseBody(text, false));
      }
      const payload = parseBody(text, true);
      if (payload === undefined) {
        return undefined;
      }
      const status =
        typeof payload === "object" && payload !== null && "status" in payload
          ? String((payload as { status: unknown }).status)
          : "";
      if (status === "Failed" || status === "Canceled") {
        throw new ApiError(`Operation ${status}`, res.status, payload);
      }
      if (status === "Succeeded") {
        return payload;
      }
      delay = Math.min(delay * 2, 1_000);
    }
    throw new Error(`Operation did not complete within ${MAX_POLLS} polls`);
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
