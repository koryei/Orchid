/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights Remediations API
 * (`apisguru-apis-azure.com-policyinsights-remediations-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const MG_BASE =
  "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations";
const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations";
const RG_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations";
const RES_BASE = "/{resourceId}/providers/Microsoft.PolicyInsights/remediations";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: MG_BASE, operationId: "Remediations_ListForManagementGroup" },
  { method: "DELETE", path: `${MG_BASE}/{remediationName}`, operationId: "Remediations_DeleteAtManagementGroup" },
  { method: "GET", path: `${MG_BASE}/{remediationName}`, operationId: "Remediations_GetAtManagementGroup" },
  { method: "PUT", path: `${MG_BASE}/{remediationName}`, operationId: "Remediations_CreateOrUpdateAtManagementGroup" },
  { method: "POST", path: `${MG_BASE}/{remediationName}/cancel`, operationId: "Remediations_CancelAtManagementGroup" },
  {
    method: "POST",
    path: `${MG_BASE}/{remediationName}/listDeployments`,
    operationId: "Remediations_ListDeploymentsAtManagementGroup",
  },
  { method: "GET", path: SUB_BASE, operationId: "Remediations_ListForSubscription" },
  { method: "DELETE", path: `${SUB_BASE}/{remediationName}`, operationId: "Remediations_DeleteAtSubscription" },
  { method: "GET", path: `${SUB_BASE}/{remediationName}`, operationId: "Remediations_GetAtSubscription" },
  { method: "PUT", path: `${SUB_BASE}/{remediationName}`, operationId: "Remediations_CreateOrUpdateAtSubscription" },
  { method: "POST", path: `${SUB_BASE}/{remediationName}/cancel`, operationId: "Remediations_CancelAtSubscription" },
  {
    method: "POST",
    path: `${SUB_BASE}/{remediationName}/listDeployments`,
    operationId: "Remediations_ListDeploymentsAtSubscription",
  },
  { method: "GET", path: RG_BASE, operationId: "Remediations_ListForResourceGroup" },
  { method: "DELETE", path: `${RG_BASE}/{remediationName}`, operationId: "Remediations_DeleteAtResourceGroup" },
  { method: "GET", path: `${RG_BASE}/{remediationName}`, operationId: "Remediations_GetAtResourceGroup" },
  { method: "PUT", path: `${RG_BASE}/{remediationName}`, operationId: "Remediations_CreateOrUpdateAtResourceGroup" },
  { method: "POST", path: `${RG_BASE}/{remediationName}/cancel`, operationId: "Remediations_CancelAtResourceGroup" },
  {
    method: "POST",
    path: `${RG_BASE}/{remediationName}/listDeployments`,
    operationId: "Remediations_ListDeploymentsAtResourceGroup",
  },
  { method: "GET", path: RES_BASE, operationId: "Remediations_ListForResource" },
  { method: "DELETE", path: `${RES_BASE}/{remediationName}`, operationId: "Remediations_DeleteAtResource" },
  { method: "GET", path: `${RES_BASE}/{remediationName}`, operationId: "Remediations_GetAtResource" },
  { method: "PUT", path: `${RES_BASE}/{remediationName}`, operationId: "Remediations_CreateOrUpdateAtResource" },
  { method: "POST", path: `${RES_BASE}/{remediationName}/cancel`, operationId: "Remediations_CancelAtResource" },
  {
    method: "POST",
    path: `${RES_BASE}/{remediationName}/listDeployments`,
    operationId: "Remediations_ListDeploymentsAtResource",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The filters that will be applied to determine which resources to remediate. */
export interface RemediationFilters {
  locations?: string[];
}

/** The deployment status summary for all deployments created by a remediation. */
export interface RemediationDeploymentSummary {
  readonly failedDeployments?: number;
  readonly successfulDeployments?: number;
  readonly totalDeployments?: number;
}

/** The remediation properties. */
export interface RemediationProperties {
  policyAssignmentId?: string;
  policyDefinitionReferenceId?: string;
  resourceDiscoveryMode?: "ExistingNonCompliant" | "ReEvaluateCompliance";
  filters?: RemediationFilters;
  readonly createdOn?: string;
  readonly lastUpdatedOn?: string;
  readonly provisioningState?: string;
  readonly deploymentStatus?: RemediationDeploymentSummary;
}

/** The remediation definition. */
export interface Remediation {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: RemediationProperties;
}

/** List of remediations. */
export interface RemediationListResult {
  readonly value?: Remediation[];
  readonly nextLink?: string;
}

/** Details of a single deployment created by a remediation. */
export interface RemediationDeployment {
  readonly createdOn?: string;
  readonly deploymentId?: string;
  readonly lastUpdatedOn?: string;
  readonly remediatedResourceId?: string;
  readonly resourceLocation?: string;
  readonly status?: string;
  readonly error?: ErrorDefinition;
}

/** List of deployments for a remediation. */
export interface RemediationDeploymentsListResult {
  readonly value?: RemediationDeployment[];
  readonly nextLink?: string;
}

/** Error definition. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: ErrorDefinition[];
}

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorDefinition;
}

/** Body accepted by the create-or-update operations. */
export type RemediationRequest = Remediation;

/** Management group scope path parameters. */
export interface ManagementGroupScope {
  managementGroupId: string;
  managementGroupsNamespace?: "Microsoft.Management";
}

/** Subscription scope path parameters. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Resource group scope path parameters. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Individual resource scope path parameters. */
export interface ResourceScope {
  resourceId: string;
}

/** Per-call options shared by every operation. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Per-call options for list operations (adds OData paging). */
export interface QueryOptions extends RequestOptions {
  top?: number;
  filter?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  apiVersion?: string;
  fetch?: FetchLike;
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
const DEFAULT_API_VERSION = "2019-07-01";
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

function fillPath(template: string, values: Readonly<Record<string, string>>, raw: readonly string[] = []): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return raw.includes(key) ? value : encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Policy Insights Remediations API.
 *
 * @example
 * const client = new OrchidClient();
 * const remediations = await client.listForSubscription({ subscriptionId: "sub-id" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly apiVersion: string;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations` */
  async listForManagementGroup(
    scope: ManagementGroupScope,
    options: QueryOptions = {}
  ): Promise<RemediationListResult> {
    return this.request<RemediationListResult>("GET", this.mgPath(scope), this.query(options), undefined, options);
  }

  /** `GET .../{remediationName}` at management group scope. */
  async getAtManagementGroup(
    scope: ManagementGroupScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.mgPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation>("GET", path, this.query(options), undefined, options);
  }

  /** `PUT .../{remediationName}` at management group scope. */
  async createOrUpdateAtManagementGroup(
    scope: ManagementGroupScope,
    remediationName: string,
    body: RemediationRequest,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.mgPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation>("PUT", path, this.query(options), body, options);
  }

  /** `DELETE .../{remediationName}` at management group scope. */
  async deleteAtManagementGroup(
    scope: ManagementGroupScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation | undefined> {
    const path = this.mgPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation | undefined>("DELETE", path, this.query(options), undefined, options);
  }

  /** `POST .../{remediationName}/cancel` at management group scope. */
  async cancelAtManagementGroup(
    scope: ManagementGroupScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.mgPath(scope, `/${encodeURIComponent(remediationName)}/cancel`);
    return this.request<Remediation>("POST", path, this.query(options), undefined, options);
  }

  /** `POST .../{remediationName}/listDeployments` at management group scope. */
  async listDeploymentsAtManagementGroup(
    scope: ManagementGroupScope,
    remediationName: string,
    options: QueryOptions = {}
  ): Promise<RemediationDeploymentsListResult> {
    const path = this.mgPath(scope, `/${encodeURIComponent(remediationName)}/listDeployments`);
    return this.request<RemediationDeploymentsListResult>("POST", path, this.query(options), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations` */
  async listForSubscription(scope: SubscriptionScope, options: QueryOptions = {}): Promise<RemediationListResult> {
    return this.request<RemediationListResult>("GET", this.subPath(scope), this.query(options), undefined, options);
  }

  /** `GET .../{remediationName}` at subscription scope. */
  async getAtSubscription(
    scope: SubscriptionScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.subPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation>("GET", path, this.query(options), undefined, options);
  }

  /** `PUT .../{remediationName}` at subscription scope. */
  async createOrUpdateAtSubscription(
    scope: SubscriptionScope,
    remediationName: string,
    body: RemediationRequest,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.subPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation>("PUT", path, this.query(options), body, options);
  }

  /** `DELETE .../{remediationName}` at subscription scope. */
  async deleteAtSubscription(
    scope: SubscriptionScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation | undefined> {
    const path = this.subPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation | undefined>("DELETE", path, this.query(options), undefined, options);
  }

  /** `POST .../{remediationName}/cancel` at subscription scope. */
  async cancelAtSubscription(
    scope: SubscriptionScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.subPath(scope, `/${encodeURIComponent(remediationName)}/cancel`);
    return this.request<Remediation>("POST", path, this.query(options), undefined, options);
  }

  /** `POST .../{remediationName}/listDeployments` at subscription scope. */
  async listDeploymentsAtSubscription(
    scope: SubscriptionScope,
    remediationName: string,
    options: QueryOptions = {}
  ): Promise<RemediationDeploymentsListResult> {
    const path = this.subPath(scope, `/${encodeURIComponent(remediationName)}/listDeployments`);
    return this.request<RemediationDeploymentsListResult>("POST", path, this.query(options), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations` */
  async listForResourceGroup(scope: ResourceGroupScope, options: QueryOptions = {}): Promise<RemediationListResult> {
    return this.request<RemediationListResult>("GET", this.rgPath(scope), this.query(options), undefined, options);
  }

  /** `GET .../{remediationName}` at resource group scope. */
  async getAtResourceGroup(
    scope: ResourceGroupScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.rgPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation>("GET", path, this.query(options), undefined, options);
  }

  /** `PUT .../{remediationName}` at resource group scope. */
  async createOrUpdateAtResourceGroup(
    scope: ResourceGroupScope,
    remediationName: string,
    body: RemediationRequest,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.rgPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation>("PUT", path, this.query(options), body, options);
  }

  /** `DELETE .../{remediationName}` at resource group scope. */
  async deleteAtResourceGroup(
    scope: ResourceGroupScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation | undefined> {
    const path = this.rgPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation | undefined>("DELETE", path, this.query(options), undefined, options);
  }

  /** `POST .../{remediationName}/cancel` at resource group scope. */
  async cancelAtResourceGroup(
    scope: ResourceGroupScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.rgPath(scope, `/${encodeURIComponent(remediationName)}/cancel`);
    return this.request<Remediation>("POST", path, this.query(options), undefined, options);
  }

  /** `POST .../{remediationName}/listDeployments` at resource group scope. */
  async listDeploymentsAtResourceGroup(
    scope: ResourceGroupScope,
    remediationName: string,
    options: QueryOptions = {}
  ): Promise<RemediationDeploymentsListResult> {
    const path = this.rgPath(scope, `/${encodeURIComponent(remediationName)}/listDeployments`);
    return this.request<RemediationDeploymentsListResult>("POST", path, this.query(options), undefined, options);
  }

  /** `GET /{resourceId}/providers/Microsoft.PolicyInsights/remediations` */
  async listForResource(scope: ResourceScope, options: QueryOptions = {}): Promise<RemediationListResult> {
    return this.request<RemediationListResult>("GET", this.resPath(scope), this.query(options), undefined, options);
  }

  /** `GET .../{remediationName}` at individual resource scope. */
  async getAtResource(
    scope: ResourceScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.resPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation>("GET", path, this.query(options), undefined, options);
  }

  /** `PUT .../{remediationName}` at individual resource scope. */
  async createOrUpdateAtResource(
    scope: ResourceScope,
    remediationName: string,
    body: RemediationRequest,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.resPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation>("PUT", path, this.query(options), body, options);
  }

  /** `DELETE .../{remediationName}` at individual resource scope. */
  async deleteAtResource(
    scope: ResourceScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation | undefined> {
    const path = this.resPath(scope, `/${encodeURIComponent(remediationName)}`);
    return this.request<Remediation | undefined>("DELETE", path, this.query(options), undefined, options);
  }

  /** `POST .../{remediationName}/cancel` at individual resource scope. */
  async cancelAtResource(
    scope: ResourceScope,
    remediationName: string,
    options: RequestOptions = {}
  ): Promise<Remediation> {
    const path = this.resPath(scope, `/${encodeURIComponent(remediationName)}/cancel`);
    return this.request<Remediation>("POST", path, this.query(options), undefined, options);
  }

  /** `POST .../{remediationName}/listDeployments` at individual resource scope. */
  async listDeploymentsAtResource(
    scope: ResourceScope,
    remediationName: string,
    options: QueryOptions = {}
  ): Promise<RemediationDeploymentsListResult> {
    const path = this.resPath(scope, `/${encodeURIComponent(remediationName)}/listDeployments`);
    return this.request<RemediationDeploymentsListResult>("POST", path, this.query(options), undefined, options);
  }

  private mgPath(scope: ManagementGroupScope, suffix = ""): string {
    return fillPath(
      `${MG_BASE}${suffix}`,
      {
        managementGroupsNamespace: scope.managementGroupsNamespace ?? "Microsoft.Management",
        managementGroupId: scope.managementGroupId,
      },
      ["managementGroupsNamespace"]
    );
  }

  private subPath(scope: SubscriptionScope, suffix = ""): string {
    return fillPath(`${SUB_BASE}${suffix}`, { subscriptionId: scope.subscriptionId });
  }

  private rgPath(scope: ResourceGroupScope, suffix = ""): string {
    return fillPath(
      `${RG_BASE}${suffix}`,
      { subscriptionId: scope.subscriptionId, resourceGroupName: scope.resourceGroupName }
    );
  }

  private resPath(scope: ResourceScope, suffix = ""): string {
    const trimmed = scope.resourceId.replace(/^\/+/, "").replace(/\/+$/, "");
    return fillPath(`${RES_BASE}${suffix}`, { resourceId: trimmed }, ["resourceId"]);
  }

  private query(options: QueryOptions): Record<string, QueryValue> {
    return {
      "$top": options.top,
      "$filter": options.filter,
      "api-version": options.apiVersion ?? this.apiVersion,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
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
