/**
 * Zero-dependency TypeScript SDK for the Azure Policy Set Definitions management API
 * (`apisguru-apis-azure.com-resources-policysetdefinitions-2019-01-01-swagger`).
 *
 * Built-in and custom policy set definitions at provider, management group and
 * subscription scope, using only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the policySetDefinitions OpenAPI document. */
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

/** Metadata attached to a policy set definition. */
export type Metadata = Readonly<Record<string, unknown>>;

/** Free-form policy set definition parameters. */
export type ParameterDefinitions = Readonly<Record<string, unknown>>;

/** Reference to one policy definition inside a policy set definition. */
export interface PolicyDefinitionReference {
  /** Required if a parameter is used in the policy rule. */
  readonly parameters?: Metadata;
  /** The ID of the policy definition or policy set definition. */
  readonly policyDefinitionId?: string;
}

/** The policy set definition properties. */
export interface PolicySetDefinitionProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly metadata?: Metadata;
  readonly parameters?: ParameterDefinitions;
  readonly policyDefinitions: readonly PolicyDefinitionReference[];
  readonly policyType?: "NotSpecified" | "BuiltIn" | "Custom" | string;
}

/** The policy set definition. */
export interface PolicySetDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PolicySetDefinitionProperties;
  readonly type?: string;
}

/** List of policy set definitions. */
export interface PolicySetDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly PolicySetDefinition[];
}

/** Error response returned by Azure Resource Manager. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpStatus?: string;
}

/** Constructor options for {@link PolicySetDefinitionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-01-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2019-01-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  for (const part of value.split("/")) {
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Policy Set Definitions management API.
 *
 * @example
 * const client = new PolicySetDefinitionsClient({ token: process.env.AZURE_TOKEN });
 * const definitions = await client.listPolicySetDefinitions(subscriptionId);
 */
export class PolicySetDefinitionsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.Authorization/policySetDefinitions` - lists all built-in policy set definitions. */
  async listBuiltInPolicySetDefinitions(options: RequestOptions = {}): Promise<PolicySetDefinitionListResult> {
    return this.send<PolicySetDefinitionListResult>(
      "GET",
      "/providers/Microsoft.Authorization/policySetDefinitions",
      { signal: options.signal }
    );
  }

  /** `GET /providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async getBuiltInPolicySetDefinition(
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    const path = fillPath("/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}", {
      policySetDefinitionName,
    });
    return this.send<PolicySetDefinition>("GET", path, { signal: options.signal });
  }

  /** `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions`. */
  async listPolicySetDefinitionsByManagementGroup(
    managementGroupId: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinitionListResult> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions",
      { managementGroupId }
    );
    return this.send<PolicySetDefinitionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async deletePolicySetDefinitionAtManagementGroup(
    managementGroupId: string,
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      { managementGroupId, policySetDefinitionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async getPolicySetDefinitionAtManagementGroup(
    managementGroupId: string,
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      { managementGroupId, policySetDefinitionName }
    );
    return this.send<PolicySetDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async createOrUpdatePolicySetDefinitionAtManagementGroup(
    managementGroupId: string,
    policySetDefinitionName: string,
    body: PolicySetDefinition,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      { managementGroupId, policySetDefinitionName }
    );
    return this.send<PolicySetDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions`. */
  async listPolicySetDefinitions(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinitionListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions", {
      subscriptionId,
    });
    return this.send<PolicySetDefinitionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async deletePolicySetDefinition(
    subscriptionId: string,
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      { subscriptionId, policySetDefinitionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async getPolicySetDefinition(
    subscriptionId: string,
    policySetDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      { subscriptionId, policySetDefinitionName }
    );
    return this.send<PolicySetDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}`. */
  async createOrUpdatePolicySetDefinition(
    subscriptionId: string,
    policySetDefinitionName: string,
    body: PolicySetDefinition,
    options: RequestOptions = {}
  ): Promise<PolicySetDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      { subscriptionId, policySetDefinitionName }
    );
    return this.send<PolicySetDefinition>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
