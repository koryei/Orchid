/**
 * Zero-dependency TypeScript SDK for Amazon Route 53 Resolver (2018-04-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is an AWS JSON 1.1 POST to the service
 * root carrying an `X-Amz-Target` header and an optional JSON body.
 */
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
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

/** Configuration for {@link Route53ResolverClient}. */
export interface Route53ResolverClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class Route53ResolverApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "Route53ResolverApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://route53resolver.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "Route53Resolver";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Opaque resource identifier such as `rslvr-in-0123456789abcdef0`. */
export type ResourceId = string;
/** Amazon Resource Name. */
export type Arn = string;
/** Friendly resource name. */
export type Name = string;
/** Idempotency token identifying a create request. */
export type CreatorRequestId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results in one page. */
export type MaxResults = number;
/** Additional status text returned by the service. */
export type StatusMessage = string;
/** Twelve-digit AWS account id. */
export type AccountId = string;
/** RFC 3339 timestamp string. */
export type Rfc3339TimeString = string;
/** IPv4 address. */
export type Ip = string;
/** IPv6 address. */
export type Ipv6 = string;
/** Subnet identifier. */
export type SubnetId = string;
/** Numeric rule priority. */
export type Priority = number;
/** Boolean flag encoded by the service as a JSON boolean. */
export type BooleanValue = boolean;
/** Counter value. */
export type Count = number;
/** Non-negative integer. */
export type Unsigned = number;
/** Tag key. */
export type TagKey = string;
/** Tag value. */
export type TagValue = string;
/** Domain name handled by a Resolver rule. */
export type DomainName = string;
/** ARN of a query-log destination such as an S3 bucket. */
export type DestinationArn = string;
/** ARN of an Outpost. */
export type OutpostArn = string;
/** EC2 instance type used by a Resolver on an Outpost. */
export type OutpostInstanceType = string;
/** Name of a Resolver on an Outpost. */
export type OutpostResolverName = string;
/** Number of EC2 instances backing a Resolver on an Outpost. */
export type InstanceCount = number;
/** S3 URL of a file of firewall domains. */
export type DomainListFileUrl = string;
/** Name of a list filter. */
export type FilterName = string;
/** One value of a list filter. */
export type FilterValue = string;
/** Field a list operation can sort by. */
export type SortByKey = string;

/** Action DNS Firewall takes on a matching query. */
export type Action = "ALLOW" | "BLOCK" | "ALERT";
/** Whether a resource may be modified. */
export type MutationProtectionStatus = "ENABLED" | "DISABLED";
/** Response sent when a rule blocks a query. */
export type BlockResponse = "NODATA" | "NXDOMAIN" | "OVERRIDE";
/** DNS record type used by a block override. */
export type BlockOverrideDnsType = "CNAME";
/** Autodefined reverse lookup setting. */
export type AutodefinedReverseFlag = "ENABLE" | "DISABLE" | "USE_LOCAL_RESOURCE_SETTING";
/** DNS Firewall fail-open behaviour. */
export type FirewallFailOpenStatus = "ENABLED" | "DISABLED" | "USE_LOCAL_RESOURCE_SETTING";
/** Import operation for firewall domains. */
export type FirewallDomainImportOperation = "REPLACE";
/** Update operation for firewall domains. */
export type FirewallDomainUpdateOperation = "ADD" | "REMOVE" | "REPLACE";
/** Status of a firewall domain list. */
export type FirewallDomainListStatus =
  | "COMPLETE"
  | "COMPLETE_IMPORT_FAILED"
  | "IMPORTING"
  | "DELETING"
  | "UPDATING";
/** Status of a firewall rule group. */
export type FirewallRuleGroupStatus = "COMPLETE" | "DELETING" | "UPDATING";
/** Status of a firewall rule group association. */
export type FirewallRuleGroupAssociationStatus = "COMPLETE" | "DELETING" | "UPDATING";
/** Whether a resource is shared through RAM. */
export type ShareStatus = "NOT_SHARED" | "SHARED_WITH_ME" | "SHARED_BY_ME";
/** Status of autodefined reverse lookups. */
export type ResolverAutodefinedReverseStatus =
  | "ENABLING"
  | "ENABLED"
  | "DISABLING"
  | "DISABLED"
  | "UPDATING_TO_USE_LOCAL_RESOURCE_SETTING"
  | "USE_LOCAL_RESOURCE_SETTING";
/** DNSSEC validation status. */
export type ResolverDNSSECValidationStatus =
  | "ENABLING"
  | "ENABLED"
  | "DISABLING"
  | "DISABLED"
  | "UPDATING_TO_USE_LOCAL_RESOURCE_SETTING"
  | "USE_LOCAL_RESOURCE_SETTING";
/** Direction of a Resolver endpoint. */
export type ResolverEndpointDirection = "INBOUND" | "OUTBOUND";
/** Status of a Resolver endpoint. */
export type ResolverEndpointStatus =
  | "CREATING"
  | "OPERATIONAL"
  | "UPDATING"
  | "AUTO_RECOVERING"
  | "ACTION_NEEDED"
  | "DELETING";
/** IP address family served by an endpoint. */
export type ResolverEndpointType = "IPV6" | "IPV4" | "DUALSTACK";
/** Status of a query logging configuration. */
export type ResolverQueryLogConfigStatus = "CREATING" | "CREATED" | "DELETING" | "FAILED";
/** Status of a query logging association. */
export type ResolverQueryLogConfigAssociationStatus =
  | "CREATING"
  | "ACTIVE"
  | "ACTION_NEEDED"
  | "DELETING"
  | "FAILED";
/** Error of a failed query logging association. */
export type ResolverQueryLogConfigAssociationError =
  | "NONE"
  | "DESTINATION_NOT_FOUND"
  | "ACCESS_DENIED"
  | "INTERNAL_SERVICE_ERROR";
/** Status of a Resolver rule. */
export type ResolverRuleStatus = "COMPLETE" | "DELETING" | "UPDATING" | "FAILED";
/** Status of a Resolver rule association. */
export type ResolverRuleAssociationStatus =
  | "CREATING"
  | "COMPLETE"
  | "DELETING"
  | "FAILED"
  | "OVERRIDDEN";
/** Behaviour of a Resolver rule. */
export type RuleTypeOption = "FORWARD" | "SYSTEM" | "RECURSIVE";
/** Order applied to a sorted list. */
export type SortOrder = "ASCENDING" | "DESCENDING";
/** Status of a Resolver on an Outpost. */
export type OutpostResolverStatus =
  | "CREATING"
  | "OPERATIONAL"
  | "UPDATING"
  | "DELETING"
  | "ACTION_NEEDED"
  | "FAILED_CREATION"
  | "FAILED_DELETION";
/** DNSSEC validation request value. */
export type Validation = "ENABLE" | "DISABLE" | "USE_LOCAL_RESOURCE_SETTING";
/** Status of one endpoint IP address. */
export type IpAddressStatus =
  | "CREATING"
  | "FAILED_CREATION"
  | "ATTACHING"
  | "ATTACHED"
  | "REMAP_DETACHING"
  | "REMAP_ATTACHING"
  | "DETACHING"
  | "FAILED_RESOURCE_GONE"
  | "DELETING"
  | "DELETE_FAILED_FAS_EXPIRED"
  | "UPDATING"
  | "UPDATE_FAILED";

/** One tag applied to a Resolver resource. */
export interface Tag {
  Key: TagKey;
  Value: TagValue;
}

/** One name/values pair used to filter a list operation. */
export interface Filter {
  Name?: FilterName;
  Values?: FilterValue[];
}

/** Forwarding target of a Resolver rule. */
export interface TargetAddress {
  Ip?: Ip;
  Port?: number;
  Ipv6?: Ipv6;
}

/** IP address requested when creating a Resolver endpoint. */
export interface IpAddressRequest {
  SubnetId: SubnetId;
  Ip?: Ip;
  Ipv6?: Ipv6;
}

/** IP address to change on a Resolver endpoint. */
export interface IpAddressUpdate {
  IpId?: ResourceId;
  SubnetId?: SubnetId;
  Ip?: Ip;
  Ipv6?: Ipv6;
}

/** IPv6 address to attach to an existing endpoint IP. */
export interface UpdateIpAddress {
  IpId: ResourceId;
  Ipv6: Ipv6;
}

/** One IP address used by a Resolver endpoint. */
export interface IpAddressResponse {
  IpId?: ResourceId;
  SubnetId?: SubnetId;
  Ip?: Ip;
  Ipv6?: Ipv6;
  Status?: IpAddressStatus;
  StatusMessage?: StatusMessage;
  CreationTime?: Rfc3339TimeString;
  ModificationTime?: Rfc3339TimeString;
}

/** Inbound or outbound Resolver endpoint. */
export interface ResolverEndpoint {
  Id?: ResourceId;
  CreatorRequestId?: CreatorRequestId;
  Arn?: Arn;
  Name?: Name;
  SecurityGroupIds?: ResourceId[];
  Direction?: ResolverEndpointDirection;
  IpAddressCount?: number;
  HostVPCId?: ResourceId;
  Status?: ResolverEndpointStatus;
  StatusMessage?: StatusMessage;
  CreationTime?: Rfc3339TimeString;
  ModificationTime?: Rfc3339TimeString;
  ResolverEndpointType?: ResolverEndpointType;
  OutpostArn?: OutpostArn;
  PreferredInstanceType?: OutpostInstanceType;
}

/** Forwarding rule defined for a VPC. */
export interface ResolverRule {
  Id?: ResourceId;
  CreatorRequestId?: CreatorRequestId;
  Arn?: Arn;
  DomainName?: DomainName;
  Status?: ResolverRuleStatus;
  StatusMessage?: StatusMessage;
  RuleType?: RuleTypeOption;
  Name?: Name;
  TargetIps?: TargetAddress[];
  ResolverEndpointId?: ResourceId;
  OwnerId?: AccountId;
  ShareStatus?: ShareStatus;
  CreationTime?: Rfc3339TimeString;
  ModificationTime?: Rfc3339TimeString;
}

/** Mutable settings of a Resolver rule. */
export interface ResolverRuleConfig {
  Name?: Name;
  TargetIps?: TargetAddress[];
  ResolverEndpointId?: ResourceId;
}

/** Association between a Resolver rule and a VPC. */
export interface ResolverRuleAssociation {
  Id?: ResourceId;
  ResolverRuleId?: ResourceId;
  Name?: Name;
  VPCId?: ResourceId;
  Status?: ResolverRuleAssociationStatus;
  StatusMessage?: StatusMessage;
}

/** Query logging configuration. */
export interface ResolverQueryLogConfig {
  Id?: ResourceId;
  OwnerId?: AccountId;
  Status?: ResolverQueryLogConfigStatus;
  ShareStatus?: ShareStatus;
  AssociationCount?: Count;
  Arn?: Arn;
  Name?: Name;
  DestinationArn?: DestinationArn;
  CreatorRequestId?: CreatorRequestId;
  CreationTime?: Rfc3339TimeString;
}

/** Association between a VPC and a query logging configuration. */
export interface ResolverQueryLogConfigAssociation {
  Id?: ResourceId;
  ResolverQueryLogConfigId?: ResourceId;
  ResourceId?: ResourceId;
  Status?: ResolverQueryLogConfigAssociationStatus;
  Error?: ResolverQueryLogConfigAssociationError;
  ErrorMessage?: string;
  CreationTime?: Rfc3339TimeString;
}

/** DNS Firewall domain list. */
export interface FirewallDomainList {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: Name;
  DomainCount?: Unsigned;
  Status?: FirewallDomainListStatus;
  StatusMessage?: StatusMessage;
  ManagedOwnerName?: string;
  CreatorRequestId?: CreatorRequestId;
  CreationTime?: Rfc3339TimeString;
  ModificationTime?: Rfc3339TimeString;
}

/** DNS Firewall rule group. */
export interface FirewallRuleGroup {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: Name;
  RuleCount?: Unsigned;
  Status?: FirewallRuleGroupStatus;
  StatusMessage?: StatusMessage;
  OwnerId?: AccountId;
  CreatorRequestId?: CreatorRequestId;
  ShareStatus?: ShareStatus;
  CreationTime?: Rfc3339TimeString;
  ModificationTime?: Rfc3339TimeString;
}

/** One DNS Firewall rule. */
export interface FirewallRule {
  FirewallRuleGroupId?: ResourceId;
  FirewallDomainListId?: ResourceId;
  Name?: Name;
  Priority?: Priority;
  Action?: Action;
  BlockResponse?: BlockResponse;
  BlockOverrideDomain?: string;
  BlockOverrideDnsType?: BlockOverrideDnsType;
  BlockOverrideTtl?: Unsigned;
  CreatorRequestId?: CreatorRequestId;
  CreationTime?: Rfc3339TimeString;
  ModificationTime?: Rfc3339TimeString;
}

/** Association between a rule group and a VPC. */
export interface FirewallRuleGroupAssociation {
  Id?: ResourceId;
  Arn?: Arn;
  FirewallRuleGroupId?: ResourceId;
  VpcId?: ResourceId;
  Name?: Name;
  Priority?: Priority;
  MutationProtection?: MutationProtectionStatus;
  ManagedOwnerName?: string;
  Status?: FirewallRuleGroupAssociationStatus;
  StatusMessage?: StatusMessage;
  CreatorRequestId?: CreatorRequestId;
  CreationTime?: Rfc3339TimeString;
  ModificationTime?: Rfc3339TimeString;
}

/** DNS Firewall behaviour for one VPC. */
export interface FirewallConfig {
  Id?: ResourceId;
  ResourceId?: ResourceId;
  OwnerId?: AccountId;
  FirewallFailOpen?: FirewallFailOpenStatus;
}

/** Behaviour configuration of Resolver for one VPC. */
export interface ResolverConfig {
  Id?: ResourceId;
  ResourceId?: ResourceId;
  OwnerId?: AccountId;
  AutodefinedReverse?: ResolverAutodefinedReverseStatus;
}

/** DNSSEC validation configuration for one VPC. */
export interface ResolverDnssecConfig {
  Id?: ResourceId;
  OwnerId?: AccountId;
  ResourceId?: ResourceId;
  ValidationStatus?: ResolverDNSSECValidationStatus;
}

/** Resolver running on an Outpost. */
export interface OutpostResolver {
  Arn?: Arn;
  CreationTime?: Rfc3339TimeString;
  ModificationTime?: Rfc3339TimeString;
  CreatorRequestId?: CreatorRequestId;
  Id?: ResourceId;
  InstanceCount?: InstanceCount;
  PreferredInstanceType?: OutpostInstanceType;
  Name?: OutpostResolverName;
  Status?: OutpostResolverStatus;
  StatusMessage?: string;
  OutpostArn?: OutpostArn;
}

/** Minimal metadata for a firewall domain list. */
export interface FirewallDomainListMetadata {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: Name;
  CreatorRequestId?: CreatorRequestId;
  ManagedOwnerName?: string;
}

/** Minimal metadata for a firewall rule group. */
export interface FirewallRuleGroupMetadata {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: Name;
  OwnerId?: AccountId;
  CreatorRequestId?: CreatorRequestId;
  ShareStatus?: ShareStatus;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

export interface AssociateFirewallRuleGroupRequest extends JsonObject {
  CreatorRequestId: CreatorRequestId;
  FirewallRuleGroupId: ResourceId;
  VpcId: ResourceId;
  Priority: Priority;
  Name: Name;
  MutationProtection?: MutationProtectionStatus;
  Tags?: Tag[];
}

export interface AssociateFirewallRuleGroupResponse extends JsonObject {
  FirewallRuleGroupAssociation?: FirewallRuleGroupAssociation;
}

export interface AssociateResolverEndpointIpAddressRequest extends JsonObject {
  ResolverEndpointId: ResourceId;
  IpAddress: IpAddressUpdate;
}

export interface AssociateResolverEndpointIpAddressResponse extends JsonObject {
  ResolverEndpoint?: ResolverEndpoint;
}

export interface AssociateResolverQueryLogConfigRequest extends JsonObject {
  ResolverQueryLogConfigId: ResourceId;
  ResourceId: ResourceId;
}

export interface AssociateResolverQueryLogConfigResponse extends JsonObject {
  ResolverQueryLogConfigAssociation?: ResolverQueryLogConfigAssociation;
}

export interface AssociateResolverRuleRequest extends JsonObject {
  ResolverRuleId: ResourceId;
  Name?: Name;
  VPCId: ResourceId;
}

export interface AssociateResolverRuleResponse extends JsonObject {
  ResolverRuleAssociation?: ResolverRuleAssociation;
}

export interface CreateFirewallDomainListRequest extends JsonObject {
  CreatorRequestId: CreatorRequestId;
  Name: Name;
  Tags?: Tag[];
}

export interface CreateFirewallDomainListResponse extends JsonObject {
  FirewallDomainList?: FirewallDomainList;
}

export interface CreateFirewallRuleRequest extends JsonObject {
  CreatorRequestId: CreatorRequestId;
  FirewallRuleGroupId: ResourceId;
  FirewallDomainListId: ResourceId;
  Priority: Priority;
  Action: Action;
  BlockResponse?: BlockResponse;
  BlockOverrideDomain?: string;
  BlockOverrideDnsType?: BlockOverrideDnsType;
  BlockOverrideTtl?: number;
  Name: Name;
}

export interface CreateFirewallRuleResponse extends JsonObject {
  FirewallRule?: FirewallRule;
}

export interface CreateFirewallRuleGroupRequest extends JsonObject {
  CreatorRequestId: CreatorRequestId;
  Name: Name;
  Tags?: Tag[];
}

export interface CreateFirewallRuleGroupResponse extends JsonObject {
  FirewallRuleGroup?: FirewallRuleGroup;
}

export interface CreateOutpostResolverRequest extends JsonObject {
  CreatorRequestId: CreatorRequestId;
  Name: OutpostResolverName;
  InstanceCount?: InstanceCount;
  PreferredInstanceType: OutpostInstanceType;
  OutpostArn: OutpostArn;
  Tags?: Tag[];
}

export interface CreateOutpostResolverResponse extends JsonObject {
  OutpostResolver?: OutpostResolver;
}

export interface CreateResolverEndpointRequest extends JsonObject {
  CreatorRequestId: CreatorRequestId;
  Name?: Name;
  SecurityGroupIds: ResourceId[];
  Direction: ResolverEndpointDirection;
  IpAddresses: IpAddressRequest[];
  Tags?: Tag[];
  ResolverEndpointType?: ResolverEndpointType;
  OutpostArn?: OutpostArn;
  PreferredInstanceType?: OutpostInstanceType;
}

export interface CreateResolverEndpointResponse extends JsonObject {
  ResolverEndpoint?: ResolverEndpoint;
}

export interface CreateResolverQueryLogConfigRequest extends JsonObject {
  Name: Name;
  DestinationArn: DestinationArn;
  CreatorRequestId: CreatorRequestId;
  Tags?: Tag[];
}

export interface CreateResolverQueryLogConfigResponse extends JsonObject {
  ResolverQueryLogConfig?: ResolverQueryLogConfig;
}

export interface CreateResolverRuleRequest extends JsonObject {
  CreatorRequestId: CreatorRequestId;
  Name?: Name;
  RuleType: RuleTypeOption;
  DomainName: DomainName;
  TargetIps?: TargetAddress[];
  ResolverEndpointId?: ResourceId;
  Tags?: Tag[];
}

export interface CreateResolverRuleResponse extends JsonObject {
  ResolverRule?: ResolverRule;
}

export interface DeleteFirewallDomainListRequest extends JsonObject {
  FirewallDomainListId: ResourceId;
}

export interface DeleteFirewallDomainListResponse extends JsonObject {
  FirewallDomainList?: FirewallDomainList;
}

export interface DeleteFirewallRuleRequest extends JsonObject {
  FirewallRuleGroupId: ResourceId;
  FirewallDomainListId: ResourceId;
}

export interface DeleteFirewallRuleResponse extends JsonObject {
  FirewallRule?: FirewallRule;
}

export interface DeleteFirewallRuleGroupRequest extends JsonObject {
  FirewallRuleGroupId: ResourceId;
}

export interface DeleteFirewallRuleGroupResponse extends JsonObject {
  FirewallRuleGroup?: FirewallRuleGroup;
}

export interface DeleteOutpostResolverRequest extends JsonObject {
  Id: ResourceId;
}

export interface DeleteOutpostResolverResponse extends JsonObject {
  OutpostResolver?: OutpostResolver;
}

export interface DeleteResolverEndpointRequest extends JsonObject {
  ResolverEndpointId: ResourceId;
}

export interface DeleteResolverEndpointResponse extends JsonObject {
  ResolverEndpoint?: ResolverEndpoint;
}

export interface DeleteResolverQueryLogConfigRequest extends JsonObject {
  ResolverQueryLogConfigId: ResourceId;
}

export interface DeleteResolverQueryLogConfigResponse extends JsonObject {
  ResolverQueryLogConfig?: ResolverQueryLogConfig;
}

export interface DeleteResolverRuleRequest extends JsonObject {
  ResolverRuleId: ResourceId;
}

export interface DeleteResolverRuleResponse extends JsonObject {
  ResolverRule?: ResolverRule;
}

export interface DisassociateFirewallRuleGroupRequest extends JsonObject {
  FirewallRuleGroupAssociationId: ResourceId;
}

export interface DisassociateFirewallRuleGroupResponse extends JsonObject {
  FirewallRuleGroupAssociation?: FirewallRuleGroupAssociation;
}

export interface DisassociateResolverEndpointIpAddressRequest extends JsonObject {
  ResolverEndpointId: ResourceId;
  IpAddress: IpAddressUpdate;
}

export interface DisassociateResolverEndpointIpAddressResponse extends JsonObject {
  ResolverEndpoint?: ResolverEndpoint;
}

export interface DisassociateResolverQueryLogConfigRequest extends JsonObject {
  ResolverQueryLogConfigId: ResourceId;
  ResourceId: ResourceId;
}

export interface DisassociateResolverQueryLogConfigResponse extends JsonObject {
  ResolverQueryLogConfigAssociation?: ResolverQueryLogConfigAssociation;
}

export interface DisassociateResolverRuleRequest extends JsonObject {
  VPCId: ResourceId;
  ResolverRuleId: ResourceId;
}

export interface DisassociateResolverRuleResponse extends JsonObject {
  ResolverRuleAssociation?: ResolverRuleAssociation;
}

export interface GetFirewallConfigRequest extends JsonObject {
  ResourceId: ResourceId;
}

export interface GetFirewallConfigResponse extends JsonObject {
  FirewallConfig?: FirewallConfig;
}

export interface GetFirewallDomainListRequest extends JsonObject {
  FirewallDomainListId: ResourceId;
}

export interface GetFirewallDomainListResponse extends JsonObject {
  FirewallDomainList?: FirewallDomainList;
}

export interface GetFirewallRuleGroupRequest extends JsonObject {
  FirewallRuleGroupId: ResourceId;
}

export interface GetFirewallRuleGroupResponse extends JsonObject {
  FirewallRuleGroup?: FirewallRuleGroup;
}

export interface GetFirewallRuleGroupAssociationRequest extends JsonObject {
  FirewallRuleGroupAssociationId: ResourceId;
}

export interface GetFirewallRuleGroupAssociationResponse extends JsonObject {
  FirewallRuleGroupAssociation?: FirewallRuleGroupAssociation;
}

export interface GetFirewallRuleGroupPolicyRequest extends JsonObject {
  Arn: Arn;
}

export interface GetFirewallRuleGroupPolicyResponse extends JsonObject {
  FirewallRuleGroupPolicy?: string;
}

export interface GetOutpostResolverRequest extends JsonObject {
  Id: ResourceId;
}

export interface GetOutpostResolverResponse extends JsonObject {
  OutpostResolver?: OutpostResolver;
}

export interface GetResolverConfigRequest extends JsonObject {
  ResourceId: ResourceId;
}

export interface GetResolverConfigResponse extends JsonObject {
  ResolverConfig?: ResolverConfig;
}

export interface GetResolverDnssecConfigRequest extends JsonObject {
  ResourceId: ResourceId;
}

export interface GetResolverDnssecConfigResponse extends JsonObject {
  ResolverDNSSECConfig?: ResolverDnssecConfig;
}

export interface GetResolverEndpointRequest extends JsonObject {
  ResolverEndpointId: ResourceId;
}

export interface GetResolverEndpointResponse extends JsonObject {
  ResolverEndpoint?: ResolverEndpoint;
}

export interface GetResolverQueryLogConfigRequest extends JsonObject {
  ResolverQueryLogConfigId: ResourceId;
}

export interface GetResolverQueryLogConfigResponse extends JsonObject {
  ResolverQueryLogConfig?: ResolverQueryLogConfig;
}

export interface GetResolverQueryLogConfigAssociationRequest extends JsonObject {
  ResolverQueryLogConfigAssociationId: ResourceId;
}

export interface GetResolverQueryLogConfigAssociationResponse extends JsonObject {
  ResolverQueryLogConfigAssociation?: ResolverQueryLogConfigAssociation;
}

export interface GetResolverQueryLogConfigPolicyRequest extends JsonObject {
  Arn: Arn;
}

export interface GetResolverQueryLogConfigPolicyResponse extends JsonObject {
  ResolverQueryLogConfigPolicy?: string;
}

export interface GetResolverRuleRequest extends JsonObject {
  ResolverRuleId: ResourceId;
}

export interface GetResolverRuleResponse extends JsonObject {
  ResolverRule?: ResolverRule;
}

export interface GetResolverRuleAssociationRequest extends JsonObject {
  ResolverRuleAssociationId: ResourceId;
}

export interface GetResolverRuleAssociationResponse extends JsonObject {
  ResolverRuleAssociation?: ResolverRuleAssociation;
}

export interface GetResolverRulePolicyRequest extends JsonObject {
  Arn: Arn;
}

export interface GetResolverRulePolicyResponse extends JsonObject {
  ResolverRulePolicy?: string;
}

export interface ImportFirewallDomainsRequest extends JsonObject {
  FirewallDomainListId: ResourceId;
  Operation: FirewallDomainImportOperation;
  DomainFileUrl: DomainListFileUrl;
}

export interface ImportFirewallDomainsResponse extends JsonObject {
  Id?: ResourceId;
  Name?: Name;
  Status?: FirewallDomainListStatus;
  StatusMessage?: StatusMessage;
}

export interface ListFirewallConfigsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListFirewallConfigsResponse extends JsonObject {
  NextToken?: NextToken;
  FirewallConfigs?: FirewallConfig[];
}

export interface ListFirewallDomainListsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListFirewallDomainListsResponse extends JsonObject {
  NextToken?: NextToken;
  FirewallDomainLists?: FirewallDomainListMetadata[];
}

export interface ListFirewallDomainsRequest extends JsonObject {
  FirewallDomainListId: ResourceId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListFirewallDomainsResponse extends JsonObject {
  NextToken?: NextToken;
  Domains?: string[];
}

export interface ListFirewallRuleGroupAssociationsRequest extends JsonObject {
  FirewallRuleGroupId?: ResourceId;
  VpcId?: ResourceId;
  Priority?: Priority;
  Status?: FirewallRuleGroupAssociationStatus;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListFirewallRuleGroupAssociationsResponse extends JsonObject {
  NextToken?: NextToken;
  FirewallRuleGroupAssociations?: FirewallRuleGroupAssociation[];
}

export interface ListFirewallRuleGroupsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListFirewallRuleGroupsResponse extends JsonObject {
  NextToken?: NextToken;
  FirewallRuleGroups?: FirewallRuleGroupMetadata[];
}

export interface ListFirewallRulesRequest extends JsonObject {
  FirewallRuleGroupId: ResourceId;
  Priority?: Priority;
  Action?: Action;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListFirewallRulesResponse extends JsonObject {
  NextToken?: NextToken;
  FirewallRules?: FirewallRule[];
}

export interface ListOutpostResolversRequest extends JsonObject {
  OutpostArn?: OutpostArn;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListOutpostResolversResponse extends JsonObject {
  OutpostResolvers?: OutpostResolver[];
  NextToken?: NextToken;
}

export interface ListResolverConfigsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListResolverConfigsResponse extends JsonObject {
  NextToken?: NextToken;
  ResolverConfigs?: ResolverConfig[];
}

export interface ListResolverDnssecConfigsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  Filters?: Filter[];
}

export interface ListResolverDnssecConfigsResponse extends JsonObject {
  NextToken?: NextToken;
  ResolverDnssecConfigs?: ResolverDnssecConfig[];
}

export interface ListResolverEndpointIpAddressesRequest extends JsonObject {
  ResolverEndpointId: ResourceId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListResolverEndpointIpAddressesResponse extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  IpAddresses?: IpAddressResponse[];
}

export interface ListResolverEndpointsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  Filters?: Filter[];
}

export interface ListResolverEndpointsResponse extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  ResolverEndpoints?: ResolverEndpoint[];
}

export interface ListResolverQueryLogConfigAssociationsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  Filters?: Filter[];
  SortBy?: SortByKey;
  SortOrder?: SortOrder;
}

export interface ListResolverQueryLogConfigAssociationsResponse extends JsonObject {
  NextToken?: NextToken;
  TotalCount?: Count;
  TotalFilteredCount?: Count;
  ResolverQueryLogConfigAssociations?: ResolverQueryLogConfigAssociation[];
}

export interface ListResolverQueryLogConfigsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  Filters?: Filter[];
  SortBy?: SortByKey;
  SortOrder?: SortOrder;
}

export interface ListResolverQueryLogConfigsResponse extends JsonObject {
  NextToken?: NextToken;
  TotalCount?: Count;
  TotalFilteredCount?: Count;
  ResolverQueryLogConfigs?: ResolverQueryLogConfig[];
}

export interface ListResolverRuleAssociationsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  Filters?: Filter[];
}

export interface ListResolverRuleAssociationsResponse extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  ResolverRuleAssociations?: ResolverRuleAssociation[];
}

export interface ListResolverRulesRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  Filters?: Filter[];
}

export interface ListResolverRulesResponse extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  ResolverRules?: ResolverRule[];
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceArn: Arn;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
  NextToken?: NextToken;
}

export interface PutFirewallRuleGroupPolicyRequest extends JsonObject {
  Arn: Arn;
  FirewallRuleGroupPolicy: string;
}

export interface PutFirewallRuleGroupPolicyResponse extends JsonObject {
  ReturnValue?: boolean;
}

export interface PutResolverQueryLogConfigPolicyRequest extends JsonObject {
  Arn: Arn;
  ResolverQueryLogConfigPolicy: string;
}

export interface PutResolverQueryLogConfigPolicyResponse extends JsonObject {
  ReturnValue?: boolean;
}

export interface PutResolverRulePolicyRequest extends JsonObject {
  Arn: Arn;
  ResolverRulePolicy: string;
}

export interface PutResolverRulePolicyResponse extends JsonObject {
  ReturnValue?: boolean;
}

export interface TagResourceRequest extends JsonObject {
  ResourceArn: Arn;
  Tags: Tag[];
}

export type TagResourceResponse = EmptyResult;

export interface UntagResourceRequest extends JsonObject {
  ResourceArn: Arn;
  TagKeys: TagKey[];
}

export type UntagResourceResponse = EmptyResult;

export interface UpdateFirewallConfigRequest extends JsonObject {
  ResourceId: ResourceId;
  FirewallFailOpen: FirewallFailOpenStatus;
}

export interface UpdateFirewallConfigResponse extends JsonObject {
  FirewallConfig?: FirewallConfig;
}

export interface UpdateFirewallDomainsRequest extends JsonObject {
  FirewallDomainListId: ResourceId;
  Operation: FirewallDomainUpdateOperation;
  Domains: string[];
}

export interface UpdateFirewallDomainsResponse extends JsonObject {
  Id?: ResourceId;
  Name?: Name;
  Status?: FirewallDomainListStatus;
  StatusMessage?: StatusMessage;
}

export interface UpdateFirewallRuleRequest extends JsonObject {
  FirewallRuleGroupId: ResourceId;
  FirewallDomainListId: ResourceId;
  Priority?: Priority;
  Action?: Action;
  BlockResponse?: BlockResponse;
  BlockOverrideDomain?: string;
  BlockOverrideDnsType?: BlockOverrideDnsType;
  BlockOverrideTtl?: number;
  Name?: Name;
}

export interface UpdateFirewallRuleResponse extends JsonObject {
  FirewallRule?: FirewallRule;
}

export interface UpdateFirewallRuleGroupAssociationRequest extends JsonObject {
  FirewallRuleGroupAssociationId: ResourceId;
  Priority?: Priority;
  MutationProtection?: MutationProtectionStatus;
  Name?: Name;
}

export interface UpdateFirewallRuleGroupAssociationResponse extends JsonObject {
  FirewallRuleGroupAssociation?: FirewallRuleGroupAssociation;
}

export interface UpdateOutpostResolverRequest extends JsonObject {
  Id: ResourceId;
  Name?: OutpostResolverName;
  InstanceCount?: InstanceCount;
  PreferredInstanceType?: OutpostInstanceType;
}

export interface UpdateOutpostResolverResponse extends JsonObject {
  OutpostResolver?: OutpostResolver;
}

export interface UpdateResolverConfigRequest extends JsonObject {
  ResourceId: ResourceId;
  AutodefinedReverseFlag: AutodefinedReverseFlag;
}

export interface UpdateResolverConfigResponse extends JsonObject {
  ResolverConfig?: ResolverConfig;
}

export interface UpdateResolverDnssecConfigRequest extends JsonObject {
  ResourceId: ResourceId;
  Validation: Validation;
}

export interface UpdateResolverDnssecConfigResponse extends JsonObject {
  ResolverDNSSECConfig?: ResolverDnssecConfig;
}

export interface UpdateResolverEndpointRequest extends JsonObject {
  ResolverEndpointId: ResourceId;
  Name?: Name;
  ResolverEndpointType?: ResolverEndpointType;
  UpdateIpAddresses?: UpdateIpAddress[];
}

export interface UpdateResolverEndpointResponse extends JsonObject {
  ResolverEndpoint?: ResolverEndpoint;
}

export interface UpdateResolverRuleRequest extends JsonObject {
  ResolverRuleId: ResourceId;
  Config: ResolverRuleConfig;
}

export interface UpdateResolverRuleResponse extends JsonObject {
  ResolverRule?: ResolverRule;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AssociateFirewallRuleGroup",
  "AssociateResolverEndpointIpAddress",
  "AssociateResolverQueryLogConfig",
  "AssociateResolverRule",
  "CreateFirewallDomainList",
  "CreateFirewallRule",
  "CreateFirewallRuleGroup",
  "CreateOutpostResolver",
  "CreateResolverEndpoint",
  "CreateResolverQueryLogConfig",
  "CreateResolverRule",
  "DeleteFirewallDomainList",
  "DeleteFirewallRule",
  "DeleteFirewallRuleGroup",
  "DeleteOutpostResolver",
  "DeleteResolverEndpoint",
  "DeleteResolverQueryLogConfig",
  "DeleteResolverRule",
  "DisassociateFirewallRuleGroup",
  "DisassociateResolverEndpointIpAddress",
  "DisassociateResolverQueryLogConfig",
  "DisassociateResolverRule",
  "GetFirewallConfig",
  "GetFirewallDomainList",
  "GetFirewallRuleGroup",
  "GetFirewallRuleGroupAssociation",
  "GetFirewallRuleGroupPolicy",
  "GetOutpostResolver",
  "GetResolverConfig",
  "GetResolverDnssecConfig",
  "GetResolverEndpoint",
  "GetResolverQueryLogConfig",
  "GetResolverQueryLogConfigAssociation",
  "GetResolverQueryLogConfigPolicy",
  "GetResolverRule",
  "GetResolverRuleAssociation",
  "GetResolverRulePolicy",
  "ImportFirewallDomains",
  "ListFirewallConfigs",
  "ListFirewallDomainLists",
  "ListFirewallDomains",
  "ListFirewallRuleGroupAssociations",
  "ListFirewallRuleGroups",
  "ListFirewallRules",
  "ListOutpostResolvers",
  "ListResolverConfigs",
  "ListResolverDnssecConfigs",
  "ListResolverEndpointIpAddresses",
  "ListResolverEndpoints",
  "ListResolverQueryLogConfigAssociations",
  "ListResolverQueryLogConfigs",
  "ListResolverRuleAssociations",
  "ListResolverRules",
  "ListTagsForResource",
  "PutFirewallRuleGroupPolicy",
  "PutResolverQueryLogConfigPolicy",
  "PutResolverRulePolicy",
  "TagResource",
  "UntagResource",
  "UpdateFirewallConfig",
  "UpdateFirewallDomains",
  "UpdateFirewallRule",
  "UpdateFirewallRuleGroupAssociation",
  "UpdateOutpostResolver",
  "UpdateResolverConfig",
  "UpdateResolverDnssecConfig",
  "UpdateResolverEndpoint",
  "UpdateResolverRule",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for Amazon Route 53 Resolver.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class Route53ResolverClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: Route53ResolverClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://route53resolver.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new Route53ResolverApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Route53ResolverApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Associates a firewall rule group with a VPC to provide DNS filtering. */
  associateFirewallRuleGroup(
    body: AssociateFirewallRuleGroupRequest,
    options?: RequestOptions
  ): Promise<AssociateFirewallRuleGroupResponse> {
    return this.invoke<AssociateFirewallRuleGroupResponse>(
      "AssociateFirewallRuleGroup",
      body,
      options
    );
  }

  /** Adds an IP address to an inbound or outbound Resolver endpoint. */
  associateResolverEndpointIpAddress(
    body: AssociateResolverEndpointIpAddressRequest,
    options?: RequestOptions
  ): Promise<AssociateResolverEndpointIpAddressResponse> {
    return this.invoke<AssociateResolverEndpointIpAddressResponse>(
      "AssociateResolverEndpointIpAddress",
      body,
      options
    );
  }

  /** Associates a VPC with a query logging configuration. */
  associateResolverQueryLogConfig(
    body: AssociateResolverQueryLogConfigRequest,
    options?: RequestOptions
  ): Promise<AssociateResolverQueryLogConfigResponse> {
    return this.invoke<AssociateResolverQueryLogConfigResponse>(
      "AssociateResolverQueryLogConfig",
      body,
      options
    );
  }

  /** Associates a Resolver rule with a VPC. */
  associateResolverRule(
    body: AssociateResolverRuleRequest,
    options?: RequestOptions
  ): Promise<AssociateResolverRuleResponse> {
    return this.invoke<AssociateResolverRuleResponse>("AssociateResolverRule", body, options);
  }

  /** Creates an empty DNS Firewall domain list. */
  createFirewallDomainList(
    body: CreateFirewallDomainListRequest,
    options?: RequestOptions
  ): Promise<CreateFirewallDomainListResponse> {
    return this.invoke<CreateFirewallDomainListResponse>("CreateFirewallDomainList", body, options);
  }

  /** Creates a DNS Firewall rule in a rule group. */
  createFirewallRule(
    body: CreateFirewallRuleRequest,
    options?: RequestOptions
  ): Promise<CreateFirewallRuleResponse> {
    return this.invoke<CreateFirewallRuleResponse>("CreateFirewallRule", body, options);
  }

  /** Creates an empty DNS Firewall rule group. */
  createFirewallRuleGroup(
    body: CreateFirewallRuleGroupRequest,
    options?: RequestOptions
  ): Promise<CreateFirewallRuleGroupResponse> {
    return this.invoke<CreateFirewallRuleGroupResponse>("CreateFirewallRuleGroup", body, options);
  }

  /** Creates a Resolver on an Outpost. */
  createOutpostResolver(
    body: CreateOutpostResolverRequest,
    options?: RequestOptions
  ): Promise<CreateOutpostResolverResponse> {
    return this.invoke<CreateOutpostResolverResponse>("CreateOutpostResolver", body, options);
  }

  /** Creates an inbound or outbound Resolver endpoint. */
  createResolverEndpoint(
    body: CreateResolverEndpointRequest,
    options?: RequestOptions
  ): Promise<CreateResolverEndpointResponse> {
    return this.invoke<CreateResolverEndpointResponse>("CreateResolverEndpoint", body, options);
  }

  /** Creates a Resolver query logging configuration. */
  createResolverQueryLogConfig(
    body: CreateResolverQueryLogConfigRequest,
    options?: RequestOptions
  ): Promise<CreateResolverQueryLogConfigResponse> {
    return this.invoke<CreateResolverQueryLogConfigResponse>(
      "CreateResolverQueryLogConfig",
      body,
      options
    );
  }

  /** Creates a Resolver rule that routes DNS queries for a domain. */
  createResolverRule(
    body: CreateResolverRuleRequest,
    options?: RequestOptions
  ): Promise<CreateResolverRuleResponse> {
    return this.invoke<CreateResolverRuleResponse>("CreateResolverRule", body, options);
  }

  /** Deletes a DNS Firewall domain list. */
  deleteFirewallDomainList(
    body: DeleteFirewallDomainListRequest,
    options?: RequestOptions
  ): Promise<DeleteFirewallDomainListResponse> {
    return this.invoke<DeleteFirewallDomainListResponse>("DeleteFirewallDomainList", body, options);
  }

  /** Deletes a DNS Firewall rule. */
  deleteFirewallRule(
    body: DeleteFirewallRuleRequest,
    options?: RequestOptions
  ): Promise<DeleteFirewallRuleResponse> {
    return this.invoke<DeleteFirewallRuleResponse>("DeleteFirewallRule", body, options);
  }

  /** Deletes a DNS Firewall rule group. */
  deleteFirewallRuleGroup(
    body: DeleteFirewallRuleGroupRequest,
    options?: RequestOptions
  ): Promise<DeleteFirewallRuleGroupResponse> {
    return this.invoke<DeleteFirewallRuleGroupResponse>("DeleteFirewallRuleGroup", body, options);
  }

  /** Deletes a Resolver on an Outpost. */
  deleteOutpostResolver(
    body: DeleteOutpostResolverRequest,
    options?: RequestOptions
  ): Promise<DeleteOutpostResolverResponse> {
    return this.invoke<DeleteOutpostResolverResponse>("DeleteOutpostResolver", body, options);
  }

  /** Deletes a Resolver endpoint. */
  deleteResolverEndpoint(
    body: DeleteResolverEndpointRequest,
    options?: RequestOptions
  ): Promise<DeleteResolverEndpointResponse> {
    return this.invoke<DeleteResolverEndpointResponse>("DeleteResolverEndpoint", body, options);
  }

  /** Deletes a Resolver query logging configuration. */
  deleteResolverQueryLogConfig(
    body: DeleteResolverQueryLogConfigRequest,
    options?: RequestOptions
  ): Promise<DeleteResolverQueryLogConfigResponse> {
    return this.invoke<DeleteResolverQueryLogConfigResponse>(
      "DeleteResolverQueryLogConfig",
      body,
      options
    );
  }

  /** Deletes a Resolver rule. */
  deleteResolverRule(
    body: DeleteResolverRuleRequest,
    options?: RequestOptions
  ): Promise<DeleteResolverRuleResponse> {
    return this.invoke<DeleteResolverRuleResponse>("DeleteResolverRule", body, options);
  }

  /** Removes a firewall rule group association from a VPC. */
  disassociateFirewallRuleGroup(
    body: DisassociateFirewallRuleGroupRequest,
    options?: RequestOptions
  ): Promise<DisassociateFirewallRuleGroupResponse> {
    return this.invoke<DisassociateFirewallRuleGroupResponse>(
      "DisassociateFirewallRuleGroup",
      body,
      options
    );
  }

  /** Removes an IP address from a Resolver endpoint. */
  disassociateResolverEndpointIpAddress(
    body: DisassociateResolverEndpointIpAddressRequest,
    options?: RequestOptions
  ): Promise<DisassociateResolverEndpointIpAddressResponse> {
    return this.invoke<DisassociateResolverEndpointIpAddressResponse>(
      "DisassociateResolverEndpointIpAddress",
      body,
      options
    );
  }

  /** Disassociates a VPC from a query logging configuration. */
  disassociateResolverQueryLogConfig(
    body: DisassociateResolverQueryLogConfigRequest,
    options?: RequestOptions
  ): Promise<DisassociateResolverQueryLogConfigResponse> {
    return this.invoke<DisassociateResolverQueryLogConfigResponse>(
      "DisassociateResolverQueryLogConfig",
      body,
      options
    );
  }

  /** Removes the association between a Resolver rule and a VPC. */
  disassociateResolverRule(
    body: DisassociateResolverRuleRequest,
    options?: RequestOptions
  ): Promise<DisassociateResolverRuleResponse> {
    return this.invoke<DisassociateResolverRuleResponse>("DisassociateResolverRule", body, options);
  }

  /** Retrieves the DNS Firewall configuration for a VPC. */
  getFirewallConfig(
    body: GetFirewallConfigRequest,
    options?: RequestOptions
  ): Promise<GetFirewallConfigResponse> {
    return this.invoke<GetFirewallConfigResponse>("GetFirewallConfig", body, options);
  }

  /** Retrieves a DNS Firewall domain list. */
  getFirewallDomainList(
    body: GetFirewallDomainListRequest,
    options?: RequestOptions
  ): Promise<GetFirewallDomainListResponse> {
    return this.invoke<GetFirewallDomainListResponse>("GetFirewallDomainList", body, options);
  }

  /** Retrieves a DNS Firewall rule group. */
  getFirewallRuleGroup(
    body: GetFirewallRuleGroupRequest,
    options?: RequestOptions
  ): Promise<GetFirewallRuleGroupResponse> {
    return this.invoke<GetFirewallRuleGroupResponse>("GetFirewallRuleGroup", body, options);
  }

  /** Retrieves a firewall rule group association. */
  getFirewallRuleGroupAssociation(
    body: GetFirewallRuleGroupAssociationRequest,
    options?: RequestOptions
  ): Promise<GetFirewallRuleGroupAssociationResponse> {
    return this.invoke<GetFirewallRuleGroupAssociationResponse>(
      "GetFirewallRuleGroupAssociation",
      body,
      options
    );
  }

  /** Returns the IAM sharing policy of a rule group. */
  getFirewallRuleGroupPolicy(
    body: GetFirewallRuleGroupPolicyRequest,
    options?: RequestOptions
  ): Promise<GetFirewallRuleGroupPolicyResponse> {
    return this.invoke<GetFirewallRuleGroupPolicyResponse>(
      "GetFirewallRuleGroupPolicy",
      body,
      options
    );
  }

  /** Retrieves a Resolver on an Outpost. */
  getOutpostResolver(
    body: GetOutpostResolverRequest,
    options?: RequestOptions
  ): Promise<GetOutpostResolverResponse> {
    return this.invoke<GetOutpostResolverResponse>("GetOutpostResolver", body, options);
  }

  /** Retrieves the Resolver behaviour configuration of a VPC. */
  getResolverConfig(
    body: GetResolverConfigRequest,
    options?: RequestOptions
  ): Promise<GetResolverConfigResponse> {
    return this.invoke<GetResolverConfigResponse>("GetResolverConfig", body, options);
  }

  /** Retrieves the DNSSEC validation configuration of a VPC. */
  getResolverDnssecConfig(
    body: GetResolverDnssecConfigRequest,
    options?: RequestOptions
  ): Promise<GetResolverDnssecConfigResponse> {
    return this.invoke<GetResolverDnssecConfigResponse>("GetResolverDnssecConfig", body, options);
  }

  /** Retrieves a Resolver endpoint. */
  getResolverEndpoint(
    body: GetResolverEndpointRequest,
    options?: RequestOptions
  ): Promise<GetResolverEndpointResponse> {
    return this.invoke<GetResolverEndpointResponse>("GetResolverEndpoint", body, options);
  }

  /** Retrieves a query logging configuration. */
  getResolverQueryLogConfig(
    body: GetResolverQueryLogConfigRequest,
    options?: RequestOptions
  ): Promise<GetResolverQueryLogConfigResponse> {
    return this.invoke<GetResolverQueryLogConfigResponse>(
      "GetResolverQueryLogConfig",
      body,
      options
    );
  }

  /** Retrieves an association between a VPC and a query logging configuration. */
  getResolverQueryLogConfigAssociation(
    body: GetResolverQueryLogConfigAssociationRequest,
    options?: RequestOptions
  ): Promise<GetResolverQueryLogConfigAssociationResponse> {
    return this.invoke<GetResolverQueryLogConfigAssociationResponse>(
      "GetResolverQueryLogConfigAssociation",
      body,
      options
    );
  }

  /** Returns the sharing policy of a query logging configuration. */
  getResolverQueryLogConfigPolicy(
    body: GetResolverQueryLogConfigPolicyRequest,
    options?: RequestOptions
  ): Promise<GetResolverQueryLogConfigPolicyResponse> {
    return this.invoke<GetResolverQueryLogConfigPolicyResponse>(
      "GetResolverQueryLogConfigPolicy",
      body,
      options
    );
  }

  /** Retrieves a Resolver rule. */
  getResolverRule(
    body: GetResolverRuleRequest,
    options?: RequestOptions
  ): Promise<GetResolverRuleResponse> {
    return this.invoke<GetResolverRuleResponse>("GetResolverRule", body, options);
  }

  /** Retrieves an association between a Resolver rule and a VPC. */
  getResolverRuleAssociation(
    body: GetResolverRuleAssociationRequest,
    options?: RequestOptions
  ): Promise<GetResolverRuleAssociationResponse> {
    return this.invoke<GetResolverRuleAssociationResponse>(
      "GetResolverRuleAssociation",
      body,
      options
    );
  }

  /** Returns the sharing policy of a Resolver rule. */
  getResolverRulePolicy(
    body: GetResolverRulePolicyRequest,
    options?: RequestOptions
  ): Promise<GetResolverRulePolicyResponse> {
    return this.invoke<GetResolverRulePolicyResponse>("GetResolverRulePolicy", body, options);
  }

  /** Imports domains from an S3 file into a domain list. */
  importFirewallDomains(
    body: ImportFirewallDomainsRequest,
    options?: RequestOptions
  ): Promise<ImportFirewallDomainsResponse> {
    return this.invoke<ImportFirewallDomainsResponse>("ImportFirewallDomains", body, options);
  }

  /** Lists the DNS Firewall configurations of the account. */
  listFirewallConfigs(
    body: ListFirewallConfigsRequest = {},
    options?: RequestOptions
  ): Promise<ListFirewallConfigsResponse> {
    return this.invoke<ListFirewallConfigsResponse>("ListFirewallConfigs", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the DNS Firewall domain lists of the account. */
  listFirewallDomainLists(
    body: ListFirewallDomainListsRequest = {},
    options?: RequestOptions
  ): Promise<ListFirewallDomainListsResponse> {
    return this.invoke<ListFirewallDomainListsResponse>("ListFirewallDomainLists", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the domains of one firewall domain list. */
  listFirewallDomains(
    body: ListFirewallDomainsRequest,
    options?: RequestOptions
  ): Promise<ListFirewallDomainsResponse> {
    return this.invoke<ListFirewallDomainsResponse>("ListFirewallDomains", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the firewall rule group associations of the account. */
  listFirewallRuleGroupAssociations(
    body: ListFirewallRuleGroupAssociationsRequest = {},
    options?: RequestOptions
  ): Promise<ListFirewallRuleGroupAssociationsResponse> {
    return this.invoke<ListFirewallRuleGroupAssociationsResponse>(
      "ListFirewallRuleGroupAssociations",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the DNS Firewall rule groups of the account. */
  listFirewallRuleGroups(
    body: ListFirewallRuleGroupsRequest = {},
    options?: RequestOptions
  ): Promise<ListFirewallRuleGroupsResponse> {
    return this.invoke<ListFirewallRuleGroupsResponse>("ListFirewallRuleGroups", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the rules of one firewall rule group. */
  listFirewallRules(
    body: ListFirewallRulesRequest,
    options?: RequestOptions
  ): Promise<ListFirewallRulesResponse> {
    return this.invoke<ListFirewallRulesResponse>("ListFirewallRules", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the Resolvers on Outposts of the account. */
  listOutpostResolvers(
    body: ListOutpostResolversRequest = {},
    options?: RequestOptions
  ): Promise<ListOutpostResolversResponse> {
    return this.invoke<ListOutpostResolversResponse>("ListOutpostResolvers", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the Resolver configurations of the account. */
  listResolverConfigs(
    body: ListResolverConfigsRequest = {},
    options?: RequestOptions
  ): Promise<ListResolverConfigsResponse> {
    return this.invoke<ListResolverConfigsResponse>("ListResolverConfigs", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the DNSSEC validation configurations of the account. */
  listResolverDnssecConfigs(
    body: ListResolverDnssecConfigsRequest = {},
    options?: RequestOptions
  ): Promise<ListResolverDnssecConfigsResponse> {
    return this.invoke<ListResolverDnssecConfigsResponse>(
      "ListResolverDnssecConfigs",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the IP addresses of one Resolver endpoint. */
  listResolverEndpointIpAddresses(
    body: ListResolverEndpointIpAddressesRequest,
    options?: RequestOptions
  ): Promise<ListResolverEndpointIpAddressesResponse> {
    return this.invoke<ListResolverEndpointIpAddressesResponse>(
      "ListResolverEndpointIpAddresses",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the Resolver endpoints of the account. */
  listResolverEndpoints(
    body: ListResolverEndpointsRequest = {},
    options?: RequestOptions
  ): Promise<ListResolverEndpointsResponse> {
    return this.invoke<ListResolverEndpointsResponse>("ListResolverEndpoints", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists VPC associations with query logging configurations. */
  listResolverQueryLogConfigAssociations(
    body: ListResolverQueryLogConfigAssociationsRequest = {},
    options?: RequestOptions
  ): Promise<ListResolverQueryLogConfigAssociationsResponse> {
    return this.invoke<ListResolverQueryLogConfigAssociationsResponse>(
      "ListResolverQueryLogConfigAssociations",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the query logging configurations of the account. */
  listResolverQueryLogConfigs(
    body: ListResolverQueryLogConfigsRequest = {},
    options?: RequestOptions
  ): Promise<ListResolverQueryLogConfigsResponse> {
    return this.invoke<ListResolverQueryLogConfigsResponse>(
      "ListResolverQueryLogConfigs",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the associations between Resolver rules and VPCs. */
  listResolverRuleAssociations(
    body: ListResolverRuleAssociationsRequest = {},
    options?: RequestOptions
  ): Promise<ListResolverRuleAssociationsResponse> {
    return this.invoke<ListResolverRuleAssociationsResponse>(
      "ListResolverRuleAssociations",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the Resolver rules of the account. */
  listResolverRules(
    body: ListResolverRulesRequest = {},
    options?: RequestOptions
  ): Promise<ListResolverRulesResponse> {
    return this.invoke<ListResolverRulesResponse>("ListResolverRules", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the tags associated with a resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.invoke<ListTagsForResourceResponse>("ListTagsForResource", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Attaches an IAM sharing policy to a firewall rule group. */
  putFirewallRuleGroupPolicy(
    body: PutFirewallRuleGroupPolicyRequest,
    options?: RequestOptions
  ): Promise<PutFirewallRuleGroupPolicyResponse> {
    return this.invoke<PutFirewallRuleGroupPolicyResponse>(
      "PutFirewallRuleGroupPolicy",
      body,
      options
    );
  }

  /** Attaches an IAM sharing policy to a query logging configuration. */
  putResolverQueryLogConfigPolicy(
    body: PutResolverQueryLogConfigPolicyRequest,
    options?: RequestOptions
  ): Promise<PutResolverQueryLogConfigPolicyResponse> {
    return this.invoke<PutResolverQueryLogConfigPolicyResponse>(
      "PutResolverQueryLogConfigPolicy",
      body,
      options
    );
  }

  /** Attaches an IAM sharing policy to a Resolver rule. */
  putResolverRulePolicy(
    body: PutResolverRulePolicyRequest,
    options?: RequestOptions
  ): Promise<PutResolverRulePolicyResponse> {
    return this.invoke<PutResolverRulePolicyResponse>("PutResolverRulePolicy", body, options);
  }

  /** Adds one or more tags to a resource. */
  tagResource(
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.invoke<TagResourceResponse>("TagResource", body, options);
  }

  /** Removes one or more tags from a resource. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.invoke<UntagResourceResponse>("UntagResource", body, options);
  }

  /** Updates the DNS Firewall configuration of a VPC. */
  updateFirewallConfig(
    body: UpdateFirewallConfigRequest,
    options?: RequestOptions
  ): Promise<UpdateFirewallConfigResponse> {
    return this.invoke<UpdateFirewallConfigResponse>("UpdateFirewallConfig", body, options);
  }

  /** Replaces, adds to or removes from the domains of a domain list. */
  updateFirewallDomains(
    body: UpdateFirewallDomainsRequest,
    options?: RequestOptions
  ): Promise<UpdateFirewallDomainsResponse> {
    return this.invoke<UpdateFirewallDomainsResponse>("UpdateFirewallDomains", body, options);
  }

  /** Updates a DNS Firewall rule. */
  updateFirewallRule(
    body: UpdateFirewallRuleRequest,
    options?: RequestOptions
  ): Promise<UpdateFirewallRuleResponse> {
    return this.invoke<UpdateFirewallRuleResponse>("UpdateFirewallRule", body, options);
  }

  /** Updates a firewall rule group association. */
  updateFirewallRuleGroupAssociation(
    body: UpdateFirewallRuleGroupAssociationRequest,
    options?: RequestOptions
  ): Promise<UpdateFirewallRuleGroupAssociationResponse> {
    return this.invoke<UpdateFirewallRuleGroupAssociationResponse>(
      "UpdateFirewallRuleGroupAssociation",
      body,
      options
    );
  }

  /** Updates a Resolver on an Outpost. */
  updateOutpostResolver(
    body: UpdateOutpostResolverRequest,
    options?: RequestOptions
  ): Promise<UpdateOutpostResolverResponse> {
    return this.invoke<UpdateOutpostResolverResponse>("UpdateOutpostResolver", body, options);
  }

  /** Updates the Resolver behaviour configuration of a VPC. */
  updateResolverConfig(
    body: UpdateResolverConfigRequest,
    options?: RequestOptions
  ): Promise<UpdateResolverConfigResponse> {
    return this.invoke<UpdateResolverConfigResponse>("UpdateResolverConfig", body, options);
  }

  /** Updates the DNSSEC validation configuration of a VPC. */
  updateResolverDnssecConfig(
    body: UpdateResolverDnssecConfigRequest,
    options?: RequestOptions
  ): Promise<UpdateResolverDnssecConfigResponse> {
    return this.invoke<UpdateResolverDnssecConfigResponse>(
      "UpdateResolverDnssecConfig",
      body,
      options
    );
  }

  /** Updates the name or IP address type of a Resolver endpoint. */
  updateResolverEndpoint(
    body: UpdateResolverEndpointRequest,
    options?: RequestOptions
  ): Promise<UpdateResolverEndpointResponse> {
    return this.invoke<UpdateResolverEndpointResponse>("UpdateResolverEndpoint", body, options);
  }

  /** Updates the settings of a Resolver rule. */
  updateResolverRule(
    body: UpdateResolverRuleRequest,
    options?: RequestOptions
  ): Promise<UpdateResolverRuleResponse> {
    return this.invoke<UpdateResolverRuleResponse>("UpdateResolverRule", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: Route53ResolverClientConfig = {}): Route53ResolverClient {
  return new Route53ResolverClient(config);
}
