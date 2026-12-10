/**
 * TypeScript types for the Google Cloud Data Fusion API v1.
 *
 * Derived from the OpenAPI 3.0 document served at
 * https://datafusion.googleapis.com/
 * (specs/valid/apisguru-apis-googleapis.com-datafusion-v1-openapi.json).
 */

/** Generic JSON object used where the specification keeps a free-form object. */
export type JsonObject = Record<string, unknown>;

/** A field mask of the form `a,b.c`. */
export type FieldMask = string;

/** A generic empty message, returned by operations without a payload. */
export interface Empty {
  [key: string]: unknown;
}

/** The `Status` type defines a logical error model used by the API. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** This resource represents a long-running operation. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** The request message for Operations.CancelOperation. */
export interface CancelOperationRequest {
  [key: string]: unknown;
}

/** Request message for restarting a Data Fusion instance. */
export interface RestartInstanceRequest {
  [key: string]: unknown;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** The response message for Locations.ListLocations. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** The response message for Operations.ListOperations. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Identifies Data Fusion accelerators for an instance. */
export interface Accelerator {
  acceleratorType?: string;
  state?: string;
}

/** The crypto key configuration used by the CMEK feature. */
export interface CryptoKeyConfig {
  keyReference?: string;
}

/** Configuration for Private Service Connect connectivity. */
export interface PrivateServiceConnectConfig {
  networkAttachment?: string;
  unreachableCidrBlock?: string;
  effectiveUnreachableCidrBlock?: string;
}

/** Network configuration for a Data Fusion instance. */
export interface NetworkConfig {
  network?: string;
  ipAllocation?: string;
  connectionType?: string;
  privateServiceConnectConfig?: PrivateServiceConnectConfig;
}

/** Confirguration of PubSubEventWriter. */
export interface EventPublishConfig {
  enabled?: boolean;
  topic?: string;
}

/** Represents a Data Fusion instance. */
export interface Instance {
  name?: string;
  description?: string;
  type?: string;
  enableStackdriverLogging?: boolean;
  enableStackdriverMonitoring?: boolean;
  privateInstance?: boolean;
  networkConfig?: NetworkConfig;
  labels?: Record<string, string>;
  options?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  state?: string;
  stateMessage?: string;
  serviceEndpoint?: string;
  zone?: string;
  version?: string;
  serviceAccount?: string;
  displayName?: string;
  availableVersion?: Version[];
  apiEndpoint?: string;
  gcsBucket?: string;
  accelerators?: Accelerator[];
  p4ServiceAccount?: string;
  tenantProjectId?: string;
  dataprocServiceAccount?: string;
  enableRbac?: boolean;
  cryptoKeyConfig?: CryptoKeyConfig;
  disabledReason?: string[];
  eventPublishConfig?: EventPublishConfig;
  workforceIdentityServiceEndpoint?: string;
  satisfiesPzs?: boolean;
  patchRevision?: string;
  enableZoneSeparation?: boolean;
  dataplexDataLineageIntegrationEnabled?: boolean;
}

/** The Data Fusion version. */
export interface Version {
  versionNumber?: string;
  defaultVersion?: boolean;
  availableFeatures?: string[];
  type?: string;
}

/** Response message for the list instance request. */
export interface ListInstancesResponse {
  instances?: Instance[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response message for the list available versions request. */
export interface ListAvailableVersionsResponse {
  availableVersions?: Version[];
  nextPageToken?: string;
}

/** DNS peering configuration. */
export interface DnsPeering {
  name?: string;
  domain?: string;
  description?: string;
  targetProject?: string;
  targetNetwork?: string;
}

/** Response message for list DNS peerings. */
export interface ListDnsPeeringsResponse {
  dnsPeerings?: DnsPeering[];
  nextPageToken?: string;
}

/** Represents a textual expression in the CEL syntax. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates `members`, or principals, with a `role`. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Provides the configuration for logging a type of permissions. */
export interface AuditLogConfig {
  logType?: string;
  exemptedMembers?: string[];
}

/** Specifies the audit configuration for a service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** An Identity and Access Management (IAM) policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

/** Request message for `SetIamPolicy` method. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: FieldMask;
}

/** Request message for `TestIamPermissions` method. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions` method. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}
