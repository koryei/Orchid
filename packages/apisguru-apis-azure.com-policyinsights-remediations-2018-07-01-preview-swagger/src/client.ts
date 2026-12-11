/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights Remediations API
 * (`apisguru-apis-azure.com-policyinsights-remediations-2018-07-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertPlainJson,
  assertSafeBaseUrl,
  assertSafeHeaderValue,
  assertSafePath,
  assertSafePathParam,
  assertSafeQueryValue,
  redactSecrets,
} from "./guard";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Remediations OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations",
    operationId: "Remediations_ListForManagementGroup",
  },
  {
    method: "DELETE",
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_DeleteAtManagementGroup",
  },
  {
    method: "GET",
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_GetAtManagementGroup",
  },
  {
    method: "PUT",
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_CreateOrUpdateAtManagementGroup",
  },
  {
    method: "POST",
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
    operationId: "Remediations_CancelAtManagementGroup",
  },
  {
    method: "POST",
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
    operationId: "Remediations_ListDeploymentsAtManagementGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations",
    operationId: "Remediations_ListForSubscription",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_DeleteAtSubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_GetAtSubscription",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_CreateOrUpdateAtSubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
    operationId: "Remediations_CancelAtSubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
    operationId: "Remediations_ListDeploymentsAtSubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations",
    operationId: "Remediations_ListForResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_DeleteAtResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_GetAtResourceGroup",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_CreateOrUpdateAtResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
    operationId: "Remediations_CancelAtResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
    operationId: "Remediations_ListDeploymentsAtResourceGroup",
  },
  {
    method: "GET",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations",
    operationId: "Remediations_ListForResource",
  },
  {
    method: "DELETE",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_DeleteAtResource",
  },
  {
    method: "GET",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_GetAtResource",
  },
  {
    method: "PUT",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
    operationId: "Remediations_CreateOrUpdateAtResource",
  },
  {
    method: "POST",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
    operationId: "Remediations_CancelAtResource",
  },
  {
    method: "POST",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
    operationId: "Remediations_ListDeploymentsAtResource",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Scenario specific error details. */
export interface TypedErrorInfo {
  readonly info?: unknown;
  readonly type?: string;
}

/** Error definition. */
export interface ErrorDefinition {
  readonly additionalInfo?: readonly TypedErrorInfo[];
  readonly code?: string;
  readonly details?: readonly ErrorDefinition[];
  readonly message?: string;
  readonly target?: string;
}

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorDefinition;
}

/** The filters that will be applied to determine which resources to remediate. */
export interface RemediationFilters {
  readonly locations?: readonly string[];
}

/** The deployment status summary for all deployments created by the remediation. */
export interface RemediationDeploymentSummary {
  readonly failedDeployments?: number;
  readonly successfulDeployments?: number;
  readonly totalDeployments?: number;
}

/** The remediation properties. */
export interface RemediationProperties {
  readonly createdOn?: string;
  readonly deploymentStatus?: RemediationDeploymentSummary;
  readonly filters?: RemediationFilters;
  readonly lastUpdatedOn?: string;
  readonly policyAssignmentId?: string;
  readonly policyDefinitionReferenceId?: string;
  readonly provisioningState?: string;
}

/** The remediation definition. */
export interface Remediation {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RemediationProperties;
  readonly type?: string;
}

/** List of remediations. */
export interface RemediationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Remediation[];
}

/** Details of a single deployment created by the remediation. */
export interface RemediationDeployment {
  readonly createdOn?: string;
  readonly deploymentId?: string;
  readonly error?: ErrorDefinition;
  readonly lastUpdatedOn?: string;
  readonly remediatedResourceId?: string;
  readonly resourceLocation?: string;
  readonly status?: string;
}

/** List of deployments for a remediation. */
export interface RemediationDeploymentsListResult {
  readonly nextLink?: string;
  readonly value?: readonly RemediationDeployment[];
}

/** Paging and filtering options shared by the list operations. */
export interface ListParams {
  /** Maximum number of records to return. */
  readonly top?: number;
  /** OData filter expression. */
  readonly filter?: string;
}

/** Constructor options for {@link RemediationsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-07-01-preview`. */
  apiVersion?: string;
  /** Namespace segment for management group paths (default `Microsoft.Management`). */
  managementGroupsNamespace?: string;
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
const DEFAULT_API_VERSION = "2018-07-01-preview";
const DEFAULT_MANAGEMENT_GROUPS_NAMESPACE = "Microsoft.Management";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["resourceId"]);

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeResourcePath(value: string): string {
  const checked = assertSafePathParam("resourceId", value);
  const segments: string[] = [];
  for (const part of checked.split("/")) {
    if (part.length === 0) {
      continue;
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error("Missing path parameter: resourceId");
  }
  return `/${segments.join("/")}`;
}

function encodeSegment(key: string, value: string): string {
  return encodeURIComponent(assertSafePathParam(key, value));
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(value) : encodeSegment(key, value);
  });
  return assertSafePath(filled.replace(/\/{2,}/g, "/"));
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
 * Typed client for the Azure Policy Insights Remediations management API.
 *
 * @example
 * const client = new RemediationsClient({ token: process.env.AZURE_TOKEN });
 * const remediations = await client.listForSubscription(subscriptionId);
 */
export class RemediationsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly managementGroupsNamespace: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.managementGroupsNamespace = options.managementGroupsNamespace ?? DEFAULT_MANAGEMENT_GROUPS_NAMESPACE;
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
    const relative = assertSafePath(path.startsWith("/") ? path : `/${path}`);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Run one SDK operation by its OpenAPI `operationId`, using a flat parameter bag. */
  async call(operationId: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const entry = SDK_ENDPOINTS.find((spec) => spec.operationId === operationId);
    if (!entry) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const pathParams: Record<string, string> = {};
    for (const key of entry.path.match(/\{([^}]+)\}/g) ?? []) {
      const name = key.slice(1, -1).trim();
      const raw = name === "managementGroupsNamespace" ? this.managementGroupsNamespace : params[name];
      if (raw === undefined || raw === null || String(raw).length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      pathParams[name] = String(raw);
    }
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(params)) {
      if (key !== "body" && !(key in pathParams) && typeof value !== "object") {
        query[key] = value as QueryValue;
      }
    }
    const result = await this.sendRaw(entry.method, fillPath(entry.path, pathParams), {
      query,
      body: params.body,
    });
    return result.data;
  }

  // --- Management group scope -------------------------------------------------

  /** `GET` remediations for a management group. */
  async listForManagementGroup(
    managementGroupId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RemediationListResult> {
    return this.send<RemediationListResult>(
      "GET",
      this.mgPath("/providers/Microsoft.PolicyInsights/remediations", managementGroupId),
      { query: { "$top": params.top, "$filter": params.filter }, signal: options.signal }
    );
  }

  /** `GET` one remediation at management group scope. */
  async getAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "GET",
      this.mgPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}", managementGroupId, {
        remediationName,
      }),
      { signal: options.signal }
    );
  }

  /** `PUT` a remediation at management group scope. */
  async createOrUpdateAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    body: Remediation,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "PUT",
      this.mgPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}", managementGroupId, {
        remediationName,
      }),
      { body, signal: options.signal }
    );
  }

  /** `DELETE` a remediation at management group scope. */
  async deleteAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation | undefined> {
    const result = await this.sendRaw(
      "DELETE",
      this.mgPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}", managementGroupId, {
        remediationName,
      }),
      { signal: options.signal }
    );
    return result.data as Remediation | undefined;
  }

  /** `POST` cancel a remediation at management group scope. */
  async cancelAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "POST",
      this.mgPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel", managementGroupId, {
        remediationName,
      }),
      { signal: options.signal }
    );
  }

  /** `POST` list deployments for a remediation at management group scope. */
  async listDeploymentsAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RemediationDeploymentsListResult> {
    return this.send<RemediationDeploymentsListResult>(
      "POST",
      this.mgPath(
        "/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
        managementGroupId,
        { remediationName }
      ),
      { query: { "$top": params.top }, signal: options.signal }
    );
  }

  // --- Subscription scope -----------------------------------------------------

  /** `GET` remediations for a subscription. */
  async listForSubscription(
    subscriptionId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RemediationListResult> {
    return this.send<RemediationListResult>(
      "GET",
      this.subPath("/providers/Microsoft.PolicyInsights/remediations", subscriptionId),
      { query: { "$top": params.top, "$filter": params.filter }, signal: options.signal }
    );
  }

  /** `GET` one remediation at subscription scope. */
  async getAtSubscription(
    subscriptionId: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "GET",
      this.subPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}", subscriptionId, {
        remediationName,
      }),
      { signal: options.signal }
    );
  }

  /** `PUT` a remediation at subscription scope. */
  async createOrUpdateAtSubscription(
    subscriptionId: string,
    remediationName: string,
    body: Remediation,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "PUT",
      this.subPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}", subscriptionId, {
        remediationName,
      }),
      { body, signal: options.signal }
    );
  }

  /** `DELETE` a remediation at subscription scope. */
  async deleteAtSubscription(
    subscriptionId: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation | undefined> {
    const result = await this.sendRaw(
      "DELETE",
      this.subPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}", subscriptionId, {
        remediationName,
      }),
      { signal: options.signal }
    );
    return result.data as Remediation | undefined;
  }

  /** `POST` cancel a remediation at subscription scope. */
  async cancelAtSubscription(
    subscriptionId: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "POST",
      this.subPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel", subscriptionId, {
        remediationName,
      }),
      { signal: options.signal }
    );
  }

  /** `POST` list deployments for a remediation at subscription scope. */
  async listDeploymentsAtSubscription(
    subscriptionId: string,
    remediationName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RemediationDeploymentsListResult> {
    return this.send<RemediationDeploymentsListResult>(
      "POST",
      this.subPath(
        "/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
        subscriptionId,
        { remediationName }
      ),
      { query: { "$top": params.top }, signal: options.signal }
    );
  }

  // --- Resource group scope ---------------------------------------------------

  /** `GET` remediations for a resource group. */
  async listForResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RemediationListResult> {
    return this.send<RemediationListResult>(
      "GET",
      this.rgPath("/providers/Microsoft.PolicyInsights/remediations", subscriptionId, resourceGroupName),
      { query: { "$top": params.top, "$filter": params.filter }, signal: options.signal }
    );
  }

  /** `GET` one remediation at resource group scope. */
  async getAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "GET",
      this.rgPath(
        "/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
        subscriptionId,
        resourceGroupName,
        { remediationName }
      ),
      { signal: options.signal }
    );
  }

  /** `PUT` a remediation at resource group scope. */
  async createOrUpdateAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    body: Remediation,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "PUT",
      this.rgPath(
        "/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
        subscriptionId,
        resourceGroupName,
        { remediationName }
      ),
      { body, signal: options.signal }
    );
  }

  /** `DELETE` a remediation at resource group scope. */
  async deleteAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation | undefined> {
    const result = await this.sendRaw(
      "DELETE",
      this.rgPath(
        "/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
        subscriptionId,
        resourceGroupName,
        { remediationName }
      ),
      { signal: options.signal }
    );
    return result.data as Remediation | undefined;
  }

  /** `POST` cancel a remediation at resource group scope. */
  async cancelAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "POST",
      this.rgPath(
        "/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
        subscriptionId,
        resourceGroupName,
        { remediationName }
      ),
      { signal: options.signal }
    );
  }

  /** `POST` list deployments for a remediation at resource group scope. */
  async listDeploymentsAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RemediationDeploymentsListResult> {
    return this.send<RemediationDeploymentsListResult>(
      "POST",
      this.rgPath(
        "/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
        subscriptionId,
        resourceGroupName,
        { remediationName }
      ),
      { query: { "$top": params.top }, signal: options.signal }
    );
  }

  // --- Individual resource scope ---------------------------------------------

  /** `GET` remediations for an individual resource. */
  async listForResource(
    resourceId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RemediationListResult> {
    return this.send<RemediationListResult>(
      "GET",
      this.resPath("/providers/Microsoft.PolicyInsights/remediations", resourceId),
      { query: { "$top": params.top, "$filter": params.filter }, signal: options.signal }
    );
  }

  /** `GET` one remediation at resource scope. */
  async getAtResource(
    resourceId: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "GET",
      this.resPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}", resourceId, {
        remediationName,
      }),
      { signal: options.signal }
    );
  }

  /** `PUT` a remediation at resource scope. */
  async createOrUpdateAtResource(
    resourceId: string,
    remediationName: string,
    body: Remediation,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "PUT",
      this.resPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}", resourceId, {
        remediationName,
      }),
      { body, signal: options.signal }
    );
  }

  /** `DELETE` a remediation at resource scope. */
  async deleteAtResource(
    resourceId: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation | undefined> {
    const result = await this.sendRaw(
      "DELETE",
      this.resPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}", resourceId, {
        remediationName,
      }),
      { signal: options.signal }
    );
    return result.data as Remediation | undefined;
  }

  /** `POST` cancel a remediation at resource scope. */
  async cancelAtResource(
    resourceId: string,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    return this.send<Remediation>(
      "POST",
      this.resPath("/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel", resourceId, {
        remediationName,
      }),
      { signal: options.signal }
    );
  }

  /** `POST` list deployments for a remediation at resource scope. */
  async listDeploymentsAtResource(
    resourceId: string,
    remediationName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RemediationDeploymentsListResult> {
    return this.send<RemediationDeploymentsListResult>(
      "POST",
      this.resPath(
        "/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
        resourceId,
        { remediationName }
      ),
      { query: { "$top": params.top }, signal: options.signal }
    );
  }

  // --- Internals --------------------------------------------------------------

  private mgPath(
    suffix: string,
    managementGroupId: string,
    extra: Record<string, string> = {}
  ): string {
    return fillPath(
      `/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}${suffix}`,
      { managementGroupsNamespace: this.managementGroupsNamespace, managementGroupId, ...extra }
    );
  }

  private subPath(suffix: string, subscriptionId: string, extra: Record<string, string> = {}): string {
    return fillPath(`/subscriptions/{subscriptionId}${suffix}`, { subscriptionId, ...extra });
  }

  private rgPath(
    suffix: string,
    subscriptionId: string,
    resourceGroupName: string,
    extra: Record<string, string> = {}
  ): string {
    return fillPath(
      `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${suffix}`,
      { subscriptionId, resourceGroupName, ...extra }
    );
  }

  private resPath(suffix: string, resourceId: string, extra: Record<string, string> = {}): string {
    return fillPath(`/{resourceId}${suffix}`, { resourceId, ...extra });
  }

  /** Strip every credential this client knows about from an outgoing message. */
  private scrub(message: string): string {
    return redactSecrets(message, [this.token, ...Object.values(this.headers)]);
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertPlainJson(options.body);
    }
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
          headers.set(assertSafeHeaderValue(key, key), assertSafeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue("Authorization", this.token)}`);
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
        throw new ApiError(this.scrub(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? this.scrub(error.message) : "Request failed";
        throw new Error(message);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.scrub(lastError.message));
    }
    throw new Error(this.scrub(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new RemediationsClient(options)`. */
export function createClient(options: ClientOptions = {}): RemediationsClient {
  return new RemediationsClient(options);
}
