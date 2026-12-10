/**
 * Zero-dependency TypeScript SDK for the Azure Managed Applications Resource Provider
 * (`apisguru-apis-azure.com-resources-managedapplications-2017-09-01-swagger`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const APPLICATIONS_BY_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications";
const APPLICATIONS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications";
const APPLICATION_BY_NAME = `${APPLICATIONS_BY_RESOURCE_GROUP}/{applicationName}`;
const APPLICATION_DEFINITIONS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions";
const APPLICATION_DEFINITION_BY_NAME = `${APPLICATION_DEFINITIONS_BY_RESOURCE_GROUP}/{applicationDefinitionName}`;
const APPLICATION_BY_ID = "/{applicationId}";
const APPLICATION_DEFINITION_BY_ID = "/{applicationDefinitionId}";

/** 100% of the operations declared by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: APPLICATIONS_BY_SUBSCRIPTION, operationId: "Applications_ListBySubscription" },
  {
    method: "GET",
    path: APPLICATION_DEFINITIONS_BY_RESOURCE_GROUP,
    operationId: "ApplicationDefinitions_ListByResourceGroup",
  },
  { method: "DELETE", path: APPLICATION_DEFINITION_BY_NAME, operationId: "ApplicationDefinitions_Delete" },
  { method: "GET", path: APPLICATION_DEFINITION_BY_NAME, operationId: "ApplicationDefinitions_Get" },
  {
    method: "PUT",
    path: APPLICATION_DEFINITION_BY_NAME,
    operationId: "ApplicationDefinitions_CreateOrUpdate",
  },
  { method: "GET", path: APPLICATIONS_BY_RESOURCE_GROUP, operationId: "Applications_ListByResourceGroup" },
  { method: "DELETE", path: APPLICATION_BY_NAME, operationId: "Applications_Delete" },
  { method: "GET", path: APPLICATION_BY_NAME, operationId: "Applications_Get" },
  { method: "PATCH", path: APPLICATION_BY_NAME, operationId: "Applications_Update" },
  { method: "PUT", path: APPLICATION_BY_NAME, operationId: "Applications_CreateOrUpdate" },
  { method: "DELETE", path: APPLICATION_DEFINITION_BY_ID, operationId: "ApplicationDefinitions_DeleteById" },
  { method: "GET", path: APPLICATION_DEFINITION_BY_ID, operationId: "ApplicationDefinitions_GetById" },
  {
    method: "PUT",
    path: APPLICATION_DEFINITION_BY_ID,
    operationId: "ApplicationDefinitions_CreateOrUpdateById",
  },
  { method: "DELETE", path: APPLICATION_BY_ID, operationId: "Applications_DeleteById" },
  { method: "GET", path: APPLICATION_BY_ID, operationId: "Applications_GetById" },
  { method: "PATCH", path: APPLICATION_BY_ID, operationId: "Applications_UpdateById" },
  { method: "PUT", path: APPLICATION_BY_ID, operationId: "Applications_CreateOrUpdateById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning status of a managed application. */
export type ProvisioningState =
  | "Accepted"
  | "Running"
  | "Ready"
  | "Creating"
  | "Created"
  | "Deleting"
  | "Deleted"
  | "Canceled"
  | "Failed"
  | "Succeeded"
  | "Updating";

/** Lock level applied to the managed resource group. */
export type ApplicationLockLevel = "CanNotDelete" | "ReadOnly" | "None";

/** Kind of a managed application artifact. */
export type ApplicationArtifactType = "Template" | "Custom";

/** Resource information shared by every ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Identity for the resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** SKU for the resource. */
export interface Sku {
  readonly name: string;
  readonly capacity?: number;
  readonly family?: string;
  readonly model?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Resource information including identity, managedBy and SKU. */
export interface GenericResource extends Resource {
  readonly identity?: Identity;
  readonly managedBy?: string;
  readonly sku?: Sku;
}

/** Plan for the managed application. */
export interface Plan {
  readonly name: string;
  readonly publisher: string;
  readonly product: string;
  readonly version: string;
  readonly promotionCode?: string;
}

/** Plan accepted by the PATCH operation. */
export interface PlanPatchable {
  readonly name?: string;
  readonly publisher?: string;
  readonly product?: string;
  readonly version?: string;
  readonly promotionCode?: string;
}

/** Managed application properties. */
export interface ApplicationProperties {
  readonly applicationDefinitionId?: string;
  readonly managedResourceGroupId?: string;
  readonly outputs?: Record<string, unknown>;
  readonly parameters?: Record<string, unknown>;
  readonly provisioningState?: ProvisioningState;
  readonly uiDefinitionUri?: string;
}

/** Managed application artifact. */
export interface ApplicationArtifact {
  readonly name?: string;
  readonly type?: ApplicationArtifactType;
  readonly uri?: string;
}

/** Managed application provider authorization. */
export interface ApplicationProviderAuthorization {
  readonly principalId: string;
  readonly roleDefinitionId: string;
}

/** Information about a managed application. */
export interface Application extends GenericResource {
  readonly kind?: string;
  readonly plan?: Plan;
  readonly properties?: ApplicationProperties;
}

/** Managed application definition properties. */
export interface ApplicationDefinitionProperties {
  readonly artifacts?: readonly ApplicationArtifact[];
  readonly authorizations?: readonly ApplicationProviderAuthorization[];
  readonly createUiDefinition?: Record<string, unknown>;
  readonly description?: string;
  readonly displayName?: string;
  readonly isEnabled?: string;
  readonly lockLevel?: ApplicationLockLevel;
  readonly mainTemplate?: Record<string, unknown>;
  readonly packageFileUri?: string;
}

/** Information about a managed application definition. */
export interface ApplicationDefinition extends GenericResource {
  readonly properties?: ApplicationDefinitionProperties;
}

/** List of managed applications. */
export interface ApplicationListResult {
  readonly value?: readonly Application[];
  readonly nextLink?: string;
}

/** List of managed application definitions. */
export interface ApplicationDefinitionListResult {
  readonly value?: readonly ApplicationDefinition[];
  readonly nextLink?: string;
}

/** Error payload returned by ARM when a request fails. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpStatus?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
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

/** Query parameters shared by every operation. */
export interface VersionedParams {
  apiVersion?: string;
}

/** Parameters scoped to a subscription. */
export interface SubscriptionScope extends VersionedParams {
  subscriptionId: string;
}

/** Parameters scoped to a resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Parameters identifying one managed application by name. */
export interface ApplicationScope extends ResourceGroupScope {
  applicationName: string;
}

/** Parameters identifying one managed application definition by name. */
export interface ApplicationDefinitionScope extends ResourceGroupScope {
  applicationDefinitionName: string;
}

/** Parameters identifying one managed application by ARM id. */
export interface ApplicationIdParams extends VersionedParams {
  applicationId: string;
}

/** Parameters identifying one managed application definition by ARM id. */
export interface ApplicationDefinitionIdParams extends VersionedParams {
  applicationDefinitionId: string;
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
const DEFAULT_API_VERSION = "2017-09-01";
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

/**
 * Normalize an ARM resource id used as a path parameter.
 *
 * These parameters are declared with `x-ms-skip-url-encoding`, so slashes are
 * preserved while traversal sequences, CRLF and empty values are rejected.
 */
function resourceIdSegment(value: string, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\r\n]/.test(trimmed)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${label}`);
  }
  if (trimmed.includes("..") || trimmed.includes("//") || trimmed.includes("\\")) {
    throw new Error(`Invalid path parameter: ${label}`);
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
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
 * Typed client for the Azure Managed Applications Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listApplicationsBySubscription({ subscriptionId: sub });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications`. */
  async listApplicationsBySubscription(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<ApplicationListResult> {
    const path = `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Solutions/applications`;
    return this.request<ApplicationListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions`. */
  async listApplicationDefinitionsByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinitionListResult> {
    const path = `${this.resourceGroupPath(params)}/providers/Microsoft.Solutions/applicationDefinitions`;
    return this.request<ApplicationDefinitionListResult>(
      "GET",
      path,
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../applicationDefinitions/{applicationDefinitionName}`. */
  async deleteApplicationDefinition(
    params: ApplicationDefinitionScope,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.applicationDefinitionPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../applicationDefinitions/{applicationDefinitionName}`. */
  async getApplicationDefinition(
    params: ApplicationDefinitionScope,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    return this.request<ApplicationDefinition>(
      "GET",
      this.applicationDefinitionPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../applicationDefinitions/{applicationDefinitionName}`. */
  async createOrUpdateApplicationDefinition(
    params: ApplicationDefinitionScope,
    body: ApplicationDefinition,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    return this.request<ApplicationDefinition>(
      "PUT",
      this.applicationDefinitionPath(params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications`. */
  async listApplicationsByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ApplicationListResult> {
    const path = `${this.resourceGroupPath(params)}/providers/Microsoft.Solutions/applications`;
    return this.request<ApplicationListResult>("GET", path, params.apiVersion, undefined, options);
  }

  /** `DELETE .../applications/{applicationName}`. */
  async deleteApplication(params: ApplicationScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.applicationPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationName}`. */
  async getApplication(params: ApplicationScope, options: RequestOptions = {}): Promise<Application> {
    return this.request<Application>(
      "GET",
      this.applicationPath(params),
      params.apiVersion,
      undefined,
      options
    );
  }

  /** `PATCH .../applications/{applicationName}`. */
  async updateApplication(
    params: ApplicationScope,
    body: Application,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "PATCH",
      this.applicationPath(params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `PUT .../applications/{applicationName}`. */
  async createOrUpdateApplication(
    params: ApplicationScope,
    body: Application,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "PUT",
      this.applicationPath(params),
      params.apiVersion,
      body,
      options
    );
  }

  /** `DELETE /{applicationDefinitionId}`. */
  async deleteApplicationDefinitionById(
    params: ApplicationDefinitionIdParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = resourceIdSegment(params.applicationDefinitionId, "applicationDefinitionId");
    return this.request<void>("DELETE", path, params.apiVersion, undefined, options);
  }

  /** `GET /{applicationDefinitionId}`. */
  async getApplicationDefinitionById(
    params: ApplicationDefinitionIdParams,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    const path = resourceIdSegment(params.applicationDefinitionId, "applicationDefinitionId");
    return this.request<ApplicationDefinition>("GET", path, params.apiVersion, undefined, options);
  }

  /** `PUT /{applicationDefinitionId}`. */
  async createOrUpdateApplicationDefinitionById(
    params: ApplicationDefinitionIdParams,
    body: ApplicationDefinition,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    const path = resourceIdSegment(params.applicationDefinitionId, "applicationDefinitionId");
    return this.request<ApplicationDefinition>("PUT", path, params.apiVersion, body, options);
  }

  /** `DELETE /{applicationId}`. */
  async deleteApplicationById(params: ApplicationIdParams, options: RequestOptions = {}): Promise<void> {
    const path = resourceIdSegment(params.applicationId, "applicationId");
    return this.request<void>("DELETE", path, params.apiVersion, undefined, options);
  }

  /** `GET /{applicationId}`. */
  async getApplicationById(
    params: ApplicationIdParams,
    options: RequestOptions = {}
  ): Promise<Application> {
    const path = resourceIdSegment(params.applicationId, "applicationId");
    return this.request<Application>("GET", path, params.apiVersion, undefined, options);
  }

  /** `PATCH /{applicationId}`. */
  async updateApplicationById(
    params: ApplicationIdParams,
    body: Application,
    options: RequestOptions = {}
  ): Promise<Application> {
    const path = resourceIdSegment(params.applicationId, "applicationId");
    return this.request<Application>("PATCH", path, params.apiVersion, body, options);
  }

  /** `PUT /{applicationId}`. */
  async createOrUpdateApplicationById(
    params: ApplicationIdParams,
    body: Application,
    options: RequestOptions = {}
  ): Promise<Application> {
    const path = resourceIdSegment(params.applicationId, "applicationId");
    return this.request<Application>("PUT", path, params.apiVersion, body, options);
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private resourceGroupPath(params: ResourceGroupScope): string {
    const group = encodeSegment(params.resourceGroupName, "resourceGroupName");
    return `${this.subscriptionPath(params.subscriptionId)}/resourceGroups/${group}`;
  }

  private applicationPath(params: ApplicationScope): string {
    const name = encodeSegment(params.applicationName, "applicationName");
    return `${this.resourceGroupPath(params)}/providers/Microsoft.Solutions/applications/${name}`;
  }

  private applicationDefinitionPath(params: ApplicationDefinitionScope): string {
    const name = encodeSegment(params.applicationDefinitionName, "applicationDefinitionName");
    const base = `${this.resourceGroupPath(params)}/providers/Microsoft.Solutions/applicationDefinitions`;
    return `${base}/${name}`;
  }

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion });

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
