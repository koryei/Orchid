/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Groups API
 * (`apisguru-apis-azure.com-network-networksecuritygroup-2018-08-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
    operationId: "NetworkSecurityGroups_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
    operationId: "NetworkSecurityGroups_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
    operationId: "NetworkSecurityGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
    operationId: "NetworkSecurityGroups_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
    operationId: "NetworkSecurityGroups_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}",
    operationId: "NetworkSecurityGroups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules",
    operationId: "DefaultSecurityRules_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}",
    operationId: "DefaultSecurityRules_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules",
    operationId: "SecurityRules_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
    operationId: "SecurityRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
    operationId: "SecurityRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}",
    operationId: "SecurityRules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Decoded JSON object returned by the Azure Resource Manager. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version`, defaults to `2018-08-01`. */
  apiVersion?: string;
  /** Default subscription id used when a call omits one. */
  subscriptionId?: string;
  /** Bearer token sent as `Authorization` when provided. */
  accessToken?: string;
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

/** Common subscription-scoped parameters. */
export interface SubscriptionParams {
  subscriptionId?: string;
  apiVersion?: string;
}

/** Resource-group-scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Network-security-group-scoped parameters. */
export interface NetworkSecurityGroupParams extends ResourceGroupParams {
  networkSecurityGroupName: string;
  /** `$expand` query parameter for `NetworkSecurityGroups_Get`. */
  expand?: string;
}

/** Default-security-rule-scoped parameters. */
export interface DefaultSecurityRuleParams extends NetworkSecurityGroupParams {
  defaultSecurityRuleName: string;
}

/** Security-rule-scoped parameters. */
export interface SecurityRuleParams extends NetworkSecurityGroupParams {
  securityRuleName: string;
}

/** Parameters for `NetworkSecurityGroups_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends NetworkSecurityGroupParams {
  body: JsonObject;
}

/** Parameters for `NetworkSecurityGroups_UpdateTags`. */
export interface UpdateTagsParams extends NetworkSecurityGroupParams {
  tags: Record<string, string>;
}

/** Parameters for `SecurityRules_CreateOrUpdate`. */
export interface SecurityRuleUpsertParams extends SecurityRuleParams {
  body: JsonObject;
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
const DEFAULT_API_VERSION = "2018-08-01";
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

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Network Security Groups API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const groups = await client.networkSecurityGroupsListAll({});
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a known endpoint path, validating the origin. */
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private subscription(params: SubscriptionParams): string {
    const id = params.subscriptionId ?? this.subscriptionId;
    if (!id) {
      throw new Error("subscriptionId is required");
    }
    return encodeSegment(id);
  }

  private version(params: SubscriptionParams): string {
    return params.apiVersion ?? this.apiVersion;
  }

  private nsgPath(params: NetworkSecurityGroupParams): string {
    return `/subscriptions/${this.subscription(params)}/resourceGroups/${encodeSegment(
      params.resourceGroupName
    )}/providers/Microsoft.Network/networkSecurityGroups/${encodeSegment(params.networkSecurityGroupName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups` */
  async networkSecurityGroupsListAll(
    params: SubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const path = `/subscriptions/${this.subscription(params)}/providers/Microsoft.Network/networkSecurityGroups`;
    return this.requestJson("GET", path, { "api-version": this.version(params) }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups` */
  async networkSecurityGroupsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const path = `/subscriptions/${this.subscription(params)}/resourceGroups/${encodeSegment(
      params.resourceGroupName
    )}/providers/Microsoft.Network/networkSecurityGroups`;
    return this.requestJson("GET", path, { "api-version": this.version(params) }, undefined, options);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}` */
  async networkSecurityGroupsGet(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.requestJson(
      "GET",
      this.nsgPath(params),
      { "api-version": this.version(params), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../networkSecurityGroups/{networkSecurityGroupName}` */
  async networkSecurityGroupsCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.requestJson(
      "PUT",
      this.nsgPath(params),
      { "api-version": this.version(params) },
      params.body,
      options
    );
  }

  /** `PATCH .../networkSecurityGroups/{networkSecurityGroupName}` */
  async networkSecurityGroupsUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.requestJson(
      "PATCH",
      this.nsgPath(params),
      { "api-version": this.version(params) },
      { tags: params.tags },
      options
    );
  }

  /** `DELETE .../networkSecurityGroups/{networkSecurityGroupName}` */
  async networkSecurityGroupsDelete(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestRaw("DELETE", this.nsgPath(params), { "api-version": this.version(params) }, undefined, options);
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules` */
  async defaultSecurityRulesList(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.requestJson(
      "GET",
      `${this.nsgPath(params)}/defaultSecurityRules`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../defaultSecurityRules/{defaultSecurityRuleName}` */
  async defaultSecurityRulesGet(
    params: DefaultSecurityRuleParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.requestJson(
      "GET",
      `${this.nsgPath(params)}/defaultSecurityRules/${encodeSegment(params.defaultSecurityRuleName)}`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../networkSecurityGroups/{networkSecurityGroupName}/securityRules` */
  async securityRulesList(
    params: NetworkSecurityGroupParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.requestJson(
      "GET",
      `${this.nsgPath(params)}/securityRules`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../securityRules/{securityRuleName}` */
  async securityRulesGet(params: SecurityRuleParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson(
      "GET",
      `${this.nsgPath(params)}/securityRules/${encodeSegment(params.securityRuleName)}`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `PUT .../securityRules/{securityRuleName}` */
  async securityRulesCreateOrUpdate(
    params: SecurityRuleUpsertParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.requestJson(
      "PUT",
      `${this.nsgPath(params)}/securityRules/${encodeSegment(params.securityRuleName)}`,
      { "api-version": this.version(params) },
      params.body,
      options
    );
  }

  /** `DELETE .../securityRules/{securityRuleName}` */
  async securityRulesDelete(params: SecurityRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw(
      "DELETE",
      `${this.nsgPath(params)}/securityRules/${encodeSegment(params.securityRuleName)}`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  private async requestJson(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<JsonObject> {
    const text = await this.requestRaw(method, path, query, body, options);
    if (text.length === 0) {
      return {};
    }
    const parsed = parseBody(text, true);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as JsonObject;
    }
    return { value: parsed };
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<string> {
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          return text;
        }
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
