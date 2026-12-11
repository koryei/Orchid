/**
 * Request and response payload types for the AWS Cloud Map SDK, one pair per
 * OpenAPI operation. All declarations are erased at build time.
 */
import type {
  Arn,
  Attributes,
  CustomHealthStatus,
  DnsConfig,
  HealthCheckConfig,
  HealthCheckCustomConfig,
  HealthStatusFilter,
  HttpInstanceSummary,
  HttpNamespaceChange,
  Instance,
  InstanceSummary,
  JsonObject,
  MaxResults,
  Namespace,
  NamespaceFilter,
  NamespaceSummary,
  NextToken,
  Operation,
  OperationFilter,
  OperationSummary,
  PrivateDnsNamespaceChange,
  PrivateDnsNamespaceProperties,
  PublicDnsNamespaceChange,
  PublicDnsNamespaceProperties,
  ResourceDescription,
  ResourceId,
  Service,
  ServiceChange,
  ServiceFilter,
  ServiceSummary,
  TagList,
} from "./types";

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

export interface CreateHttpNamespaceRequest extends JsonObject {
  Name: string;
  CreatorRequestId?: ResourceId;
  Description?: ResourceDescription;
  Tags?: TagList;
}

export interface CreateHttpNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface CreatePrivateDnsNamespaceRequest extends JsonObject {
  Name: string;
  CreatorRequestId?: ResourceId;
  Description?: ResourceDescription;
  Vpc: ResourceId;
  Tags?: TagList;
  Properties?: PrivateDnsNamespaceProperties;
}

export interface CreatePrivateDnsNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface CreatePublicDnsNamespaceRequest extends JsonObject {
  Name: string;
  CreatorRequestId?: ResourceId;
  Description?: ResourceDescription;
  Tags?: TagList;
  Properties?: PublicDnsNamespaceProperties;
}

export interface CreatePublicDnsNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface CreateServiceRequest extends JsonObject {
  Name: string;
  NamespaceId?: ResourceId;
  CreatorRequestId?: ResourceId;
  Description?: ResourceDescription;
  DnsConfig?: DnsConfig;
  HealthCheckConfig?: HealthCheckConfig;
  HealthCheckCustomConfig?: HealthCheckCustomConfig;
  Tags?: TagList;
  Type?: "HTTP";
}

export interface CreateServiceResponse extends JsonObject {
  Service?: Service;
}

export interface DeleteNamespaceRequest extends JsonObject {
  Id: ResourceId;
}

export interface DeleteNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface DeleteServiceRequest extends JsonObject {
  Id: ResourceId;
}

export interface DeleteServiceResponse extends JsonObject {}

export interface DeregisterInstanceRequest extends JsonObject {
  ServiceId: ResourceId;
  InstanceId: ResourceId;
}

export interface DeregisterInstanceResponse extends JsonObject {
  OperationId?: string;
}

export interface DiscoverInstancesRequest extends JsonObject {
  NamespaceName: string;
  ServiceName: string;
  MaxResults?: number;
  QueryParameters?: Attributes;
  OptionalParameters?: Attributes;
  HealthStatus?: HealthStatusFilter;
}

export interface DiscoverInstancesResponse extends JsonObject {
  Instances?: HttpInstanceSummary[];
}

export interface GetInstanceRequest extends JsonObject {
  ServiceId: ResourceId;
  InstanceId: ResourceId;
}

export interface GetInstanceResponse extends JsonObject {
  Instance?: Instance;
}

export interface GetInstancesHealthStatusRequest extends JsonObject {
  ServiceId: ResourceId;
  Instances?: ResourceId[];
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface GetInstancesHealthStatusResponse extends JsonObject {
  Status?: Record<string, string>;
  NextToken?: NextToken;
}

export interface GetNamespaceRequest extends JsonObject {
  Id: ResourceId;
}

export interface GetNamespaceResponse extends JsonObject {
  Namespace?: Namespace;
}

export interface GetOperationRequest extends JsonObject {
  OperationId: ResourceId;
}

export interface GetOperationResponse extends JsonObject {
  Operation?: Operation;
}

export interface GetServiceRequest extends JsonObject {
  Id: ResourceId;
}

export interface GetServiceResponse extends JsonObject {
  Service?: Service;
}

export interface ListInstancesRequest extends JsonObject {
  ServiceId: ResourceId;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListInstancesResponse extends JsonObject {
  Instances?: InstanceSummary[];
  NextToken?: NextToken;
}

export interface ListNamespacesRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  Filters?: NamespaceFilter[];
}

export interface ListNamespacesResponse extends JsonObject {
  Namespaces?: NamespaceSummary[];
  NextToken?: NextToken;
}

export interface ListOperationsRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  Filters?: OperationFilter[];
}

export interface ListOperationsResponse extends JsonObject {
  Operations?: OperationSummary[];
  NextToken?: NextToken;
}

export interface ListServicesRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  Filters?: ServiceFilter[];
}

export interface ListServicesResponse extends JsonObject {
  Services?: ServiceSummary[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceARN: Arn;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: TagList;
}

export interface RegisterInstanceRequest extends JsonObject {
  ServiceId: ResourceId;
  InstanceId: string;
  CreatorRequestId?: ResourceId;
  Attributes: Attributes;
}

export interface RegisterInstanceResponse extends JsonObject {
  OperationId?: string;
}

export interface TagResourceRequest extends JsonObject {
  ResourceARN: Arn;
  Tags: TagList;
}

export interface TagResourceResponse extends JsonObject {}

export interface UntagResourceRequest extends JsonObject {
  ResourceARN: Arn;
  TagKeys: string[];
}

export interface UntagResourceResponse extends JsonObject {}

export interface UpdateHttpNamespaceRequest extends JsonObject {
  Id: ResourceId;
  UpdaterRequestId?: ResourceId;
  Namespace: HttpNamespaceChange;
}

export interface UpdateHttpNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface UpdateInstanceCustomHealthStatusRequest extends JsonObject {
  ServiceId: ResourceId;
  InstanceId: ResourceId;
  Status: CustomHealthStatus;
}

export interface UpdatePrivateDnsNamespaceRequest extends JsonObject {
  Id: ResourceId;
  UpdaterRequestId?: ResourceId;
  Namespace: PrivateDnsNamespaceChange;
}

export interface UpdatePrivateDnsNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface UpdatePublicDnsNamespaceRequest extends JsonObject {
  Id: ResourceId;
  UpdaterRequestId?: ResourceId;
  Namespace: PublicDnsNamespaceChange;
}

export interface UpdatePublicDnsNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface UpdateServiceRequest extends JsonObject {
  Id: ResourceId;
  Service: ServiceChange;
}

export interface UpdateServiceResponse extends JsonObject {
  OperationId?: string;
}
