/**
 * Zero-dependency TypeScript SDK for the Azure Operations Management Resource
 * Provider (`apisguru-apis-azure.com-operationsmanagement-operationsmanagement-2015-11-01-preview-swagg`).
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
    path: "/providers/Microsoft.OperationsManagement/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.OperationsManagement/ManagementAssociations",
    operationId: "ManagementAssociations_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.OperationsManagement/ManagementConfigurations",
    operationId: "ManagementConfigurations_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.OperationsManagement/solutions",
    operationId: "Solutions_ListBySubscription",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/ManagementConfigurations/{managementConfigurationName}",
    operationId: "ManagementConfigurations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/ManagementConfigurations/{managementConfigurationName}",
    operationId: "ManagementConfigurations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/ManagementConfigurations/{managementConfigurationName}",
    operationId: "ManagementConfigurations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions",
    operationId: "Solutions_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions/{solutionName}",
    operationId: "Solutions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions/{solutionName}",
    operationId: "Solutions_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions/{solutionName}",
    operationId: "Solutions_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions/{solutionName}",
    operationId: "Solutions_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.OperationsManagement/ManagementAssociations/{managementAssociationName}",
    operationId: "ManagementAssociations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.OperationsManagement/ManagementAssociations/{managementAssociationName}",
    operationId: "ManagementAssociations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.OperationsManagement/ManagementAssociations/{managementAssociationName}",
    operationId: "ManagementAssociations_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Display metadata of one OperationsManagement RP operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Supported operation of the OperationsManagement resource provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list solution operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Application association properties supported by the resource provider. */
export interface ManagementAssociationProperties {
  readonly applicationId: string;
}

/** The container for a management association. */
export interface ManagementAssociation {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ManagementAssociationProperties;
  readonly type?: string;
}

/** The list of ManagementAssociation responses. */
export interface ManagementAssociationPropertiesList {
  readonly value?: readonly ManagementAssociation[];
}

/** Parameter passed to an ARM template. */
export interface ArmTemplateParameter {
  readonly name?: string;
  readonly value?: string;
}

/** ManagementConfiguration properties supported by the resource provider. */
export interface ManagementConfigurationProperties {
  readonly applicationId?: string;
  readonly parameters: readonly ArmTemplateParameter[];
  readonly parentResourceType: string;
  readonly provisioningState?: string;
  readonly template: Record<string, unknown>;
}

/** The container for a management configuration. */
export interface ManagementConfiguration {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ManagementConfigurationProperties;
  readonly type?: string;
}

/** The list of ManagementConfiguration responses. */
export interface ManagementConfigurationPropertiesList {
  readonly value?: readonly ManagementConfiguration[];
}

/** Plan for a solution object supported by the resource provider. */
export interface SolutionPlan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
}

/** Solution properties supported by the OperationsManagement provider. */
export interface SolutionProperties {
  readonly containedResources?: readonly string[];
  readonly provisioningState?: string;
  readonly referencedResources?: readonly string[];
  readonly workspaceResourceId: string;
}

/** The container for a solution. */
export interface Solution {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly plan?: SolutionPlan;
  readonly properties?: SolutionProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The properties of a Solution that can be patched. */
export interface SolutionPatch {
  readonly tags?: Record<string, string>;
}

/** The list of solution responses. */
export interface SolutionPropertiesList {
  readonly value?: readonly Solution[];
}

/** The error body contract. */
export interface CodeMessageErrorDetail {
  readonly code?: string;
  readonly message?: string;
}

/** The error body contract. */
export interface CodeMessageError {
  readonly error?: CodeMessageErrorDetail;
}

/** Constructor options for {@link OperationsManagementClient}. */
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

/** Options accepted by operations without path parameters. */
export interface ListParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by ManagementConfiguration operations. */
export interface ManagementConfigurationParams extends ResourceGroupParams {
  managementConfigurationName: string;
}

/** Options accepted by Solution operations. */
export interface SolutionParams extends ResourceGroupParams {
  solutionName: string;
}

/** Options accepted by nested ManagementAssociation operations. */
export interface ManagementAssociationParams extends ResourceGroupParams {
  providerName: string;
  resourceType: string;
  resourceName: string;
  managementAssociationName: string;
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
const DEFAULT_API_VERSION = "2015-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const OMS = "Microsoft.OperationsManagement";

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
 * Typed client for the Azure Operations Management Resource Provider.
 *
 * @example
 * const client = new OperationsManagementClient({ accessToken: token });
 * const operations = await client.operationsList();
 */
export class OperationsManagementClient {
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

  /** `GET /providers/Microsoft.OperationsManagement/operations` — list available operations. */
  async operationsList(params: ListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      `/providers/${OMS}/operations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../ManagementAssociations` — list associations for the subscription. */
  async managementAssociationsListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ManagementAssociationPropertiesList> {
    return this.request<ManagementAssociationPropertiesList>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/${OMS}/ManagementAssociations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../ManagementConfigurations` — list configurations for the subscription. */
  async managementConfigurationsListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ManagementConfigurationPropertiesList> {
    return this.request<ManagementConfigurationPropertiesList>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/${OMS}/ManagementConfigurations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../solutions` — list solutions for the subscription. */
  async solutionsListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SolutionPropertiesList> {
    return this.request<SolutionPropertiesList>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/${OMS}/solutions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../solutions` scoped to a resource group. */
  async solutionsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<SolutionPropertiesList> {
    return this.request<SolutionPropertiesList>(
      "GET",
      `${this.resourceGroupPath(params)}/providers/${OMS}/solutions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../ManagementConfigurations/{managementConfigurationName}`. */
  async managementConfigurationsDelete(
    params: ManagementConfigurationParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.managementConfigurationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../ManagementConfigurations/{managementConfigurationName}`. */
  async managementConfigurationsGet(
    params: ManagementConfigurationParams,
    options: RequestOptions = {}
  ): Promise<ManagementConfiguration> {
    return this.request<ManagementConfiguration>(
      "GET",
      this.managementConfigurationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../ManagementConfigurations/{managementConfigurationName}`. */
  async managementConfigurationsCreateOrUpdate(
    params: ManagementConfigurationParams & { body: ManagementConfiguration },
    options: RequestOptions = {}
  ): Promise<ManagementConfiguration> {
    return this.request<ManagementConfiguration>(
      "PUT",
      this.managementConfigurationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../solutions/{solutionName}`. */
  async solutionsDelete(params: SolutionParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.solutionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../solutions/{solutionName}`. */
  async solutionsGet(params: SolutionParams, options: RequestOptions = {}): Promise<Solution> {
    return this.request<Solution>(
      "GET",
      this.solutionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../solutions/{solutionName}` — only tags can be updated. */
  async solutionsUpdate(
    params: SolutionParams & { body: SolutionPatch },
    options: RequestOptions = {}
  ): Promise<Solution> {
    return this.request<Solution>(
      "PATCH",
      this.solutionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../solutions/{solutionName}`. */
  async solutionsCreateOrUpdate(
    params: SolutionParams & { body: Solution },
    options: RequestOptions = {}
  ): Promise<Solution> {
    return this.request<Solution>(
      "PUT",
      this.solutionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../ManagementAssociations/{managementAssociationName}`. */
  async managementAssociationsDelete(
    params: ManagementAssociationParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.managementAssociationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../ManagementAssociations/{managementAssociationName}`. */
  async managementAssociationsGet(
    params: ManagementAssociationParams,
    options: RequestOptions = {}
  ): Promise<ManagementAssociation> {
    return this.request<ManagementAssociation>(
      "GET",
      this.managementAssociationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../ManagementAssociations/{managementAssociationName}`. */
  async managementAssociationsCreateOrUpdate(
    params: ManagementAssociationParams & { body: ManagementAssociation },
    options: RequestOptions = {}
  ): Promise<ManagementAssociation> {
    return this.request<ManagementAssociation>(
      "PUT",
      this.managementAssociationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private resourceGroupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}`
    );
  }

  private managementConfigurationPath(params: ManagementConfigurationParams): string {
    return (
      `${this.resourceGroupPath(params)}/providers/${OMS}/ManagementConfigurations/` +
      encodeSegment(params.managementConfigurationName, "managementConfigurationName")
    );
  }

  private solutionPath(params: SolutionParams): string {
    return (
      `${this.resourceGroupPath(params)}/providers/${OMS}/solutions/` +
      encodeSegment(params.solutionName, "solutionName")
    );
  }

  private managementAssociationPath(params: ManagementAssociationParams): string {
    return (
      `${this.resourceGroupPath(params)}/providers/${encodeSegment(params.providerName, "providerName")}` +
      `/${encodeSegment(params.resourceType, "resourceType")}` +
      `/${encodeSegment(params.resourceName, "resourceName")}` +
      `/providers/${OMS}/ManagementAssociations/` +
      encodeSegment(params.managementAssociationName, "managementAssociationName")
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

/** Convenience factory mirroring `new OperationsManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): OperationsManagementClient {
  return new OperationsManagementClient(options);
}
