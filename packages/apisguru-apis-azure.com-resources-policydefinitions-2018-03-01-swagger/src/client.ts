/**
 * Zero-dependency TypeScript SDK for the Azure Policy Definitions Resource
 * Provider (`apisguru-apis-azure.com-resources-policydefinitions-2018-03-01-swagger`).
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
    path: "/providers/Microsoft.Authorization/policyDefinitions",
    operationId: "PolicyDefinitions_ListBuiltIn",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_GetBuiltIn",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions",
    operationId: "PolicyDefinitions_ListByManagementGroup",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_DeleteAtManagementGroup",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_GetAtManagementGroup",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_CreateOrUpdateAtManagementGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions",
    operationId: "PolicyDefinitions_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object of arbitrary depth (policy metadata / policy rule). */
export type JsonObject = { readonly [key: string]: JsonValue };

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** The policy definition mode. */
export type PolicyMode = "NotSpecified" | "Indexed" | "All";

/** The type of policy definition. */
export type PolicyType = "NotSpecified" | "BuiltIn" | "Custom";

/** The policy definition properties. */
export interface PolicyDefinitionProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly metadata?: JsonObject;
  readonly mode?: PolicyMode;
  readonly parameters?: JsonObject;
  readonly policyRule?: JsonObject;
  readonly policyType?: PolicyType;
}

/** The policy definition. */
export interface PolicyDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PolicyDefinitionProperties;
  readonly type?: string;
}

/** List of policy definitions. */
export interface PolicyDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly PolicyDefinition[];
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

/** Options accepted by the collection-level operations. */
export interface CollectionParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped collection operations. */
export interface SubscriptionCollectionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by management-group-scoped collection operations. */
export interface ManagementGroupCollectionParams {
  managementGroupId: string;
  apiVersion?: string;
}

/** Options accepted by subscription-scoped single-definition operations. */
export interface SubscriptionDefinitionParams {
  subscriptionId: string;
  policyDefinitionName: string;
  apiVersion?: string;
}

/** Options accepted by management-group-scoped single-definition operations. */
export interface ManagementGroupDefinitionParams {
  managementGroupId: string;
  policyDefinitionName: string;
  apiVersion?: string;
}

/** Options accepted by single-definition operations addressed by name only. */
export interface DefinitionNameParams {
  policyDefinitionName: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Policy Definitions Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const builtIns = await client.listBuiltInPolicyDefinitions();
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

  /** `GET /providers/Microsoft.Authorization/policyDefinitions` — list built-in policy definitions. */
  async listBuiltInPolicyDefinitions(
    params: CollectionParams = {},
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    return this.request<PolicyDefinitionListResult>(
      "GET",
      "/providers/Microsoft.Authorization/policyDefinitions",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}` — get a built-in definition. */
  async getBuiltInPolicyDefinition(
    params: DefinitionNameParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "GET",
      `/providers/Microsoft.Authorization/policyDefinitions/${encodeSegment(
        params.policyDefinitionName,
        "policyDefinitionName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions`. */
  async listPolicyDefinitionsByManagementGroup(
    params: ManagementGroupCollectionParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    return this.request<PolicyDefinitionListResult>(
      "GET",
      this.managementGroupPath(params.managementGroupId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managementgroups/{managementGroupId}/.../policyDefinitions/{policyDefinitionName}`. */
  async getPolicyDefinitionAtManagementGroup(
    params: ManagementGroupDefinitionParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "GET",
      this.managementGroupDefinitionPath(params.managementGroupId, params.policyDefinitionName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../managementgroups/{managementGroupId}/.../policyDefinitions/{policyDefinitionName}`. */
  async createOrUpdatePolicyDefinitionAtManagementGroup(
    params: ManagementGroupDefinitionParams,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "PUT",
      this.managementGroupDefinitionPath(params.managementGroupId, params.policyDefinitionName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../managementgroups/{managementGroupId}/.../policyDefinitions/{policyDefinitionName}`. */
  async deletePolicyDefinitionAtManagementGroup(
    params: ManagementGroupDefinitionParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition | undefined> {
    return this.request<PolicyDefinition | undefined>(
      "DELETE",
      this.managementGroupDefinitionPath(params.managementGroupId, params.policyDefinitionName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions`. */
  async listPolicyDefinitions(
    params: SubscriptionCollectionParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    return this.request<PolicyDefinitionListResult>(
      "GET",
      this.subscriptionPath(params.subscriptionId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/.../policyDefinitions/{policyDefinitionName}`. */
  async getPolicyDefinition(
    params: SubscriptionDefinitionParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "GET",
      this.subscriptionDefinitionPath(params.subscriptionId, params.policyDefinitionName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/.../policyDefinitions/{policyDefinitionName}`. */
  async createOrUpdatePolicyDefinition(
    params: SubscriptionDefinitionParams,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "PUT",
      this.subscriptionDefinitionPath(params.subscriptionId, params.policyDefinitionName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/.../policyDefinitions/{policyDefinitionName}`. */
  async deletePolicyDefinition(
    params: SubscriptionDefinitionParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition | undefined> {
    return this.request<PolicyDefinition | undefined>(
      "DELETE",
      this.subscriptionDefinitionPath(params.subscriptionId, params.policyDefinitionName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(
      subscriptionId,
      "subscriptionId"
    )}/providers/Microsoft.Authorization/policyDefinitions`;
  }

  private subscriptionDefinitionPath(subscriptionId: string, name: string): string {
    return `${this.subscriptionPath(
      subscriptionId
    )}/${encodeSegment(name, "policyDefinitionName")}`;
  }

  private managementGroupPath(managementGroupId: string): string {
    return `/providers/Microsoft.Management/managementgroups/${encodeSegment(
      managementGroupId,
      "managementGroupId"
    )}/providers/Microsoft.Authorization/policyDefinitions`;
  }

  private managementGroupDefinitionPath(managementGroupId: string, name: string): string {
    return `${this.managementGroupPath(
      managementGroupId
    )}/${encodeSegment(name, "policyDefinitionName")}`;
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
