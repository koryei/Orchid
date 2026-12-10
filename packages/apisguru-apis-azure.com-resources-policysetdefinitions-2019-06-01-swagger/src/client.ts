/**
 * Zero-dependency TypeScript SDK for the Azure Policy Set Definitions client
 * (`apisguru-apis-azure.com-resources-policysetdefinitions-2019-06-01-swagger`).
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
    path: "/providers/Microsoft.Authorization/policySetDefinitions",
    operationId: "PolicySetDefinitions_ListBuiltIn",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
    operationId: "PolicySetDefinitions_GetBuiltIn",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions",
    operationId: "PolicySetDefinitions_ListByManagementGroup",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
    operationId: "PolicySetDefinitions_DeleteAtManagementGroup",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
    operationId: "PolicySetDefinitions_GetAtManagementGroup",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
    operationId: "PolicySetDefinitions_CreateOrUpdateAtManagementGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions",
    operationId: "PolicySetDefinitions_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
    operationId: "PolicySetDefinitions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
    operationId: "PolicySetDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
    operationId: "PolicySetDefinitions_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of policy definition. */
export type PolicyType = "NotSpecified" | "BuiltIn" | "Custom";

/** The policy definition reference. */
export interface PolicyDefinitionReference {
  /** Required if a parameter is used in policy rule. */
  readonly parameters?: Record<string, unknown>;
  /** The ID of the policy definition or policy set definition. */
  readonly policyDefinitionId?: string;
}

/** The policy set definition properties. */
export interface PolicySetDefinitionProperties {
  /** The policy set definition description. */
  readonly description?: string;
  /** The display name of the policy set definition. */
  readonly displayName?: string;
  /** The policy set definition metadata. */
  readonly metadata?: Record<string, unknown>;
  /** The policy set definition parameters that can be used in policy definition references. */
  readonly parameters?: Record<string, unknown>;
  /** An array of policy definition references. */
  readonly policyDefinitions: readonly PolicyDefinitionReference[];
  /** The type of policy definition. Possible values are NotSpecified, BuiltIn, and Custom. */
  readonly policyType?: PolicyType;
}

/** The policy set definition. */
export interface PolicySetDefinition {
  /** The ID of the policy set definition. */
  readonly id?: string;
  /** The name of the policy set definition. */
  readonly name?: string;
  readonly properties?: PolicySetDefinitionProperties;
  /** The type of the resource (Microsoft.Authorization/policySetDefinitions). */
  readonly type?: string;
}

/** List of policy set definitions. */
export interface PolicySetDefinitionListResult {
  /** The URL to use for getting the next set of results. */
  readonly nextLink?: string;
  /** An array of policy set definitions. */
  readonly value?: readonly PolicySetDefinition[];
}

/** Error response returned by Azure Resource Manager. */
export interface ErrorResponse {
  /** Error code. */
  readonly errorCode?: string;
  /** Error message indicating why the operation failed. */
  readonly errorMessage?: string;
  /** Http status code. */
  readonly httpStatus?: string;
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

/** Options accepted by the built-in list operation. */
export interface ListBuiltInParams {
  apiVersion?: string;
}

/** Options accepted by the built-in get operation. */
export interface GetBuiltInParams {
  policySetDefinitionName: string;
  apiVersion?: string;
}

/** Options accepted by the management group list operation. */
export interface ListByManagementGroupParams {
  managementGroupId: string;
  apiVersion?: string;
}

/** Options accepted by the management group item operations. */
export interface ManagementGroupItemParams {
  managementGroupId: string;
  policySetDefinitionName: string;
  apiVersion?: string;
}

/** Options accepted by the management group create-or-update operation. */
export interface CreateOrUpdateAtManagementGroupParams extends ManagementGroupItemParams {
  body: PolicySetDefinition;
}

/** Options accepted by the subscription list operation. */
export interface ListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the subscription item operations. */
export interface SubscriptionItemParams {
  subscriptionId: string;
  policySetDefinitionName: string;
  apiVersion?: string;
}

/** Options accepted by the subscription create-or-update operation. */
export interface CreateOrUpdateParams extends SubscriptionItemParams {
  body: PolicySetDefinition;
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const AUTHORIZATION_PREFIX = "/providers/Microsoft.Authorization/policySetDefinitions";
const MANAGEMENT_GROUP_PREFIX =
  "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions";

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
 * Typed client for the Azure Policy Set Definitions API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const list = await client.policySetDefinitionsListBuiltIn();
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
    if (ABSOLUTE_URL.test(relative.slice(1)) || relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked): path must be relative");
    }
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

  /** `GET /providers/Microsoft.Authorization/policySetDefinitions` — list built-in policy set definitions. */
  async policySetDefinitionsListBuiltIn(
    params: ListBuiltInParams = {},
    options: RequestOptions = {}
  ): Promise<PolicySetDefinitionListResult> {
    return this.request<PolicySetDefinitionListResult>(
      "GET",
      AUTHORIZATION_PREFIX,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async policySetDefinitionsGetBuiltIn(
    params: GetBuiltInParams,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request<PolicySetDefinition>(
      "GET",
      `${AUTHORIZATION_PREFIX}/${encodeSegment(params.policySetDefinitionName, "policySetDefinitionName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions`. */
  async policySetDefinitionsListByManagementGroup(
    params: ListByManagementGroupParams,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinitionListResult> {
    const path = MANAGEMENT_GROUP_PREFIX.replace(
      "{managementGroupId}",
      encodeSegment(params.managementGroupId, "managementGroupId")
    );
    return this.request<PolicySetDefinitionListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managementgroups/{managementGroupId}/.../policySetDefinitions/{policySetDefinitionName}`. */
  async policySetDefinitionsGetAtManagementGroup(
    params: ManagementGroupItemParams,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request<PolicySetDefinition>(
      "GET",
      this.managementGroupItemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../managementgroups/{managementGroupId}/.../policySetDefinitions/{policySetDefinitionName}`. */
  async policySetDefinitionsCreateOrUpdateAtManagementGroup(
    params: CreateOrUpdateAtManagementGroupParams,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request<PolicySetDefinition>(
      "PUT",
      this.managementGroupItemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../managementgroups/{managementGroupId}/.../policySetDefinitions/{policySetDefinitionName}`. */
  async policySetDefinitionsDeleteAtManagementGroup(
    params: ManagementGroupItemParams,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition | undefined> {
    return this.request<PolicySetDefinition | undefined>(
      "DELETE",
      this.managementGroupItemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions`. */
  async policySetDefinitionsList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinitionListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${AUTHORIZATION_PREFIX}`;
    return this.request<PolicySetDefinitionListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async policySetDefinitionsGet(
    params: SubscriptionItemParams,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request<PolicySetDefinition>(
      "GET",
      this.subscriptionItemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async policySetDefinitionsCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request<PolicySetDefinition>(
      "PUT",
      this.subscriptionItemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async policySetDefinitionsDelete(
    params: SubscriptionItemParams,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition | undefined> {
    return this.request<PolicySetDefinition | undefined>(
      "DELETE",
      this.subscriptionItemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private managementGroupItemPath(params: ManagementGroupItemParams): string {
    return (
      MANAGEMENT_GROUP_PREFIX.replace(
        "{managementGroupId}",
        encodeSegment(params.managementGroupId, "managementGroupId")
      ) + `/${encodeSegment(params.policySetDefinitionName, "policySetDefinitionName")}`
    );
  }

  private subscriptionItemPath(params: SubscriptionItemParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${AUTHORIZATION_PREFIX}` +
      `/${encodeSegment(params.policySetDefinitionName, "policySetDefinitionName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
