/**
 * Hand-written TypeScript types for the subset of Google Access Context Manager
 * v1 payloads that the SDK and MCP server expose.
 */

/** A JSON object with unconstrained keys. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Any JSON-ish value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** The `Status` error model used inside long-running operations. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** A generic empty message. */
export type Empty = JsonObject;

/** A textual CEL expression. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** An `AccessPolicy` container for access levels and service perimeters. */
export interface AccessPolicy {
  name?: string;
  parent?: string;
  title?: string;
  scopes?: string[];
  etag?: string;
}

/** A condition required for a basic access level. */
export interface Condition {
  ipSubnetworks?: string[];
  members?: string[];
  negate?: boolean;
  regions?: string[];
  requiredAccessLevels?: string[];
  devicePolicy?: Record<string, unknown>;
  vpcNetworkSources?: Record<string, unknown>[];
}

/** A basic, condition-based access level. */
export interface BasicLevel {
  combiningFunction?: "AND" | "OR";
  conditions?: Condition[];
}

/** A CEL-based access level. */
export interface CustomLevel {
  expr?: Expr;
}

/** An `AccessLevel` label applied to requests. */
export interface AccessLevel {
  name?: string;
  title?: string;
  description?: string;
  basic?: BasicLevel;
  custom?: CustomLevel;
}

/** Configuration of a service perimeter. */
export interface ServicePerimeterConfig {
  resources?: string[];
  accessLevels?: string[];
  restrictedServices?: string[];
  egressPolicies?: Record<string, unknown>[];
  ingressPolicies?: Record<string, unknown>[];
  vpcAccessibleServices?: Record<string, unknown>;
}

/** A `ServicePerimeter` grouping resources under shared restrictions. */
export interface ServicePerimeter {
  name?: string;
  title?: string;
  description?: string;
  perimeterType?: "PERIMETER_TYPE_REGULAR" | "PERIMETER_TYPE_BRIDGE";
  status?: ServicePerimeterConfig;
  spec?: ServicePerimeterConfig;
  useExplicitDryRunSpec?: boolean;
}

/** An `AuthorizedOrgsDesc` authorization policy record. */
export interface AuthorizedOrgsDesc {
  name?: string;
  orgs?: string[];
  assetType?: string;
  authorizationType?: string;
  authorizationDirection?: string;
}

/** A context-aware access binding for a Google Workspace group. */
export interface GcpUserAccessBinding {
  name?: string;
  groupKey?: string;
  accessLevels?: string[];
  dryRunAccessLevels?: string[];
}

/** An IAM binding of members to a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** An audit log configuration entry. */
export interface AuditLogConfig {
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  exemptedMembers?: string[];
}

/** Audit configuration for one service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** An IAM policy document. */
export interface Policy {
  version?: number;
  etag?: string;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
}

/** Options accepted by `getIamPolicy`. */
export interface GetPolicyOptions {
  requestedPolicyVersion?: number;
}

/** Request body for `getIamPolicy`. */
export interface GetIamPolicyRequest {
  options?: GetPolicyOptions;
}

/** Request body for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request body for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response body for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Request body for `operations.cancel`. */
export type CancelOperationRequest = JsonObject;

/** Request body for `servicePerimeters.commit`. */
export interface CommitServicePerimetersRequest {
  etag?: string;
}

/** Request body for `accessLevels.replaceAll`. */
export interface ReplaceAccessLevelsRequest {
  accessLevels?: AccessLevel[];
  etag?: string;
}

/** Request body for `servicePerimeters.replaceAll`. */
export interface ReplaceServicePerimetersRequest {
  servicePerimeters?: ServicePerimeter[];
  etag?: string;
}

/** A VPC-SC supported service descriptor. */
export interface SupportedService {
  name?: string;
  title?: string;
  supportStage?: string;
  availableOnRestrictedVip?: boolean;
  knownLimitations?: boolean;
  supportedMethods?: MethodSelector[];
}

/** An allowed method or permission of a service. */
export interface MethodSelector {
  method?: string;
  permission?: string;
}

/** Response of `accessPolicies.list`. */
export interface ListAccessPoliciesResponse {
  accessPolicies?: AccessPolicy[];
  nextPageToken?: string;
}

/** Response of `accessLevels.list`. */
export interface ListAccessLevelsResponse {
  accessLevels?: AccessLevel[];
  nextPageToken?: string;
}

/** Response of `servicePerimeters.list`. */
export interface ListServicePerimetersResponse {
  servicePerimeters?: ServicePerimeter[];
  nextPageToken?: string;
}

/** Response of `authorizedOrgsDescs.list`. */
export interface ListAuthorizedOrgsDescsResponse {
  authorizedOrgsDescs?: AuthorizedOrgsDesc[];
  nextPageToken?: string;
}

/** Response of `gcpUserAccessBindings.list`. */
export interface ListGcpUserAccessBindingsResponse {
  gcpUserAccessBindings?: GcpUserAccessBinding[];
  nextPageToken?: string;
}

/** Response of `services.list`. */
export interface ListSupportedServicesResponse {
  supportedServices?: SupportedService[];
  nextPageToken?: string;
}

/** Response of `operations.list`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Device restrictions attached to a `Condition`. */
export interface DevicePolicy {
  requireScreenlock?: boolean;
  allowedEncryptionStatuses?: string[];
  allowedDeviceManagementLevels?: string[];
  osConstraints?: OsConstraint[];
  requireAdminApproval?: boolean;
  requireCorpOwned?: boolean;
}

/** An OS constraint for a device policy. */
export interface OsConstraint {
  osType?: string;
  minimumVersion?: string;
  requireVerifiedChromeOs?: boolean;
}
