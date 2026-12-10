/**
 * Type definitions for the Google Cloud App Hub API (v1).
 *
 * Hand-written from the OpenAPI document; no code generation runtime.
 */

/** Standard Google API error envelope. */
export interface GoogleErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: Array<Record<string, unknown>>;
  };
}

/** The `Status` type defines a logical error model. */
export interface Status {
  code?: number;
  message?: string;
  details?: Array<Record<string, unknown>>;
}

/** A long-running operation. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** A generic empty message. */
export interface Empty {
  [key: string]: unknown;
}

/** The request message for Operations.CancelOperation. */
export interface CancelOperationRequest {
  [key: string]: unknown;
}

/** The response message for Operations.ListOperations. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** The response message for Locations.ListLocations. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Contact information of stakeholders. */
export interface ContactInfo {
  displayName?: string;
  email?: string;
}

/** Criticality of the Application, Service, or Workload. */
export interface Criticality {
  type?: "TYPE_UNSPECIFIED" | "MISSION_CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
}

/** Environment of the Application, Service, or Workload. */
export interface Environment {
  type?: "TYPE_UNSPECIFIED" | "PRODUCTION" | "STAGING" | "TEST" | "DEVELOPMENT";
}

/** Consumer provided attributes. */
export interface Attributes {
  criticality?: Criticality;
  environment?: Environment;
  developerOwners?: ContactInfo[];
  operatorOwners?: ContactInfo[];
  businessOwners?: ContactInfo[];
}

/** Scope of an application. */
export interface Scope {
  type?: "TYPE_UNSPECIFIED" | "REGIONAL";
}

/** Governance boundary for App Hub entities. */
export interface Application {
  name?: string;
  displayName?: string;
  description?: string;
  attributes?: Attributes;
  scope?: Scope;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "ACTIVE" | "DELETING";
  uid?: string;
  createTime?: string;
  updateTime?: string;
}

/** Properties of an underlying cloud resource that can comprise a Service. */
export interface ServiceProperties {
  gcpProject?: string;
  location?: string;
  zone?: string;
}

/** Reference to an underlying networking resource that can comprise a Service. */
export interface ServiceReference {
  uri?: string;
}

/** App Hub data model for a discovered service. */
export interface Service {
  name?: string;
  displayName?: string;
  description?: string;
  attributes?: Attributes;
  discoveredService?: string;
  serviceProperties?: ServiceProperties;
  serviceReference?: ServiceReference;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "ACTIVE" | "DELETING" | "DETACHED";
  uid?: string;
  createTime?: string;
  updateTime?: string;
}

/** Properties of an underlying compute resource represented by the Workload. */
export interface WorkloadProperties {
  gcpProject?: string;
  location?: string;
  zone?: string;
}

/** Reference of an underlying compute resource represented by the Workload. */
export interface WorkloadReference {
  uri?: string;
}

/** App Hub data model for a discovered workload. */
export interface Workload {
  name?: string;
  displayName?: string;
  description?: string;
  attributes?: Attributes;
  discoveredWorkload?: string;
  workloadProperties?: WorkloadProperties;
  workloadReference?: WorkloadReference;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "ACTIVE" | "DELETING" | "DETACHED";
  uid?: string;
  createTime?: string;
  updateTime?: string;
}

/** Network/api interface that exposes functionality to clients. */
export interface DiscoveredService {
  name?: string;
  serviceProperties?: ServiceProperties;
  serviceReference?: ServiceReference;
}

/** A binary deployment discovered in a host project. */
export interface DiscoveredWorkload {
  name?: string;
  workloadProperties?: WorkloadProperties;
  workloadReference?: WorkloadReference;
}

/** Response for ListApplications. */
export interface ListApplicationsResponse {
  applications?: Application[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for ListServices. */
export interface ListServicesResponse {
  services?: Service[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for ListWorkloads. */
export interface ListWorkloadsResponse {
  workloads?: Workload[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for ListDiscoveredServices. */
export interface ListDiscoveredServicesResponse {
  discoveredServices?: DiscoveredService[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for ListDiscoveredWorkloads. */
export interface ListDiscoveredWorkloadsResponse {
  discoveredWorkloads?: DiscoveredWorkload[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Attachment from a service project to a host project. */
export interface ServiceProjectAttachment {
  name?: string;
  serviceProject?: string;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "ACTIVE" | "DELETING";
  uid?: string;
  createTime?: string;
}

/** Response for ListServiceProjectAttachments. */
export interface ListServiceProjectAttachmentsResponse {
  serviceProjectAttachments?: ServiceProjectAttachment[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for LookupServiceProjectAttachment. */
export interface LookupServiceProjectAttachmentResponse {
  serviceProjectAttachment?: ServiceProjectAttachment;
}

/** Request for DetachServiceProjectAttachment. */
export interface DetachServiceProjectAttachmentRequest {
  [key: string]: unknown;
}

/** Response for DetachServiceProjectAttachment. */
export interface DetachServiceProjectAttachmentResponse {
  [key: string]: unknown;
}

/** Represents a textual expression in the Common Expression Language. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates members with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Provides the configuration for logging a type of permissions. */
export interface AuditLogConfig {
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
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
  updateMask?: string;
}

/** Request message for `TestIamPermissions` method. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions` method. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}
