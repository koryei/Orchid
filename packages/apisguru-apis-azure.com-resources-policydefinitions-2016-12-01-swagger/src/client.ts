/**
 * Zero-dependency TypeScript SDK for the Azure Policy Definitions API
 * (`apisguru-apis-azure.com-resources-policydefinitions-2016-12-01-swagger`).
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

/** The policy definition properties. */
export interface PolicyDefinitionProperties {
  /** The policy definition description. */
  description?: string;
  /** The display name of the policy definition. */
  displayName?: string;
  /** The policy definition metadata. */
  metadata?: Record<string, unknown>;
  /** The policy definition mode (`NotSpecified`, `Indexed` or `All`). */
  mode?: string;
  /** Required if a parameter is used in policy rule. */
  parameters?: Record<string, unknown>;
  /** The policy rule. */
  policyRule?: Record<string, unknown>;
  /** The type of policy definition (`NotSpecified`, `BuiltIn` or `Custom`). */
  policyType?: string;
}

/** The policy definition. */
export interface PolicyDefinition {
  readonly id?: string;
  readonly name?: string;
  properties?: PolicyDefinitionProperties;
}

/** List of policy definitions. */
export interface PolicyDefinitionListResult {
  /** The URL to use for getting the next set of results. */
  nextLink?: string;
  /** An array of policy definitions. */
  value?: PolicyDefinition[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-12-01`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the Azure Policy Definitions API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: "..." });
 * const builtIn = await client.listBuiltInPolicyDefinitions();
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

  /** `GET /providers/Microsoft.Authorization/policyDefinitions` — all built-in policy definitions. */
  async listBuiltInPolicyDefinitions(
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    return this.request<PolicyDefinitionListResult>(
      "GET",
      "/providers/Microsoft.Authorization/policyDefinitions",
      options
    );
  }

  /** `GET /providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async getBuiltInPolicyDefinition(
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "GET",
      `/providers/Microsoft.Authorization/policyDefinitions/${segment(policyDefinitionName)}`,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions`. */
  async listPolicyDefinitionsByManagementGroup(
    managementGroupId: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    return this.request<PolicyDefinitionListResult>(
      "GET",
      `${managementGroupScope(managementGroupId)}/policyDefinitions`,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async deletePolicyDefinitionAtManagementGroup(
    managementGroupId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${managementGroupScope(managementGroupId)}/policyDefinitions/${segment(policyDefinitionName)}`,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async getPolicyDefinitionAtManagementGroup(
    managementGroupId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "GET",
      `${managementGroupScope(managementGroupId)}/policyDefinitions/${segment(policyDefinitionName)}`,
      options
    );
  }

  /** `PUT /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async createOrUpdatePolicyDefinitionAtManagementGroup(
    managementGroupId: string,
    policyDefinitionName: string,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "PUT",
      `${managementGroupScope(managementGroupId)}/policyDefinitions/${segment(policyDefinitionName)}`,
      options,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions`. */
  async listPolicyDefinitions(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    return this.request<PolicyDefinitionListResult>(
      "GET",
      `${subscriptionScope(subscriptionId)}/policyDefinitions`,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async deletePolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${subscriptionScope(subscriptionId)}/policyDefinitions/${segment(policyDefinitionName)}`,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async getPolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "GET",
      `${subscriptionScope(subscriptionId)}/policyDefinitions/${segment(policyDefinitionName)}`,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async createOrUpdatePolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.request<PolicyDefinition>(
      "PUT",
      `${subscriptionScope(subscriptionId)}/policyDefinitions/${segment(policyDefinitionName)}`,
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(this.accessToken)}`);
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

function managementGroupScope(managementGroupId: string): string {
  return `/providers/Microsoft.Management/managementgroups/${segment(managementGroupId)}/providers/Microsoft.Authorization`;
}

function subscriptionScope(subscriptionId: string): string {
  return `/subscriptions/${segment(subscriptionId)}/providers/Microsoft.Authorization`;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
