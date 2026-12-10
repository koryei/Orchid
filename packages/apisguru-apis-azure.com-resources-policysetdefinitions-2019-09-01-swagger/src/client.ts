/**
 * Zero-dependency TypeScript SDK for the Azure Policy Set Definitions API
 * (`apisguru-apis-azure.com-resources-policysetdefinitions-2019-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const MG = "/providers/Microsoft.Management/managementgroups/{managementGroupId}";
const SUB = "/subscriptions/{subscriptionId}";
const AUTHZ = "/providers/Microsoft.Authorization/policySetDefinitions";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: AUTHZ, operationId: "PolicySetDefinitions_ListBuiltIn" },
  { method: "GET", path: `${AUTHZ}/{policySetDefinitionName}`, operationId: "PolicySetDefinitions_GetBuiltIn" },
  { method: "GET", path: `${MG}${AUTHZ}`, operationId: "PolicySetDefinitions_ListByManagementGroup" },
  {
    method: "DELETE",
    path: `${MG}${AUTHZ}/{policySetDefinitionName}`,
    operationId: "PolicySetDefinitions_DeleteAtManagementGroup",
  },
  {
    method: "GET",
    path: `${MG}${AUTHZ}/{policySetDefinitionName}`,
    operationId: "PolicySetDefinitions_GetAtManagementGroup",
  },
  {
    method: "PUT",
    path: `${MG}${AUTHZ}/{policySetDefinitionName}`,
    operationId: "PolicySetDefinitions_CreateOrUpdateAtManagementGroup",
  },
  { method: "GET", path: `${SUB}${AUTHZ}`, operationId: "PolicySetDefinitions_List" },
  {
    method: "DELETE",
    path: `${SUB}${AUTHZ}/{policySetDefinitionName}`,
    operationId: "PolicySetDefinitions_Delete",
  },
  { method: "GET", path: `${SUB}${AUTHZ}/{policySetDefinitionName}`, operationId: "PolicySetDefinitions_Get" },
  {
    method: "PUT",
    path: `${SUB}${AUTHZ}/{policySetDefinitionName}`,
    operationId: "PolicySetDefinitions_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** The type of policy definition. */
export type PolicyType = "NotSpecified" | "BuiltIn" | "Custom" | "Static";

/** The policy definition reference. */
export interface PolicyDefinitionReference {
  /** The ID of the policy definition or policy set definition. */
  readonly policyDefinitionId: string;
  /** A unique id (within the policy set definition) for this reference. */
  readonly policyDefinitionReferenceId?: string;
  /** The parameter values for the policy rule, keyed by parameter name. */
  readonly parameters?: Record<string, { readonly value?: unknown }>;
  /** The names of the groups this policy definition reference belongs to. */
  readonly groupNames?: readonly string[];
}

/** The policy definition group. */
export interface PolicyDefinitionGroup {
  /** The name of the group. */
  readonly name: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly category?: string;
  /** A resource ID of a resource that contains additional metadata about the group. */
  readonly additionalMetadataId?: string;
}

/** The policy set definition properties. */
export interface PolicySetDefinitionProperties {
  readonly policyType?: PolicyType;
  readonly displayName?: string;
  readonly description?: string;
  /** Open ended metadata, typically a collection of key value pairs. */
  readonly metadata?: Record<string, unknown>;
  /** The parameter definitions used in the policy set. */
  readonly parameters?: Record<string, unknown>;
  /** Groups of policy definition references within the policy set definition. */
  readonly policyDefinitionGroups?: readonly PolicyDefinitionGroup[];
  /** An array of policy definition references. */
  readonly policyDefinitions: readonly PolicyDefinitionReference[];
}

/** The policy set definition resource. */
export interface PolicySetDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PolicySetDefinitionProperties;
}

/** List of policy set definitions. */
export interface PolicySetDefinitionListResult {
  readonly value?: readonly PolicySetDefinition[];
  /** The URL to use for getting the next set of results. */
  readonly nextLink?: string;
}

/** The resource management error response body. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly unknown[];
  readonly additionalInfo?: readonly unknown[];
}

/** An error response from a policy operation. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link PolicySetDefinitionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `api-version` query parameter (default `2019-09-01`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization`. */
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
  readonly signal?: AbortSignal;
  /** Overrides the client `apiVersion` for this call. */
  readonly apiVersion?: string;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }

  /** Error code reported by the Azure resource manager, when present. */
  get code(): string | undefined {
    const error = (this.body as CloudError | undefined)?.error;
    return typeof error?.code === "string" ? error.code : undefined;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure Policy Set Definitions API.
 *
 * @example
 * const client = new PolicySetDefinitionsClient({ accessToken: process.env.AZURE_TOKEN });
 * const builtIn = await client.listBuiltInPolicySetDefinitions();
 */
export class PolicySetDefinitionsClient {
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
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, apiVersion?: string): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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
    url.searchParams.set("api-version", apiVersion ?? this.apiVersion);
    return url;
  }

  /** `GET` on the built-in policy set definitions collection. */
  listBuiltInPolicySetDefinitions(options: RequestOptions = {}): Promise<PolicySetDefinitionListResult> {
    return this.request("GET", SDK_ENDPOINTS[0]?.path ?? AUTHZ, {}, options);
  }

  /** `GET` one built-in policy set definition by name. */
  getBuiltInPolicySetDefinition(
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request("GET", `${AUTHZ}/{policySetDefinitionName}`, { policySetDefinitionName }, options);
  }

  /** `GET` the policy set definitions of a management group. */
  listByManagementGroup(
    managementGroupId: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinitionListResult> {
    return this.request("GET", `${MG}${AUTHZ}`, { managementGroupId }, options);
  }

  /** `DELETE` a policy set definition in a management group. */
  async deleteAtManagementGroup(
    managementGroupId: string,
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("DELETE", `${MG}${AUTHZ}/{policySetDefinitionName}`, {
      managementGroupId,
      policySetDefinitionName,
    }, options);
  }

  /** `GET` a policy set definition in a management group. */
  getAtManagementGroup(
    managementGroupId: string,
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request("GET", `${MG}${AUTHZ}/{policySetDefinitionName}`, {
      managementGroupId,
      policySetDefinitionName,
    }, options);
  }

  /** `PUT` (create or update) a policy set definition in a management group. */
  createOrUpdateAtManagementGroup(
    managementGroupId: string,
    policySetDefinitionName: string,
    body: PolicySetDefinition,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request(
      "PUT",
      `${MG}${AUTHZ}/{policySetDefinitionName}`,
      { managementGroupId, policySetDefinitionName },
      options,
      body
    );
  }

  /** `GET` the policy set definitions of a subscription. */
  listPolicySetDefinitions(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinitionListResult> {
    return this.request("GET", `${SUB}${AUTHZ}`, { subscriptionId }, options);
  }

  /** `DELETE` a policy set definition in a subscription. */
  async deletePolicySetDefinition(
    subscriptionId: string,
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("DELETE", `${SUB}${AUTHZ}/{policySetDefinitionName}`, {
      subscriptionId,
      policySetDefinitionName,
    }, options);
  }

  /** `GET` a policy set definition in a subscription. */
  getPolicySetDefinition(
    subscriptionId: string,
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request("GET", `${SUB}${AUTHZ}/{policySetDefinitionName}`, {
      subscriptionId,
      policySetDefinitionName,
    }, options);
  }

  /** `PUT` (create or update) a policy set definition in a subscription. */
  createOrUpdatePolicySetDefinition(
    subscriptionId: string,
    policySetDefinitionName: string,
    body: PolicySetDefinition,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    return this.request(
      "PUT",
      `${SUB}${AUTHZ}/{policySetDefinitionName}`,
      { subscriptionId, policySetDefinitionName },
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.apiVersion);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());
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

/** Convenience factory mirroring `new PolicySetDefinitionsClient(options)`. */
export function createClient(options: ClientOptions = {}): PolicySetDefinitionsClient {
  return new PolicySetDefinitionsClient(options);
}
