/**
 * Zero-dependency TypeScript SDK for the AWS Firewall Manager Service API
 * (2018-01-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation (`/#X-Amz-Target=AWSFMS_20180101.<Operation>`), matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-fms-2018-01-01-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Query parameters accepted by the paginated operations. */
export interface PaginationQuery {
  MaxResults?: number;
  NextToken?: string;
}

/** Configuration for {@link FmsClient}. */
export interface FmsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class FmsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FmsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://fms.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "AWSFMS_20180101";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** 12 digit AWS account identifier. */
export type AWSAccountId = string;
/** Region code such as `us-east-1`. */
export type AWSRegion = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Maximum page size, between 1 and 100. */
export type PaginationMaxResults = number;
/** Generic Amazon Resource Name. */
export type ResourceArn = string;
/** Resource identifier inside a policy or resource set. */
export type ResourceId = string;
/** Amazon Web Services resource type, e.g. `AWS::EC2::VPC`. */
export type ResourceType = string;
/** Id of a Firewall Manager applications or protocols list. */
export type ListId = string;
/** Id of a Firewall Manager policy. */
export type PolicyId = string;
/** Base62 identifier of a resource set. */
export type Base62Id = string;
/** Unique identifier of a resource set member. */
export type Identifier = string;
/** Timestamp serialized by the service as an ISO-8601 string. */
export type TimeStamp = string;

/** A resource tag key/value pair. */
export interface Tag {
  Key: string;
  Value: string;
}
export type TagList = Tag[];
export type TagKeyList = string[];

/** Third-party firewall vendors supported by Firewall Manager. */
export type ThirdPartyFirewall =
  | "PALO_ALTO_NETWORKS_CLOUD_NGFW"
  | "FORTIGATE_CLOUD_NATIVE_FIREWALL";

/** Onboarding status of a third-party firewall tenant. */
export type ThirdPartyFirewallAssociationStatus =
  | "ONBOARDING"
  | "ONBOARD_COMPLETE"
  | "OFFBOARDING"
  | "OFFBOARD_COMPLETE"
  | "NOT_EXIST";

/** Marketplace subscription status of a third-party firewall. */
export type MarketplaceSubscriptionOnboardingStatus =
  | "NO_SUBSCRIPTION"
  | "NOT_COMPLETE"
  | "COMPLETE";

/** Kind of security service protected by a policy. */
export type SecurityServiceType =
  | "WAF"
  | "WAFV2"
  | "SHIELD_ADVANCED"
  | "SECURITY_GROUPS_COMMON"
  | "SECURITY_GROUPS_CONTENT_AUDIT"
  | "SECURITY_GROUPS_USAGE_AUDIT"
  | "NETWORK_FIREWALL"
  | "DNS_FIREWALL"
  | "THIRD_PARTY_FIREWALL"
  | "IMPORT_NETWORK_FIREWALL";

/** Status of the role Firewall Manager uses in an administrator account. */
export type AccountRoleStatus = "READY" | "CREATING" | "PENDING_DELETION" | "DELETING" | "DELETED";

/** Onboarding status of an administrator account. */
export type OrganizationStatus =
  | "ONBOARDING"
  | "ONBOARDING_COMPLETE"
  | "OFFBOARDING"
  | "OFFBOARDING_COMPLETE";

/** Compliance state of a policy in a member account. */
export type PolicyComplianceStatusType = "COMPLIANT" | "NON_COMPLIANT";

/** Status of a policy or resource set relative to the admin scope. */
export type CustomerPolicyStatus = "ACTIVE" | "OUT_OF_ADMIN_SCOPE";

/** Status of a resource set relative to the admin scope. */
export type ResourceSetStatus = "ACTIVE" | "OUT_OF_ADMIN_SCOPE";

/** An individual Firewall Manager application. */
export interface App {
  AppName: string;
  Protocol: string;
  Port: number;
}

/** An Firewall Manager applications list. */
export interface AppsListData {
  ListId?: ListId;
  ListName: string;
  ListUpdateToken?: string;
  CreateTime?: TimeStamp;
  LastUpdateTime?: TimeStamp;
  AppsList: App[];
  PreviousAppsList?: Record<string, App[]>;
}

/** Details of the Firewall Manager applications list. */
export interface AppsListDataSummary {
  ListArn?: ResourceArn;
  ListId?: ListId;
  ListName?: string;
  AppsList?: App[];
}
export type AppsListsData = AppsListDataSummary[];

/** An Firewall Manager protocols list. */
export interface ProtocolsListData {
  ListId?: ListId;
  ListName: string;
  ListUpdateToken?: string;
  CreateTime?: TimeStamp;
  LastUpdateTime?: TimeStamp;
  ProtocolsList: string[];
  PreviousProtocolsList?: Record<string, string[]>;
}

/** Details of the Firewall Manager protocols list. */
export interface ProtocolsListDataSummary {
  ListArn?: ResourceArn;
  ListId?: ListId;
  ListName?: string;
  ProtocolsList?: string[];
}
export type ProtocolsListsData = ProtocolsListDataSummary[];

/** Account scope of an administrator. */
export interface AccountScope {
  Accounts?: AWSAccountId[];
  AllAccountsEnabled?: boolean;
  ExcludeSpecifiedAccounts?: boolean;
}

/** Organizational unit scope of an administrator. */
export interface OrganizationalUnitScope {
  OrganizationalUnits?: string[];
  AllOrganizationalUnitsEnabled?: boolean;
  ExcludeSpecifiedOrganizationalUnits?: boolean;
}

/** Region scope of an administrator. */
export interface RegionScope {
  Regions?: AWSRegion[];
  AllRegionsEnabled?: boolean;
}

/** Policy type scope of an administrator. */
export interface PolicyTypeScope {
  PolicyTypes?: SecurityServiceType[];
  AllPolicyTypesEnabled?: boolean;
}

/** Defines the resources that a Firewall Manager administrator can manage. */
export interface AdminScope {
  AccountScope?: AccountScope;
  OrganizationalUnitScope?: OrganizationalUnitScope;
  RegionScope?: RegionScope;
  PolicyTypeScope?: PolicyTypeScope;
}

/** High level information about a Firewall Manager administrator account. */
export interface AdminAccountSummary {
  AdminAccount?: AWSAccountId;
  DefaultAdmin?: boolean;
  Status?: OrganizationStatus;
}
export type AdminAccountSummaryList = AdminAccountSummary[];

/** A resource tag used to scope a policy. */
export interface ResourceTag {
  Key: string;
  Value?: string;
}
export type ResourceTags = ResourceTag[];

/** Details about the security service used to protect resources. */
export interface SecurityServicePolicyData {
  Type: SecurityServiceType;
  ManagedServiceData?: string;
  PolicyOption?: PolicyOption;
}

/** Deployment model for a firewall policy. */
export type FirewallDeploymentModel = "CENTRALIZED" | "DISTRIBUTED";

/** Network Firewall deployment configuration. */
export interface NetworkFirewallPolicy {
  FirewallDeploymentModel?: FirewallDeploymentModel;
}

/** Third-party firewall deployment configuration. */
export interface ThirdPartyFirewallPolicy {
  FirewallDeploymentModel?: FirewallDeploymentModel;
}

/** Policy options configuring the deployment model of a firewall policy. */
export interface PolicyOption {
  NetworkFirewallPolicy?: NetworkFirewallPolicy;
  ThirdPartyFirewallPolicy?: ThirdPartyFirewallPolicy;
}

/** An Firewall Manager policy. */
export interface Policy {
  PolicyId?: PolicyId;
  PolicyName: string;
  PolicyUpdateToken?: string;
  SecurityServicePolicyData: SecurityServicePolicyData;
  ResourceType: ResourceType;
  ResourceTypeList?: ResourceType[];
  ResourceTags?: ResourceTags;
  ExcludeResourceTags: boolean;
  RemediationEnabled: boolean;
  DeleteUnusedFMManagedResources?: boolean;
  IncludeMap?: Record<string, string[]>;
  ExcludeMap?: Record<string, string[]>;
  ResourceSetIds?: Base62Id[];
  PolicyDescription?: string;
  PolicyStatus?: CustomerPolicyStatus;
}

/** Details of the Firewall Manager policy. */
export interface PolicySummary {
  PolicyArn?: ResourceArn;
  PolicyId?: PolicyId;
  PolicyName?: string;
  ResourceType?: ResourceType;
  SecurityServiceType?: SecurityServiceType;
  RemediationEnabled?: boolean;
  DeleteUnusedFMManagedResources?: boolean;
  PolicyStatus?: CustomerPolicyStatus;
}
export type PolicySummaryList = PolicySummary[];

/** A set of resources to include in a policy. */
export interface ResourceSet {
  Id?: Base62Id;
  Name: string;
  Description?: string;
  UpdateToken?: string;
  ResourceTypeList: ResourceType[];
  LastUpdateTime?: TimeStamp;
  ResourceSetStatus?: ResourceSetStatus;
}

/** Summarizes a resource set used in a policy. */
export interface ResourceSetSummary {
  Id?: Base62Id;
  Name?: string;
  Description?: string;
  LastUpdateTime?: TimeStamp;
  ResourceSetStatus?: ResourceSetStatus;
}
export type ResourceSetSummaryList = ResourceSetSummary[];

/** Details of a resource associated to a resource set. */
export interface Resource {
  URI: Identifier;
  AccountId?: AWSAccountId;
}
export type ResourceList = Resource[];

/** A resource in the organization available for a resource set. */
export interface DiscoveredResource {
  URI?: Identifier;
  AccountId?: AWSAccountId;
  Type?: ResourceType;
  Name?: string;
}
export type DiscoveredResourceList = DiscoveredResource[];

/** Details of a resource whose association could not be updated. */
export interface FailedItem {
  URI?: Identifier;
  Reason?:
    | "NOT_VALID_ARN"
    | "NOT_VALID_PARTITION"
    | "NOT_VALID_REGION"
    | "NOT_VALID_SERVICE"
    | "NOT_VALID_RESOURCE_TYPE"
    | "NOT_VALID_ACCOUNT_ID";
}
export type FailedItemList = FailedItem[];

/** Compliance evaluation of one account against one policy. */
export interface EvaluationResult {
  ComplianceStatus?: PolicyComplianceStatusType;
  ViolatorCount?: number;
  EvaluationLimitExceeded?: boolean;
}

/** Compliance summary for a policy in a member account. */
export interface PolicyComplianceStatus {
  PolicyOwner?: AWSAccountId;
  PolicyId?: PolicyId;
  PolicyName?: string;
  MemberAccount?: AWSAccountId;
  EvaluationResults?: EvaluationResult[];
  LastUpdated?: TimeStamp;
  IssueInfoMap?: Record<string, string>;
}
export type PolicyComplianceStatusList = PolicyComplianceStatus[];

/** Details about a resource that is not protected by the policy. */
export interface ComplianceViolator {
  ResourceId?: ResourceId;
  ViolationReason?: string;
  ResourceType?: ResourceType;
  Metadata?: Record<string, string>;
}
export type ComplianceViolators = ComplianceViolator[];

/** Noncompliant resources in a member account for a policy. */
export interface PolicyComplianceDetail {
  PolicyOwner?: AWSAccountId;
  PolicyId?: PolicyId;
  MemberAccount?: AWSAccountId;
  Violators?: ComplianceViolators;
  EvaluationLimitExceeded?: boolean;
  ExpiredAt?: TimeStamp;
  IssueInfoMap?: Record<string, string>;
}

/** Violation detail for one resource. */
export interface ViolationDetail {
  PolicyId: PolicyId;
  MemberAccount: AWSAccountId;
  ResourceId: ResourceId;
  ResourceType: ResourceType;
  ResourceViolations: JsonObject[];
  ResourceTags?: TagList;
  ResourceDescription?: string;
}

/** Third-party firewall policy name and id pair. */
export interface ThirdPartyFirewallFirewallPolicy {
  FirewallPolicyId?: string;
  FirewallPolicyName?: string;
}
export type ThirdPartyFirewallFirewallPolicies = ThirdPartyFirewallFirewallPolicy[];

// ---------------------------------------------------------------------------
// Request / response contracts, one pair per OpenAPI operation.
// ---------------------------------------------------------------------------

export interface AssociateAdminAccountRequest extends JsonObject {
  AdminAccount: AWSAccountId;
}
export type AssociateAdminAccountResponse = JsonObject;

export interface AssociateThirdPartyFirewallRequest extends JsonObject {
  ThirdPartyFirewall: ThirdPartyFirewall;
}
export interface AssociateThirdPartyFirewallResponse extends JsonObject {
  ThirdPartyFirewallStatus?: ThirdPartyFirewallAssociationStatus;
}

export interface BatchAssociateResourceRequest extends JsonObject {
  ResourceSetIdentifier: Identifier;
  Items: Identifier[];
}
export interface BatchAssociateResourceResponse extends JsonObject {
  ResourceSetIdentifier: Identifier;
  FailedItems: FailedItemList;
}

export interface BatchDisassociateResourceRequest extends JsonObject {
  ResourceSetIdentifier: Identifier;
  Items: Identifier[];
}
export interface BatchDisassociateResourceResponse extends JsonObject {
  ResourceSetIdentifier: Identifier;
  FailedItems: FailedItemList;
}

export interface DeleteAppsListRequest extends JsonObject {
  ListId: ListId;
}
export type DeleteAppsListResponse = JsonObject;

export interface DeleteNotificationChannelRequest extends JsonObject {
  [key: string]: unknown;
}
export type DeleteNotificationChannelResponse = JsonObject;

export interface DeletePolicyRequest extends JsonObject {
  PolicyId: PolicyId;
  DeleteAllPolicyResources?: boolean;
}
export type DeletePolicyResponse = JsonObject;

export interface DeleteProtocolsListRequest extends JsonObject {
  ListId: ListId;
}
export type DeleteProtocolsListResponse = JsonObject;

export interface DeleteResourceSetRequest extends JsonObject {
  Identifier: Base62Id;
}
export type DeleteResourceSetResponse = JsonObject;

export interface DisassociateAdminAccountRequest extends JsonObject {
  [key: string]: unknown;
}
export type DisassociateAdminAccountResponse = JsonObject;

export interface DisassociateThirdPartyFirewallRequest extends JsonObject {
  ThirdPartyFirewall: ThirdPartyFirewall;
}
export interface DisassociateThirdPartyFirewallResponse extends JsonObject {
  ThirdPartyFirewallStatus?: ThirdPartyFirewallAssociationStatus;
}

export interface GetAdminAccountRequest extends JsonObject {
  [key: string]: unknown;
}
export interface GetAdminAccountResponse extends JsonObject {
  AdminAccount?: AWSAccountId;
  RoleStatus?: AccountRoleStatus;
}

export interface GetAdminScopeRequest extends JsonObject {
  AdminAccount: AWSAccountId;
}
export interface GetAdminScopeResponse extends JsonObject {
  AdminScope?: AdminScope;
  Status?: OrganizationStatus;
}

export interface GetAppsListRequest extends JsonObject {
  ListId: ListId;
  DefaultList?: boolean;
}
export interface GetAppsListResponse extends JsonObject {
  AppsList?: AppsListData;
  AppsListArn?: ResourceArn;
}

export interface GetComplianceDetailRequest extends JsonObject {
  PolicyId: PolicyId;
  MemberAccount: AWSAccountId;
}
export interface GetComplianceDetailResponse extends JsonObject {
  PolicyComplianceDetail?: PolicyComplianceDetail;
}

export interface GetNotificationChannelRequest extends JsonObject {
  [key: string]: unknown;
}
export interface GetNotificationChannelResponse extends JsonObject {
  SnsTopicArn?: ResourceArn;
  SnsRoleName?: ResourceArn;
}

export interface GetPolicyRequest extends JsonObject {
  PolicyId: PolicyId;
}
export interface GetPolicyResponse extends JsonObject {
  Policy?: Policy;
  PolicyArn?: ResourceArn;
}

export interface GetProtectionStatusRequest extends JsonObject, PaginationQuery {
  PolicyId: PolicyId;
  MemberAccountId?: AWSAccountId;
  StartTime?: TimeStamp;
  EndTime?: TimeStamp;
}
export interface GetProtectionStatusResponse extends JsonObject {
  AdminAccountId?: AWSAccountId;
  ServiceType?: SecurityServiceType;
  Data?: string;
  NextToken?: PaginationToken;
}

export interface GetProtocolsListRequest extends JsonObject {
  ListId: ListId;
  DefaultList?: boolean;
}
export interface GetProtocolsListResponse extends JsonObject {
  ProtocolsList?: ProtocolsListData;
  ProtocolsListArn?: ResourceArn;
}

export interface GetResourceSetRequest extends JsonObject {
  Identifier: Base62Id;
}
export interface GetResourceSetResponse extends JsonObject {
  ResourceSet: ResourceSet;
  ResourceSetArn: ResourceArn;
}

export interface GetThirdPartyFirewallAssociationStatusRequest extends JsonObject {
  ThirdPartyFirewall: ThirdPartyFirewall;
}
export interface GetThirdPartyFirewallAssociationStatusResponse extends JsonObject {
  ThirdPartyFirewallStatus?: ThirdPartyFirewallAssociationStatus;
  MarketplaceOnboardingStatus?: MarketplaceSubscriptionOnboardingStatus;
}

export interface GetViolationDetailsRequest extends JsonObject {
  PolicyId: PolicyId;
  MemberAccount: AWSAccountId;
  ResourceId: ResourceId;
  ResourceType: ResourceType;
}
export interface GetViolationDetailsResponse extends JsonObject {
  ViolationDetail?: ViolationDetail;
}

export interface ListAdminAccountsForOrganizationRequest extends JsonObject, PaginationQuery {
  [key: string]: unknown;
}
export interface ListAdminAccountsForOrganizationResponse extends JsonObject {
  AdminAccounts?: AdminAccountSummaryList;
  NextToken?: PaginationToken;
}

export interface ListAdminsManagingAccountRequest extends JsonObject, PaginationQuery {
  [key: string]: unknown;
}
export interface ListAdminsManagingAccountResponse extends JsonObject {
  AdminAccounts?: AWSAccountId[];
  NextToken?: PaginationToken;
}

export interface ListAppsListsRequest extends JsonObject, PaginationQuery {
  DefaultLists?: boolean;
  MaxResults: PaginationMaxResults;
}
export interface ListAppsListsResponse extends JsonObject {
  AppsLists?: AppsListsData;
  NextToken?: PaginationToken;
}

export interface ListComplianceStatusRequest extends JsonObject, PaginationQuery {
  PolicyId: PolicyId;
}
export interface ListComplianceStatusResponse extends JsonObject {
  PolicyComplianceStatusList?: PolicyComplianceStatusList;
  NextToken?: PaginationToken;
}

export interface ListDiscoveredResourcesRequest extends JsonObject, PaginationQuery {
  MemberAccountIds: AWSAccountId[];
  ResourceType: ResourceType;
}
export interface ListDiscoveredResourcesResponse extends JsonObject {
  Items?: DiscoveredResourceList;
  NextToken?: PaginationToken;
}

export interface ListMemberAccountsRequest extends JsonObject, PaginationQuery {
  [key: string]: unknown;
}
export interface ListMemberAccountsResponse extends JsonObject {
  MemberAccounts?: AWSAccountId[];
  NextToken?: PaginationToken;
}

export interface ListPoliciesRequest extends JsonObject, PaginationQuery {
  [key: string]: unknown;
}
export interface ListPoliciesResponse extends JsonObject {
  PolicyList?: PolicySummaryList;
  NextToken?: PaginationToken;
}

export interface ListProtocolsListsRequest extends JsonObject, PaginationQuery {
  DefaultLists?: boolean;
  MaxResults: PaginationMaxResults;
}
export interface ListProtocolsListsResponse extends JsonObject {
  ProtocolsLists?: ProtocolsListsData;
  NextToken?: PaginationToken;
}

export interface ListResourceSetResourcesRequest extends JsonObject, PaginationQuery {
  Identifier: ResourceId;
}
export interface ListResourceSetResourcesResponse extends JsonObject {
  Items: ResourceList;
  NextToken?: PaginationToken;
}

export interface ListResourceSetsRequest extends JsonObject, PaginationQuery {
  [key: string]: unknown;
}
export interface ListResourceSetsResponse extends JsonObject {
  ResourceSets?: ResourceSetSummaryList;
  NextToken?: PaginationToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceArn: ResourceArn;
}
export interface ListTagsForResourceResponse extends JsonObject {
  TagList?: TagList;
}

export interface ListThirdPartyFirewallFirewallPoliciesRequest
  extends JsonObject,
    PaginationQuery {
  ThirdPartyFirewall: ThirdPartyFirewall;
  MaxResults: PaginationMaxResults;
}
export interface ListThirdPartyFirewallFirewallPoliciesResponse extends JsonObject {
  ThirdPartyFirewallFirewallPolicies?: ThirdPartyFirewallFirewallPolicies;
  NextToken?: PaginationToken;
}

export interface PutAdminAccountRequest extends JsonObject {
  AdminAccount: AWSAccountId;
  AdminScope?: AdminScope;
}
export type PutAdminAccountResponse = JsonObject;

export interface PutAppsListRequest extends JsonObject {
  AppsList: AppsListData;
  TagList?: TagList;
}
export interface PutAppsListResponse extends JsonObject {
  AppsList?: AppsListData;
  AppsListArn?: ResourceArn;
}

export interface PutNotificationChannelRequest extends JsonObject {
  SnsTopicArn: ResourceArn;
  SnsRoleName: ResourceArn;
}
export type PutNotificationChannelResponse = JsonObject;

export interface PutPolicyRequest extends JsonObject {
  Policy: Policy;
  TagList?: TagList;
}
export interface PutPolicyResponse extends JsonObject {
  Policy?: Policy;
  PolicyArn?: ResourceArn;
}

export interface PutProtocolsListRequest extends JsonObject {
  ProtocolsList: ProtocolsListData;
  TagList?: TagList;
}
export interface PutProtocolsListResponse extends JsonObject {
  ProtocolsList?: ProtocolsListData;
  ProtocolsListArn?: ResourceArn;
}

export interface PutResourceSetRequest extends JsonObject {
  ResourceSet: ResourceSet;
  TagList?: TagList;
}
export interface PutResourceSetResponse extends JsonObject {
  ResourceSet: ResourceSet;
  ResourceSetArn: ResourceArn;
}

export interface TagResourceRequest extends JsonObject {
  ResourceArn: ResourceArn;
  TagList: TagList;
}
export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  ResourceArn: ResourceArn;
  TagKeys: TagKeyList;
}
export type UntagResourceResponse = JsonObject;

/** Operation ids of every endpoint, in OpenAPI document order. */
export const OPERATION_IDS = [
  "AssociateAdminAccount",
  "AssociateThirdPartyFirewall",
  "BatchAssociateResource",
  "BatchDisassociateResource",
  "DeleteAppsList",
  "DeleteNotificationChannel",
  "DeletePolicy",
  "DeleteProtocolsList",
  "DeleteResourceSet",
  "DisassociateAdminAccount",
  "DisassociateThirdPartyFirewall",
  "GetAdminAccount",
  "GetAdminScope",
  "GetAppsList",
  "GetComplianceDetail",
  "GetNotificationChannel",
  "GetPolicy",
  "GetProtectionStatus",
  "GetProtocolsList",
  "GetResourceSet",
  "GetThirdPartyFirewallAssociationStatus",
  "GetViolationDetails",
  "ListAdminAccountsForOrganization",
  "ListAdminsManagingAccount",
  "ListAppsLists",
  "ListComplianceStatus",
  "ListDiscoveredResources",
  "ListMemberAccounts",
  "ListPolicies",
  "ListProtocolsLists",
  "ListResourceSetResources",
  "ListResourceSets",
  "ListTagsForResource",
  "ListThirdPartyFirewallFirewallPolicies",
  "PutAdminAccount",
  "PutAppsList",
  "PutNotificationChannel",
  "PutPolicy",
  "PutProtocolsList",
  "PutResourceSet",
  "TagResource",
  "UntagResource",
] as const;

/** Operation id of one endpoint. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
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
 * Client for the AWS Firewall Manager Service API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class FmsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: FmsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://fms.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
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

  private async request<T>(
    operationId: OperationId,
    body: JsonObject,
    options?: RequestOptions,
    query?: PaginationQuery
  ): Promise<T> {
    const path = appendQuery(
      `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
      query === undefined ? {} : { MaxResults: query.MaxResults, NextToken: query.NextToken }
    );
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new FmsApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof FmsApiError) {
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

  /** Sets a Firewall Manager default administrator account. */
  associateAdminAccount(
    body: AssociateAdminAccountRequest,
    options?: RequestOptions
  ): Promise<AssociateAdminAccountResponse> {
    return this.request("AssociateAdminAccount", body, options);
  }

  /** Sets the policy administrator as a tenant administrator of a third-party firewall. */
  associateThirdPartyFirewall(
    body: AssociateThirdPartyFirewallRequest,
    options?: RequestOptions
  ): Promise<AssociateThirdPartyFirewallResponse> {
    return this.request("AssociateThirdPartyFirewall", body, options);
  }

  /** Associates resources to a Firewall Manager resource set. */
  batchAssociateResource(
    body: BatchAssociateResourceRequest,
    options?: RequestOptions
  ): Promise<BatchAssociateResourceResponse> {
    return this.request("BatchAssociateResource", body, options);
  }

  /** Disassociates resources from a Firewall Manager resource set. */
  batchDisassociateResource(
    body: BatchDisassociateResourceRequest,
    options?: RequestOptions
  ): Promise<BatchDisassociateResourceResponse> {
    return this.request("BatchDisassociateResource", body, options);
  }

  /** Permanently deletes an applications list. */
  deleteAppsList(
    body: DeleteAppsListRequest,
    options?: RequestOptions
  ): Promise<DeleteAppsListResponse> {
    return this.request("DeleteAppsList", body, options);
  }

  /** Deletes the SNS notification channel association. */
  deleteNotificationChannel(
    body: DeleteNotificationChannelRequest = {},
    options?: RequestOptions
  ): Promise<DeleteNotificationChannelResponse> {
    return this.request("DeleteNotificationChannel", body, options);
  }

  /** Permanently deletes a Firewall Manager policy. */
  deletePolicy(body: DeletePolicyRequest, options?: RequestOptions): Promise<DeletePolicyResponse> {
    return this.request("DeletePolicy", body, options);
  }

  /** Permanently deletes a protocols list. */
  deleteProtocolsList(
    body: DeleteProtocolsListRequest,
    options?: RequestOptions
  ): Promise<DeleteProtocolsListResponse> {
    return this.request("DeleteProtocolsList", body, options);
  }

  /** Deletes the specified resource set. */
  deleteResourceSet(
    body: DeleteResourceSetRequest,
    options?: RequestOptions
  ): Promise<DeleteResourceSetResponse> {
    return this.request("DeleteResourceSet", body, options);
  }

  /** Disassociates a Firewall Manager administrator account. */
  disassociateAdminAccount(
    body: DisassociateAdminAccountRequest = {},
    options?: RequestOptions
  ): Promise<DisassociateAdminAccountResponse> {
    return this.request("DisassociateAdminAccount", body, options);
  }

  /** Disassociates a policy administrator from a third-party firewall tenant. */
  disassociateThirdPartyFirewall(
    body: DisassociateThirdPartyFirewallRequest,
    options?: RequestOptions
  ): Promise<DisassociateThirdPartyFirewallResponse> {
    return this.request("DisassociateThirdPartyFirewall", body, options);
  }

  /** Returns the account associated as the default administrator. */
  getAdminAccount(
    body: GetAdminAccountRequest = {},
    options?: RequestOptions
  ): Promise<GetAdminAccountResponse> {
    return this.request("GetAdminAccount", body, options);
  }

  /** Returns the administrative scope of the specified account. */
  getAdminScope(
    body: GetAdminScopeRequest,
    options?: RequestOptions
  ): Promise<GetAdminScopeResponse> {
    return this.request("GetAdminScope", body, options);
  }

  /** Returns information about the specified applications list. */
  getAppsList(body: GetAppsListRequest, options?: RequestOptions): Promise<GetAppsListResponse> {
    return this.request("GetAppsList", body, options);
  }

  /** Returns compliance details for one member account and policy. */
  getComplianceDetail(
    body: GetComplianceDetailRequest,
    options?: RequestOptions
  ): Promise<GetComplianceDetailResponse> {
    return this.request("GetComplianceDetail", body, options);
  }

  /** Returns the SNS topic and role used to record Firewall Manager logs. */
  getNotificationChannel(
    body: GetNotificationChannelRequest = {},
    options?: RequestOptions
  ): Promise<GetNotificationChannelResponse> {
    return this.request("GetNotificationChannel", body, options);
  }

  /** Returns information about the specified policy. */
  getPolicy(body: GetPolicyRequest, options?: RequestOptions): Promise<GetPolicyResponse> {
    return this.request("GetPolicy", body, options);
  }

  /** Returns Shield Advanced attack summary information for a policy. */
  getProtectionStatus(
    body: GetProtectionStatusRequest,
    options?: RequestOptions
  ): Promise<GetProtectionStatusResponse> {
    return this.request("GetProtectionStatus", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns information about the specified protocols list. */
  getProtocolsList(
    body: GetProtocolsListRequest,
    options?: RequestOptions
  ): Promise<GetProtocolsListResponse> {
    return this.request("GetProtocolsList", body, options);
  }

  /** Gets information about a specific resource set. */
  getResourceSet(
    body: GetResourceSetRequest,
    options?: RequestOptions
  ): Promise<GetResourceSetResponse> {
    return this.request("GetResourceSet", body, options);
  }

  /** Returns the onboarding status of a third-party firewall tenant. */
  getThirdPartyFirewallAssociationStatus(
    body: GetThirdPartyFirewallAssociationStatusRequest,
    options?: RequestOptions
  ): Promise<GetThirdPartyFirewallAssociationStatusResponse> {
    return this.request("GetThirdPartyFirewallAssociationStatus", body, options);
  }

  /** Retrieves violations for a resource based on a policy and account. */
  getViolationDetails(
    body: GetViolationDetailsRequest,
    options?: RequestOptions
  ): Promise<GetViolationDetailsResponse> {
    return this.request("GetViolationDetails", body, options);
  }

  /** Lists the administrators in the organization onboarded to Firewall Manager. */
  listAdminAccountsForOrganization(
    body: ListAdminAccountsForOrganizationRequest = {},
    options?: RequestOptions
  ): Promise<ListAdminAccountsForOrganizationResponse> {
    return this.request("ListAdminAccountsForOrganization", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the accounts managing the specified member account. */
  listAdminsManagingAccount(
    body: ListAdminsManagingAccountRequest = {},
    options?: RequestOptions
  ): Promise<ListAdminsManagingAccountResponse> {
    return this.request("ListAdminsManagingAccount", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of applications list summaries. */
  listAppsLists(
    body: ListAppsListsRequest,
    options?: RequestOptions
  ): Promise<ListAppsListsResponse> {
    return this.request("ListAppsLists", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of policy compliance summaries. */
  listComplianceStatus(
    body: ListComplianceStatusRequest,
    options?: RequestOptions
  ): Promise<ListComplianceStatusResponse> {
    return this.request("ListComplianceStatus", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns resources available to be associated with a resource set. */
  listDiscoveredResources(
    body: ListDiscoveredResourcesRequest,
    options?: RequestOptions
  ): Promise<ListDiscoveredResourcesResponse> {
    return this.request("ListDiscoveredResources", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns the member accounts of the administrator's organization. */
  listMemberAccounts(
    body: ListMemberAccountsRequest = {},
    options?: RequestOptions
  ): Promise<ListMemberAccountsResponse> {
    return this.request("ListMemberAccounts", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of policy summaries. */
  listPolicies(
    body: ListPoliciesRequest = {},
    options?: RequestOptions
  ): Promise<ListPoliciesResponse> {
    return this.request("ListPolicies", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of protocols list summaries. */
  listProtocolsLists(
    body: ListProtocolsListsRequest,
    options?: RequestOptions
  ): Promise<ListProtocolsListsResponse> {
    return this.request("ListProtocolsLists", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns resources currently associated to a resource set. */
  listResourceSetResources(
    body: ListResourceSetResourcesRequest,
    options?: RequestOptions
  ): Promise<ListResourceSetResourcesResponse> {
    return this.request("ListResourceSetResources", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of resource set summaries. */
  listResourceSets(
    body: ListResourceSetsRequest = {},
    options?: RequestOptions
  ): Promise<ListResourceSetsResponse> {
    return this.request("ListResourceSets", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Retrieves the list of tags for the specified resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request("ListTagsForResource", body, options);
  }

  /** Lists third-party firewall policies associated with the tenant administrator. */
  listThirdPartyFirewallFirewallPolicies(
    body: ListThirdPartyFirewallFirewallPoliciesRequest,
    options?: RequestOptions
  ): Promise<ListThirdPartyFirewallFirewallPoliciesResponse> {
    return this.request("ListThirdPartyFirewallFirewallPolicies", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Creates or updates a Firewall Manager administrator account. */
  putAdminAccount(
    body: PutAdminAccountRequest,
    options?: RequestOptions
  ): Promise<PutAdminAccountResponse> {
    return this.request("PutAdminAccount", body, options);
  }

  /** Creates an applications list. */
  putAppsList(body: PutAppsListRequest, options?: RequestOptions): Promise<PutAppsListResponse> {
    return this.request("PutAppsList", body, options);
  }

  /** Designates the IAM role and SNS topic used for logging. */
  putNotificationChannel(
    body: PutNotificationChannelRequest,
    options?: RequestOptions
  ): Promise<PutNotificationChannelResponse> {
    return this.request("PutNotificationChannel", body, options);
  }

  /** Creates a Firewall Manager policy. */
  putPolicy(body: PutPolicyRequest, options?: RequestOptions): Promise<PutPolicyResponse> {
    return this.request("PutPolicy", body, options);
  }

  /** Creates a protocols list. */
  putProtocolsList(
    body: PutProtocolsListRequest,
    options?: RequestOptions
  ): Promise<PutProtocolsListResponse> {
    return this.request("PutProtocolsList", body, options);
  }

  /** Creates a resource set. */
  putResourceSet(
    body: PutResourceSetRequest,
    options?: RequestOptions
  ): Promise<PutResourceSetResponse> {
    return this.request("PutResourceSet", body, options);
  }

  /** Adds one or more tags to a resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request("TagResource", body, options);
  }

  /** Removes one or more tags from a resource. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request("UntagResource", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: FmsClientConfig = {}): FmsClient {
  return new FmsClient(config);
}
