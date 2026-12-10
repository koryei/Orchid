/**
 * Zero-dependency TypeScript SDK for the Azure Policy Definitions management API
 * (`apisguru-apis-azure.com-resources-policydefinitions-2019-09-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Policy Definitions OpenAPI document. */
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

/** The definition of a parameter that can be provided to the policy. */
export interface ParameterDefinitionsValue {
  readonly allowedValues?: readonly unknown[];
  readonly defaultValue?: unknown;
  readonly metadata?: {
    readonly description?: string;
    readonly displayName?: string;
  };
  readonly type?: "String" | "Array" | "Object" | "Boolean" | "Integer" | "Float" | "DateTime";
}

/** Parameter definitions keyed by parameter name. */
export type ParameterDefinitions = Record<string, ParameterDefinitionsValue>;

/** The policy definition properties. */
export interface PolicyDefinitionProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly metadata?: Record<string, unknown>;
  readonly mode?: string;
  readonly parameters?: ParameterDefinitions;
  readonly policyRule?: Record<string, unknown>;
  readonly policyType?: "NotSpecified" | "BuiltIn" | "Custom" | "Static";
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

/** Error additional information. */
export interface ErrorAdditionalInfo {
  readonly info?: Record<string, unknown>;
  readonly type?: string;
}

/** The resource management error response. */
export interface ErrorResponse {
  readonly additionalInfo?: readonly ErrorAdditionalInfo[];
  readonly code?: string;
  readonly details?: readonly ErrorResponse[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from a policy operation. */
export interface CloudError {
  readonly error?: ErrorResponse;
}

/** Constructor options for {@link PolicyDefinitionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-09-01`. */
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
const DEFAULT_API_VERSION = "2019-09-01";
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
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || value.includes("/")) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Policy Definitions management API.
 *
 * @example
 * const client = new PolicyDefinitionsClient({ token: process.env.AZURE_TOKEN });
 * const builtIn = await client.listBuiltInPolicyDefinitions();
 */
export class PolicyDefinitionsClient {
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

  /** `GET /providers/Microsoft.Authorization/policyDefinitions` - all built-in policy definitions. */
  async listBuiltInPolicyDefinitions(options: RequestOptions = {}): Promise<PolicyDefinitionListResult> {
    return this.send<PolicyDefinitionListResult>("GET", "/providers/Microsoft.Authorization/policyDefinitions", {
      signal: options.signal,
    });
  }

  /** `GET /providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async getBuiltInPolicyDefinition(
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    const path = fillPath("/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}", {
      policyDefinitionName,
    });
    return this.send<PolicyDefinition>("GET", path, { signal: options.signal });
  }

  /** `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions`. */
  async listPolicyDefinitionsByManagementGroup(
    managementGroupId: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions",
      { managementGroupId }
    );
    return this.send<PolicyDefinitionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async deletePolicyDefinitionAtManagementGroup(
    managementGroupId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      { managementGroupId, policyDefinitionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async getPolicyDefinitionAtManagementGroup(
    managementGroupId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      { managementGroupId, policyDefinitionName }
    );
    return this.send<PolicyDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async createOrUpdatePolicyDefinitionAtManagementGroup(
    managementGroupId: string,
    policyDefinitionName: string,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      { managementGroupId, policyDefinitionName }
    );
    return this.send<PolicyDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions`. */
  async listPolicyDefinitions(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinitionListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions", {
      subscriptionId,
    });
    return this.send<PolicyDefinitionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async deletePolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      { subscriptionId, policyDefinitionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async getPolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      { subscriptionId, policyDefinitionName }
    );
    return this.send<PolicyDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}`. */
  async createOrUpdatePolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      { subscriptionId, policyDefinitionName }
    );
    return this.send<PolicyDefinition>("PUT", path, { body, signal: options.signal });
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

/** Convenience factory mirroring `new PolicyDefinitionsClient(options)`. */
export function createClient(options: ClientOptions = {}): PolicyDefinitionsClient {
  return new PolicyDefinitionsClient(options);
}
