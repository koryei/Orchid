/**
 * Zero-dependency TypeScript SDK for the Azure Policy Assignments API
 * (`apisguru-apis-azure.com-resources-policyassignments-2018-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Policy Assignments OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_ListForResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_ListForResource",
  },
  { method: "DELETE", path: "/{policyAssignmentId}", operationId: "PolicyAssignments_DeleteById" },
  { method: "GET", path: "/{policyAssignmentId}", operationId: "PolicyAssignments_GetById" },
  { method: "PUT", path: "/{policyAssignmentId}", operationId: "PolicyAssignments_CreateById" },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    operationId: "PolicyAssignments_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    operationId: "PolicyAssignments_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    operationId: "PolicyAssignments_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Identity for the policy assignment resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned" | "None";
}

/** The policy sku. Optional and obsolete. */
export interface PolicySku {
  readonly name: string;
  readonly tier?: string;
}

/** The policy assignment properties. */
export interface PolicyAssignmentProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly notScopes?: readonly string[];
  readonly parameters?: Readonly<Record<string, unknown>>;
  readonly policyDefinitionId?: string;
  readonly scope?: string;
}

/** The policy assignment. */
export interface PolicyAssignment {
  readonly id?: string;
  readonly identity?: Identity;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PolicyAssignmentProperties;
  readonly sku?: PolicySku;
  readonly type?: string;
}

/** List of policy assignments. */
export interface PolicyAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly PolicyAssignment[];
}

/** Azure Resource Manager error payload. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpStatus?: string;
}

/** Optional `$filter` accepted by the list operations. */
export interface ListParams {
  readonly filter?: string;
}

/** Constructor options for {@link PolicyClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-05-01`. */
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
const DEFAULT_API_VERSION = "2018-05-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set([
  "policyAssignmentId",
  "scope",
  "parentResourcePath",
  "resourceType",
]);
const EMPTY_ALLOWED_PARAMS: ReadonlySet<string> = new Set(["parentResourcePath"]);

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

function encodePathLike(key: string, value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    if (EMPTY_ALLOWED_PARAMS.has(key)) {
      return "";
    }
    throw new Error(`Missing path parameter: ${key}`);
  }
  return segments.join("/");
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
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
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value.length === 0 && EMPTY_ALLOWED_PARAMS.has(key)) {
      return "";
    }
    if (value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodePathLike(key, value) : encodeSegment(key, value);
  });
  const normalized = filled.startsWith("/") ? filled : `/${filled}`;
  return normalized.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Policy Assignments management API.
 *
 * @example
 * const client = new PolicyClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listPolicyAssignments(subscriptionId, { filter: "atScope()" });
 */
export class PolicyClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments`. */
  async listPolicyAssignments(
    subscriptionId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      { subscriptionId }
    );
    return this.send<PolicyAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments`. */
  async listPolicyAssignmentsForResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      { subscriptionId, resourceGroupName }
    );
    return this.send<PolicyAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments`. */
  async listPolicyAssignmentsForResource(
    params: {
      readonly subscriptionId: string;
      readonly resourceGroupName: string;
      readonly resourceProviderNamespace: string;
      readonly parentResourcePath: string;
      readonly resourceType: string;
      readonly resourceName: string;
      readonly filter?: string;
    },
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        resourceProviderNamespace: params.resourceProviderNamespace,
        parentResourcePath: params.parentResourcePath,
        resourceType: params.resourceType,
        resourceName: params.resourceName,
      }
    );
    return this.send<PolicyAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /{policyAssignmentId}` - deletes a policy assignment by its full ID. */
  async deletePolicyAssignmentById(
    policyAssignmentId: string,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment | undefined> {
    const path = fillPath("/{policyAssignmentId}", { policyAssignmentId });
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return result.data as PolicyAssignment | undefined;
  }

  /** `GET /{policyAssignmentId}` - retrieves a policy assignment by its full ID. */
  async getPolicyAssignmentById(
    policyAssignmentId: string,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath("/{policyAssignmentId}", { policyAssignmentId });
    return this.send<PolicyAssignment>("GET", path, { signal: options.signal });
  }

  /** `PUT /{policyAssignmentId}` - creates or updates a policy assignment by its full ID. */
  async createPolicyAssignmentById(
    policyAssignmentId: string,
    body: PolicyAssignment,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath("/{policyAssignmentId}", { policyAssignmentId });
    return this.send<PolicyAssignment>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async deletePolicyAssignment(
    scope: string,
    policyAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment | undefined> {
    const path = fillPath(
      "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      { scope, policyAssignmentName }
    );
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return result.data as PolicyAssignment | undefined;
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async getPolicyAssignment(
    scope: string,
    policyAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath(
      "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      { scope, policyAssignmentName }
    );
    return this.send<PolicyAssignment>("GET", path, { signal: options.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async createPolicyAssignment(
    scope: string,
    policyAssignmentName: string,
    body: PolicyAssignment,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath(
      "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      { scope, policyAssignmentName }
    );
    return this.send<PolicyAssignment>("PUT", path, { body, signal: options.signal });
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

/** Convenience factory mirroring `new PolicyClient(options)`. */
export function createClient(options: ClientOptions = {}): PolicyClient {
  return new PolicyClient(options);
}
