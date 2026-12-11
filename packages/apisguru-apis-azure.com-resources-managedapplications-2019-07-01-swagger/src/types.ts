/*
 * Static type surface of the Managed Applications SDK: OpenAPI models,
 * operation parameter bags and client option shapes. Type-only, so the
 * minified bundle carries none of it.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** Arguments accepted by the table-driven `call` dispatcher. */
export interface CallArgs {
  subscriptionId?: string;
  resourceGroupName?: string;
  applicationName?: string;
  applicationDefinitionName?: string;
  jitRequestName?: string;
  applicationId?: string;
  apiVersion?: string;
  body?: unknown;
}
