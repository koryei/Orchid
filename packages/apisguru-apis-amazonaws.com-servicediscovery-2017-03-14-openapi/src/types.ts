/**
 * Type declarations for the AWS Cloud Map SDK. Every declaration here is
 * erased at build time, so the runtime bundle stays tiny.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for the Cloud Map client. */
export interface ServiceDiscoveryClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Amazon Resource Name of a Cloud Map resource. */
export type Arn = string;
/** Identifier of a namespace, service, instance or operation. */
export type ResourceId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned by a paginated call. */
export type MaxResults = number;
/** Timestamp serialised as a date-time string. */
export type Timestamp = string;
/** Free-form attribute map attached to an instance. */
export type Attributes = Record<string, string>;
/** A description of a resource. */
export type ResourceDescription = string;

/** Namespace discovery type. */
export type NamespaceType = "DNS_PUBLIC" | "DNS_PRIVATE" | "HTTP";
/** Service discovery type. */
export type ServiceType = "HTTP" | "DNS_HTTP" | "DNS";
/** Route 53 record type created for a service. */
export type RecordType = "SRV" | "A" | "AAAA" | "CNAME";
/** Routing policy applied to the created records. */
export type RoutingPolicy = "MULTIVALUE" | "WEIGHTED";
/** Health check protocol. */
export type HealthCheckType = "HTTP" | "HTTPS" | "TCP";
/** Health status of an instance. */
export type HealthStatus = "HEALTHY" | "UNHEALTHY" | "UNKNOWN";
/** Health status filter accepted by DiscoverInstances. */
export type HealthStatusFilter = "HEALTHY" | "UNHEALTHY" | "ALL" | "HEALTHY_OR_ELSE_ALL";
/** Custom health status settable on an instance. */
export type CustomHealthStatus = "HEALTHY" | "UNHEALTHY";
/** Type of an asynchronous operation. */
export type OperationType =
  | "CREATE_NAMESPACE"
  | "DELETE_NAMESPACE"
  | "UPDATE_NAMESPACE"
  | "UPDATE_SERVICE"
  | "REGISTER_INSTANCE"
  | "DEREGISTER_INSTANCE";
/** Status of an asynchronous operation. */
export type OperationStatus = "SUBMITTED" | "PENDING" | "SUCCESS" | "FAIL";
/** Operator used by list filters. */
export type FilterCondition = "EQ" | "IN" | "BETWEEN" | "BEGINS_WITH";
/** Name of a namespace list filter. */
export type NamespaceFilterName = "TYPE" | "NAME" | "HTTP_NAME";
/** Name of an operation list filter. */
export type OperationFilterName = "NAMESPACE_ID" | "SERVICE_ID" | "STATUS" | "TYPE" | "UPDATE_DATE";
/** Name of a service list filter. */
export type ServiceFilterName = "NAMESPACE_ID";

/** A key-value pair applied to a resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** One or more tags. */
export type TagList = Tag[];

/** One DNS record configuration of a service. */
export interface DnsRecord {
  Type: RecordType;
  TTL: number;
}

/** DNS configuration of a service. */
export interface DnsConfig {
  NamespaceId?: ResourceId;
  RoutingPolicy?: RoutingPolicy;
  DnsRecords: DnsRecord[];
}

/** Route 53 health check configuration of a service. */
export interface HealthCheckConfig {
  Type: HealthCheckType;
  ResourcePath?: string;
  FailureThreshold?: number;
}

/** Custom health check configuration of a service. */
export interface HealthCheckCustomConfig {
  FailureThreshold?: number;
}

/** Start of Authority record settings of a hosted zone. */
export interface SOA {
  TTL: number;
}

/** DNS properties of a namespace. */
export interface DnsProperties {
  HostedZoneId?: ResourceId;
  SOA?: SOA;
}

/** HTTP properties of a namespace. */
export interface HttpProperties {
  HttpName?: string;
}

/** Properties specific to a namespace type. */
export interface NamespaceProperties {
  DnsProperties?: DnsProperties;
  HttpProperties?: HttpProperties;
}

/** A namespace summary returned by ListNamespaces. */
export interface NamespaceSummary {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: string;
  Type?: NamespaceType;
  Description?: ResourceDescription;
  ServiceCount?: number;
  Properties?: NamespaceProperties;
  CreateDate?: Timestamp;
}

/** A full namespace description. */
export interface Namespace {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: string;
  Type?: NamespaceType;
  Description?: ResourceDescription;
  ServiceCount?: number;
  Properties?: NamespaceProperties;
  CreateDate?: Timestamp;
  CreatorRequestId?: ResourceId;
}

/** A service description. */
export interface Service {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: string;
  NamespaceId?: ResourceId;
  Description?: ResourceDescription;
  InstanceCount?: number;
  DnsConfig?: DnsConfig;
  Type?: ServiceType;
  HealthCheckConfig?: HealthCheckConfig;
  HealthCheckCustomConfig?: HealthCheckCustomConfig;
  CreateDate?: Timestamp;
  CreatorRequestId?: ResourceId;
}

/** A service summary returned by ListServices. */
export interface ServiceSummary {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: string;
  Type?: ServiceType;
  Description?: ResourceDescription;
  InstanceCount?: number;
  DnsConfig?: DnsConfig;
  HealthCheckConfig?: HealthCheckConfig;
  HealthCheckCustomConfig?: HealthCheckCustomConfig;
  CreateDate?: Timestamp;
}

/** An instance description. */
export interface Instance {
  Id: ResourceId;
  CreatorRequestId?: ResourceId;
  Attributes?: Attributes;
}

/** An instance summary returned by ListInstances. */
export interface InstanceSummary {
  Id?: ResourceId;
  Attributes?: Attributes;
}

/** An instance summary returned by DiscoverInstances. */
export interface HttpInstanceSummary {
  InstanceId?: ResourceId;
  NamespaceName?: string;
  ServiceName?: string;
  HealthStatus?: HealthStatus;
  Attributes?: Attributes;
}

/** An asynchronous operation description. */
export interface Operation {
  Id?: string;
  Type?: OperationType;
  Status?: OperationStatus;
  ErrorMessage?: string;
  ErrorCode?: string;
  CreateDate?: Timestamp;
  UpdateDate?: Timestamp;
  Targets?: Record<string, ResourceId>;
}

/** An operation summary returned by ListOperations. */
export interface OperationSummary {
  Id?: string;
  Status?: OperationStatus;
}

/** Namespace list filter. */
export interface NamespaceFilter {
  Name: NamespaceFilterName;
  Values: string[];
  Condition?: FilterCondition;
}

/** Operation list filter. */
export interface OperationFilter {
  Name: OperationFilterName;
  Values: string[];
  Condition?: FilterCondition;
}

/** Service list filter. */
export interface ServiceFilter {
  Name: ServiceFilterName;
  Values: string[];
  Condition?: FilterCondition;
}

/** Private DNS namespace properties supplied on create. */
export interface PrivateDnsNamespaceProperties {
  DnsProperties: { SOA: SOA };
}

/** Public DNS namespace properties supplied on create. */
export interface PublicDnsNamespaceProperties {
  DnsProperties: { SOA: SOA };
}

/** Updated HTTP namespace properties. */
export interface HttpNamespaceChange {
  Description: ResourceDescription;
}

/** Updated private DNS namespace properties. */
export interface PrivateDnsNamespaceChange {
  Description?: ResourceDescription;
  Properties?: { DnsProperties: { SOA: { TTL: number } } };
}

/** Updated public DNS namespace properties. */
export interface PublicDnsNamespaceChange {
  Description?: ResourceDescription;
  Properties?: { DnsProperties: { SOA: { TTL: number } } };
}

/** Changed settings of a service. */
export interface ServiceChange {
  Description?: ResourceDescription;
  DnsConfig?: { DnsRecords: DnsRecord[] };
  HealthCheckConfig?: HealthCheckConfig;
}
