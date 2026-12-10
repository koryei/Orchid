/**
 * Zero-dependency TypeScript SDK for the Azure Policy Definitions API
 * (`apisguru-apis-azure.com-resources-policydefinitions-2019-06-01-swagger`).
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

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** The type of a policy definition. */
export type PolicyType = "NotSpecified" | "BuiltIn" | "Custom";

/** The policy definition properties. */
export interface PolicyDefinitionProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly metadata?: Record<string, unknown>;
  readonly mode?: string;
  readonly parameters?: Record<string, unknown>;
  readonly policyRule?: Record<string, unknown>;
  readonly policyType?: PolicyType;
}

/** The policy definition resource. */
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
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Management group scoped parameters. */
export interface ManagementGroupParams {
  readonly managementGroupId: string;
}

/** Management group + policy definition scoped parameters. */
export interface ManagementGroupPolicyParams extends ManagementGroupParams {
  readonly policyDefinitionName: string;
}

/** Subscription + policy definition scoped parameters. */
export interface SubscriptionPolicyParams {
  readonly subscriptionId: string;
  readonly policyDefinitionName: string;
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

const BUILT_IN_BASE = "/providers/Microsoft.Authorization/policyDefinitions";
const MANAGEMENT_GROUP_BASE =
  "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Policy Definitions API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const builtIn = await client.policyDefinitionsListBuiltIn();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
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
      return sanitizePathParam(value);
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

  /** `GET /providers/Microsoft.Authorization/policyDefinitions` — list built-in policy definitions. */
  async policyDefinitionsListBuiltIn(options: RequestOptions = {}): Promise<PolicyDefinitionListResult> {
    return this.request<PolicyDefinitionListResult>("GET", BUILT_IN_BASE, {}, {}, options);
  }

  /** `GET /providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}` — get a built-in one. */
  async policyDefinitionsGetBuiltIn(
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "GET",
      `${BUILT_IN_BASE}/{policyDefinitionName}`,
      { policyDefinitionName },
      {},
      options
    );
  }

  /** `GET .../managementgroups/{managementGroupId}/.../policyDefinitions` — list in a management group. */
  async policyDefinitionsListByManagementGroup(
    params: ManagementGroupParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    return this.request<PolicyDefinitionListResult>(
      "GET",
      MANAGEMENT_GROUP_BASE,
      { managementGroupId: params.managementGroupId },
      {},
      options
    );
  }

  /** `DELETE .../managementgroups/{id}/.../policyDefinitions/{name}` — delete at management group. */
  async policyDefinitionsDeleteAtManagementGroup(
    params: ManagementGroupPolicyParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `${MANAGEMENT_GROUP_BASE}/{policyDefinitionName}`, this.mgPath(params), {}, options);
  }

  /** `GET .../managementgroups/{id}/.../policyDefinitions/{name}` — get at management group. */
  async policyDefinitionsGetAtManagementGroup(
    params: ManagementGroupPolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "GET",
      `${MANAGEMENT_GROUP_BASE}/{policyDefinitionName}`,
      this.mgPath(params),
      {},
      options
    );
  }

  /** `PUT .../managementgroups/{id}/.../policyDefinitions/{name}` — create or update at management group. */
  async policyDefinitionsCreateOrUpdateAtManagementGroup(
    params: ManagementGroupPolicyParams,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "PUT",
      `${MANAGEMENT_GROUP_BASE}/{policyDefinitionName}`,
      this.mgPath(params),
      {},
      options,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions` — list. */
  async policyDefinitionsList(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    return this.request<PolicyDefinitionListResult>("GET", SUBSCRIPTION_BASE, { subscriptionId }, {}, options);
  }

  /** `DELETE .../subscriptions/{id}/.../policyDefinitions/{name}` — delete in a subscription. */
  async policyDefinitionsDelete(params: SubscriptionPolicyParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `${SUBSCRIPTION_BASE}/{policyDefinitionName}`, this.subPath(params), {}, options);
  }

  /** `GET .../subscriptions/{id}/.../policyDefinitions/{name}` — get in a subscription. */
  async policyDefinitionsGet(
    params: SubscriptionPolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "GET",
      `${SUBSCRIPTION_BASE}/{policyDefinitionName}`,
      this.subPath(params),
      {},
      options
    );
  }

  /** `PUT .../subscriptions/{id}/.../policyDefinitions/{name}` — create or update in a subscription. */
  async policyDefinitionsCreateOrUpdate(
    params: SubscriptionPolicyParams,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "PUT",
      `${SUBSCRIPTION_BASE}/{policyDefinitionName}`,
      this.subPath(params),
      {},
      options,
      body
    );
  }

  private mgPath(params: ManagementGroupPolicyParams): Record<string, PathValue> {
    return { managementGroupId: params.managementGroupId, policyDefinitionName: params.policyDefinitionName };
  }

  private subPath(params: SubscriptionPolicyParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, policyDefinitionName: params.policyDefinitionName };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
