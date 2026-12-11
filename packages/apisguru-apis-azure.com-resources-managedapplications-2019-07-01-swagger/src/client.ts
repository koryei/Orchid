/*
 * Hardened SDK entry point: every untrusted value (path parameters, headers,
 * request bodies, tokens) passes through the guards in ./guards before it can
 * reach the network, and every error message is redacted before it escapes.
 */
import {
  assertSafeBaseUrl,
  assertSafePayload,
  createSingleFlight,
  encodePathSegment,
  normalizeResourceId,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guards";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const APPLICATIONS = `${RESOURCE_GROUP}/providers/Microsoft.Solutions/applications`;
const APPLICATION_DEFINITIONS = `${RESOURCE_GROUP}/providers/Microsoft.Solutions/applicationDefinitions`;
const JIT_REQUESTS = `${RESOURCE_GROUP}/providers/Microsoft.Solutions/jitRequests`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Solutions/operations", operationId: "ListOperations" },
  { method: "GET", path: `${SUBSCRIPTION}/providers/Microsoft.Solutions/applications`, operationId: "Applications_ListBySubscription" },
  { method: "GET", path: `${SUBSCRIPTION}/providers/Microsoft.Solutions/jitRequests`, operationId: "jitRequests_ListBySubscription" },
  { method: "GET", path: APPLICATION_DEFINITIONS, operationId: "ApplicationDefinitions_ListByResourceGroup" },
  { method: "DELETE", path: `${APPLICATION_DEFINITIONS}/{applicationDefinitionName}`, operationId: "ApplicationDefinitions_Delete" },
  { method: "GET", path: `${APPLICATION_DEFINITIONS}/{applicationDefinitionName}`, operationId: "ApplicationDefinitions_Get" },
  { method: "PUT", path: `${APPLICATION_DEFINITIONS}/{applicationDefinitionName}`, operationId: "ApplicationDefinitions_CreateOrUpdate" },
  { method: "GET", path: APPLICATIONS, operationId: "Applications_ListByResourceGroup" },
  { method: "DELETE", path: `${APPLICATIONS}/{applicationName}`, operationId: "Applications_Delete" },
  { method: "GET", path: `${APPLICATIONS}/{applicationName}`, operationId: "Applications_Get" },
  { method: "PATCH", path: `${APPLICATIONS}/{applicationName}`, operationId: "Applications_Update" },
  { method: "PUT", path: `${APPLICATIONS}/{applicationName}`, operationId: "Applications_CreateOrUpdate" },
  { method: "POST", path: `${APPLICATIONS}/{applicationName}/refreshPermissions`, operationId: "Applications_RefreshPermissions" },
  { method: "GET", path: JIT_REQUESTS, operationId: "jitRequests_ListByResourceGroup" },
  { method: "DELETE", path: `${JIT_REQUESTS}/{jitRequestName}`, operationId: "jitRequests_Delete" },
  { method: "GET", path: `${JIT_REQUESTS}/{jitRequestName}`, operationId: "JitRequests_Get" },
  { method: "PATCH", path: `${JIT_REQUESTS}/{jitRequestName}`, operationId: "JitRequests_Update" },
  { method: "PUT", path: `${JIT_REQUESTS}/{jitRequestName}`, operationId: "jitRequests_CreateOrUpdate" },
  { method: "DELETE", path: "/{applicationId}", operationId: "Applications_DeleteById" },
  { method: "GET", path: "/{applicationId}", operationId: "Applications_GetById" },
  { method: "PATCH", path: "/{applicationId}", operationId: "Applications_UpdateById" },
  { method: "PUT", path: "/{applicationId}", operationId: "Applications_CreateOrUpdateById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object used by ARM payloads. */
export type JsonObject = Record<string, unknown>;

/** Provisioning status of a managed application. */
export type ProvisioningState =
  | "NotSpecified"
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

/** The managed application lock level. */
export type ApplicationLockLevel = "CanNotDelete" | "ReadOnly" | "None";

/** The management mode of a managed application. */
export type ApplicationManagementMode = "NotSpecified" | "Unmanaged" | "Managed";

/** The deployment mode of a managed application definition. */
export type DeploymentMode = "NotSpecified" | "Incremental" | "Complete";

/** The JIT request state. */
export type JitRequestState =
  | "NotSpecified"
  | "Pending"
  | "Approved"
  | "Denied"
  | "Failed"
  | "Canceled"
  | "Expired"
  | "Timeout";

/** The JIT scheduling type. */
export type JitSchedulingType = "NotSpecified" | "Once" | "Recurring";

/** Microsoft.Solutions operation display metadata. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Microsoft.Solutions operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Microsoft.Solutions operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Base resource information shared by ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** SKU for the resource. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly model?: string;
  readonly name: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Generic ARM resource. */
export interface GenericResource extends Resource {
  readonly managedBy?: string;
  readonly sku?: Sku;
}

/** Identity for the resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** Plan for the managed application. */
export interface Plan {
  readonly name: string;
  readonly product: string;
  readonly promotionCode?: string;
  readonly publisher: string;
  readonly version: string;
}

/** Plan for the managed application (patchable variant). */
export interface PlanPatchable {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
  readonly version?: string;
}

/** The managed application provider authorization. */
export interface ApplicationAuthorization {
  readonly principalId: string;
  readonly roleDefinitionId: string;
}

/** Managed application artifact. */
export interface ApplicationArtifact {
  readonly name: "NotSpecified" | "ViewDefinition" | "Authorizations" | "CustomRoleDefinition";
  readonly type: "NotSpecified" | "Template" | "Custom";
  readonly uri: string;
}

/** Managed application billing details definition. */
export interface ApplicationBillingDetailsDefinition {
  readonly resourceUsageId?: string;
}

/** The application client details tracking the creating/updating entity. */
export interface ApplicationClientDetails {
  readonly applicationId?: string;
  readonly oid?: string;
  readonly puid?: string;
}

/** The application package contact information. */
export interface ApplicationPackageContact {
  readonly contactName?: string;
  readonly email: string;
  readonly phone: string;
}

/** The appliance package support URLs. */
export interface ApplicationPackageSupportUrls {
  readonly governmentCloud?: string;
  readonly publicAzure?: string;
}

/** JIT approver definition. */
export interface JitApproverDefinition {
  readonly displayName?: string;
  readonly id: string;
  readonly type?: "user" | "group";
}

/** Managed application JIT access policy. */
export interface ApplicationJitAccessPolicy {
  readonly jitAccessEnabled: boolean;
  readonly jitApprovalMode?: "NotSpecified" | "AutoApprove" | "ManualApprove";
  readonly jitApprovers?: readonly JitApproverDefinition[];
  readonly maximumJitAccessDuration?: string;
}

/** The managed application properties. */
export interface ApplicationProperties {
  readonly applicationDefinitionId?: string;
  readonly artifacts?: readonly ApplicationArtifact[];
  readonly authorizations?: readonly ApplicationAuthorization[];
  readonly billingDetails?: ApplicationBillingDetailsDefinition;
  readonly createdBy?: ApplicationClientDetails;
  readonly customerSupport?: ApplicationPackageContact;
  readonly jitAccessPolicy?: ApplicationJitAccessPolicy;
  readonly managedResourceGroupId?: string;
  readonly managementMode?: ApplicationManagementMode;
  readonly outputs?: JsonObject;
  readonly parameters?: JsonObject;
  readonly provisioningState?: ProvisioningState;
  readonly publisherTenantId?: string;
  readonly supportUrls?: ApplicationPackageSupportUrls;
  readonly updatedBy?: ApplicationClientDetails;
}

/** The managed application properties (patchable variant). */
export interface ApplicationPropertiesPatchable {
  readonly applicationDefinitionId?: string;
  readonly managedResourceGroupId?: string;
  readonly outputs?: JsonObject;
  readonly parameters?: JsonObject;
  readonly provisioningState?: ProvisioningState;
}

/** Information about a managed application. */
export interface Application extends GenericResource {
  readonly identity?: Identity;
  readonly kind: string;
  readonly plan?: Plan;
  readonly properties: ApplicationProperties;
}

/** Information about a managed application (patchable variant). */
export interface ApplicationPatchable extends GenericResource {
  readonly identity?: Identity;
  readonly kind?: string;
  readonly plan?: PlanPatchable;
  readonly properties?: ApplicationPropertiesPatchable;
}

/** List of managed applications. */
export interface ApplicationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Application[];
}

/** Application definition artifact. */
export interface ApplicationDefinitionArtifact {
  readonly name: "NotSpecified" | "ApplicationResourceTemplate" | "CreateUiDefinition" | "MainTemplateParameters";
  readonly type: "NotSpecified" | "Template" | "Custom";
  readonly uri: string;
}

/** Managed application deployment policy. */
export interface ApplicationDeploymentPolicy {
  readonly deploymentMode: DeploymentMode;
}

/** Managed application locking policy. */
export interface ApplicationPackageLockingPolicyDefinition {
  readonly allowedActions?: readonly string[];
}

/** Managed application management policy. */
export interface ApplicationManagementPolicy {
  readonly mode?: ApplicationManagementMode;
}

/** Managed application notification endpoint. */
export interface ApplicationNotificationEndpoint {
  readonly uri: string;
}

/** Managed application notification policy. */
export interface ApplicationNotificationPolicy {
  readonly notificationEndpoints: readonly ApplicationNotificationEndpoint[];
}

/** Managed application policy. */
export interface ApplicationPolicy {
  readonly name?: string;
  readonly parameters?: string;
  readonly policyDefinitionId?: string;
}

/** The managed application definition properties. */
export interface ApplicationDefinitionProperties {
  readonly artifacts?: readonly ApplicationDefinitionArtifact[];
  readonly authorizations?: readonly ApplicationAuthorization[];
  readonly createUiDefinition?: JsonObject;
  readonly deploymentPolicy?: ApplicationDeploymentPolicy;
  readonly description?: string;
  readonly displayName?: string;
  readonly isEnabled?: boolean;
  readonly lockLevel: ApplicationLockLevel;
  readonly lockingPolicy?: ApplicationPackageLockingPolicyDefinition;
  readonly mainTemplate?: JsonObject;
  readonly managementPolicy?: ApplicationManagementPolicy;
  readonly notificationPolicy?: ApplicationNotificationPolicy;
  readonly packageFileUri?: string;
  readonly policies?: readonly ApplicationPolicy[];
}

/** Information about a managed application definition. */
export interface ApplicationDefinition extends GenericResource {
  readonly properties: ApplicationDefinitionProperties;
}

/** List of managed application definitions. */
export interface ApplicationDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApplicationDefinition[];
}

/** The JIT authorization policies. */
export interface JitAuthorizationPolicies {
  readonly principalId: string;
  readonly roleDefinitionId: string;
}

/** The JIT scheduling policies. */
export interface JitSchedulingPolicy {
  readonly duration: string;
  readonly startTime: string;
  readonly type: JitSchedulingType;
}

/** Information about JIT request properties. */
export interface JitRequestProperties {
  readonly applicationResourceId: string;
  readonly createdBy?: ApplicationClientDetails;
  readonly jitAuthorizationPolicies: readonly JitAuthorizationPolicies[];
  readonly jitRequestState?: JitRequestState;
  readonly jitSchedulingPolicy: JitSchedulingPolicy;
  readonly provisioningState?: ProvisioningState;
  readonly publisherTenantId?: string;
  readonly updatedBy?: ApplicationClientDetails;
}

/** Information about a JIT request definition. */
export interface JitRequestDefinition extends Resource {
  readonly properties?: JitRequestProperties;
}

/** Information about a JIT request (patchable variant). */
export interface JitRequestPatchable {
  readonly tags?: Record<string, string>;
}

/** List of JIT requests. */
export interface JitRequestDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly JitRequestDefinition[];
}

/** Error response explaining why an operation failed. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpStatus?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /**
   * Lazily resolves a bearer token. Concurrent calls share a single in-flight
   * resolution, so a burst of requests performs exactly one OAuth refresh.
   */
  getAccessToken?: () => Promise<string>;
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

/** Path parameters shared by every subscription-scoped list operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters shared by every resource-group scoped list operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters for named managed application definitions. */
export interface ApplicationDefinitionParams extends ResourceGroupParams {
  applicationDefinitionName: string;
}

/** Path parameters for named managed applications. */
export interface ApplicationParams extends ResourceGroupParams {
  applicationName: string;
}

/** Path parameters for named JIT requests. */
export interface JitRequestParams extends ResourceGroupParams {
  jitRequestName: string;
}

/** Path parameters for the by-id managed application operations. */
export interface ApplicationIdParams {
  applicationId: string;
  apiVersion?: string;
}

/** Options accepted by `ListOperations`. */
export interface ListOperationsParams {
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

/** Error thrown when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  readonly method: string;
  readonly path: string;
  readonly timeoutMs: number;

  constructor(method: string, path: string, timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms for ${method} ${path}`);
    this.name = "TimeoutError";
    this.method = method;
    this.path = path;
    this.timeoutMs = timeoutMs;
  }
}

/** Error thrown when the caller's AbortSignal cancels a request. */
export class AbortedError extends Error {
  constructor(method: string, path: string) {
    super(`Request aborted for ${method} ${path}`);
    this.name = "AbortError";
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isAborted(signal)) {
      reject(new AbortedError("sleep", "backoff"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new AbortedError("sleep", "backoff"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, status: number, ok: boolean): unknown {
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

function redactError(error: unknown, token: string | undefined): unknown {
  if (error instanceof Error) {
    const message = redactSecrets(error.message, token);
    if (message !== error.message) {
      const redacted = new Error(message);
      redacted.name = error.name;
      return redacted;
    }
  }
  return error;
}

function subPath(subscriptionId: string): string {
  return `/subscriptions/${encodePathSegment(subscriptionId, "subscriptionId")}`;
}

function rgPath(resourceGroupName: string, subscriptionId: string): string {
  return `${subPath(subscriptionId)}/resourceGroups/${encodePathSegment(resourceGroupName, "resourceGroupName")}`;
}

/** Parse a `Retry-After` header expressed either in seconds or as an HTTP date. */
function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) ? Math.max(0, seconds * 1000) : null;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - now);
}

/**
 * Typed client for the Azure Managed Applications Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.listOperations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly refreshToken: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly origin: string;

  constructor(options: ClientOptions = {}) {
    const parsed = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    const root = parsed.toString();
    this.baseUrl = root.endsWith("/") ? root.slice(0, -1) : root;
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    const getter = options.getAccessToken;
    this.refreshToken = getter === undefined ? undefined : createSingleFlight(getter);
    const headers = options.headers ?? {};
    for (const [name, value] of Object.entries(headers)) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /providers/Microsoft.Solutions/operations` — lists all of the available
   * Microsoft.Solutions REST API operations.
   */
  async listOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Solutions/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications` */
  async applicationsListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationListResult> {
    return this.request<ApplicationListResult>(
      "GET",
      `${subPath(params.subscriptionId)}/providers/Microsoft.Solutions/applications`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/jitRequests` */
  async jitRequestsListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JitRequestDefinitionListResult> {
    return this.request<JitRequestDefinitionListResult>(
      "GET",
      `${subPath(params.subscriptionId)}/providers/Microsoft.Solutions/jitRequests`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../providers/Microsoft.Solutions/applicationDefinitions` */
  async applicationDefinitionsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinitionListResult> {
    return this.request<ApplicationDefinitionListResult>(
      "GET",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/applicationDefinitions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../applicationDefinitions/{applicationDefinitionName}` */
  async applicationDefinitionsDelete(
    params: ApplicationDefinitionParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/applicationDefinitions/${encodePathSegment(params.applicationDefinitionName, "applicationDefinitionName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationDefinitions/{applicationDefinitionName}` */
  async applicationDefinitionsGet(
    params: ApplicationDefinitionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    return this.request<ApplicationDefinition>(
      "GET",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/applicationDefinitions/${encodePathSegment(params.applicationDefinitionName, "applicationDefinitionName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../applicationDefinitions/{applicationDefinitionName}` */
  async applicationDefinitionsCreateOrUpdate(
    params: ApplicationDefinitionParams & { body: ApplicationDefinition },
    options: RequestOptions = {}
  ): Promise<ApplicationDefinition> {
    const { body, ...rest } = params;
    return this.request<ApplicationDefinition>(
      "PUT",
      `${rgPath(rest.resourceGroupName, rest.subscriptionId)}/providers/Microsoft.Solutions/applicationDefinitions/${encodePathSegment(rest.applicationDefinitionName, "applicationDefinitionName")}`,
      { "api-version": rest.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../providers/Microsoft.Solutions/applications` (resource group scoped) */
  async applicationsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationListResult> {
    return this.request<ApplicationListResult>(
      "GET",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/applications`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../applications/{applicationName}` */
  async applicationsDelete(params: ApplicationParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/applications/${encodePathSegment(params.applicationName, "applicationName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationName}` */
  async applicationsGet(params: ApplicationParams, options: RequestOptions = {}): Promise<Application> {
    return this.request<Application>(
      "GET",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/applications/${encodePathSegment(params.applicationName, "applicationName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../applications/{applicationName}` */
  async applicationsUpdate(
    params: ApplicationParams & { body?: ApplicationPatchable },
    options: RequestOptions = {}
  ): Promise<Application> {
    const { body, ...rest } = params;
    return this.request<Application>(
      "PATCH",
      `${rgPath(rest.resourceGroupName, rest.subscriptionId)}/providers/Microsoft.Solutions/applications/${encodePathSegment(rest.applicationName, "applicationName")}`,
      { "api-version": rest.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../applications/{applicationName}` */
  async applicationsCreateOrUpdate(
    params: ApplicationParams & { body: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    const { body, ...rest } = params;
    return this.request<Application>(
      "PUT",
      `${rgPath(rest.resourceGroupName, rest.subscriptionId)}/providers/Microsoft.Solutions/applications/${encodePathSegment(rest.applicationName, "applicationName")}`,
      { "api-version": rest.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../applications/{applicationName}/refreshPermissions` */
  async applicationsRefreshPermissions(
    params: ApplicationParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/applications/${encodePathSegment(params.applicationName, "applicationName")}/refreshPermissions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../providers/Microsoft.Solutions/jitRequests` (resource group scoped) */
  async jitRequestsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<JitRequestDefinitionListResult> {
    return this.request<JitRequestDefinitionListResult>(
      "GET",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/jitRequests`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../jitRequests/{jitRequestName}` */
  async jitRequestsDelete(params: JitRequestParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/jitRequests/${encodePathSegment(params.jitRequestName, "jitRequestName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../jitRequests/{jitRequestName}` */
  async jitRequestsGet(
    params: JitRequestParams,
    options: RequestOptions = {}
  ): Promise<JitRequestDefinition> {
    return this.request<JitRequestDefinition>(
      "GET",
      `${rgPath(params.resourceGroupName, params.subscriptionId)}/providers/Microsoft.Solutions/jitRequests/${encodePathSegment(params.jitRequestName, "jitRequestName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../jitRequests/{jitRequestName}` */
  async jitRequestsUpdate(
    params: JitRequestParams & { body: JitRequestPatchable },
    options: RequestOptions = {}
  ): Promise<JitRequestDefinition> {
    const { body, ...rest } = params;
    return this.request<JitRequestDefinition>(
      "PATCH",
      `${rgPath(rest.resourceGroupName, rest.subscriptionId)}/providers/Microsoft.Solutions/jitRequests/${encodePathSegment(rest.jitRequestName, "jitRequestName")}`,
      { "api-version": rest.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../jitRequests/{jitRequestName}` */
  async jitRequestsCreateOrUpdate(
    params: JitRequestParams & { body: JitRequestDefinition },
    options: RequestOptions = {}
  ): Promise<JitRequestDefinition> {
    const { body, ...rest } = params;
    return this.request<JitRequestDefinition>(
      "PUT",
      `${rgPath(rest.resourceGroupName, rest.subscriptionId)}/providers/Microsoft.Solutions/jitRequests/${encodePathSegment(rest.jitRequestName, "jitRequestName")}`,
      { "api-version": rest.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE /{applicationId}` */
  async applicationsDeleteById(params: ApplicationIdParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      normalizeResourceId(params.applicationId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{applicationId}` */
  async applicationsGetById(params: ApplicationIdParams, options: RequestOptions = {}): Promise<Application> {
    return this.request<Application>(
      "GET",
      normalizeResourceId(params.applicationId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH /{applicationId}` */
  async applicationsUpdateById(
    params: ApplicationIdParams & { body?: ApplicationPatchable },
    options: RequestOptions = {}
  ): Promise<Application> {
    const { body, ...rest } = params;
    return this.request<Application>(
      "PATCH",
      normalizeResourceId(rest.applicationId),
      { "api-version": rest.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT /{applicationId}` */
  async applicationsCreateOrUpdateById(
    params: ApplicationIdParams & { body: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    const { body, ...rest } = params;
    return this.request<Application>(
      "PUT",
      normalizeResourceId(rest.applicationId),
      { "api-version": rest.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private async token(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.refreshToken !== undefined) {
      return this.refreshToken();
    }
    return undefined;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const caller = options.signal;
    if (isAborted(caller)) {
      throw new AbortedError(method, path);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(caller)) {
        throw new AbortedError(method, path);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      caller?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        token = await this.token();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          clearTimeout(timer);
          await sleep(delay, caller);
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(caller)) {
          throw new AbortedError(method, path);
        }
        if (timedOut) {
          const timeoutError = new TimeoutError(method, path, this.timeoutMs);
          if (attempt < this.maxRetries) {
            await sleep(this.baseDelayMs * (attempt + 1), caller);
            continue;
          }
          throw timeoutError;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), caller);
          continue;
        }
        throw redactError(error, token);
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw redactError(lastError, undefined);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== null) {
      return Math.min(retryAfter, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
