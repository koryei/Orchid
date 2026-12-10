/**
 * Zero-dependency TypeScript SDK for the AWS Organizations API (2016-11-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation (`/#X-Amz-Target=AWSOrganizationsV20161128.<Operation>`), matching
 * the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-organizations-2016-11-28-openapi.json`.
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

/** Credentials and transport configuration for {@link OrganizationsClient}. */
export interface OrganizationsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class OrganizationsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OrganizationsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://organizations.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "AWSOrganizationsV20161128";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** 12 digit AWS account identifier. */
export type AccountId = string;
/** Organization, root or OU identifier such as `o-abc1234567`. */
export type ResourceId = string;
/** Policy identifier such as `p-abc12345`. */
export type PolicyId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Policy type discriminator. */
export type PolicyType =
  | "SERVICE_CONTROL_POLICY"
  | "AISERVICES_OPT_OUT_POLICY"
  | "BACKUP_POLICY"
  | "TAG_POLICY";

/** One key/value tag. */
export interface Tag {
  Key: string;
  Value: string;
}

/** A handshake party (account, email or organization). */
export interface HandshakeParty {
  Id: string;
  Type: "ACCOUNT" | "EMAIL" | "ORGANIZATION";
}

/** A policy summary as returned by the policy list operations. */
export interface PolicySummary extends JsonObject {
  Id?: PolicyId;
  Arn?: string;
  Name?: string;
  Description?: string;
  Type?: PolicyType;
  AwsManaged?: boolean;
}

/** An account that is a member of the organization. */
export interface Account extends JsonObject {
  Id?: AccountId;
  Arn?: string;
  Email?: string;
  Name?: string;
  Status?: "ACTIVE" | "SUSPENDED" | "PENDING_CLOSURE";
  JoinedMethod?: "INVITED" | "CREATED";
  JoinedTimestamp?: string;
}

/** A root of the organization tree. */
export interface Root extends JsonObject {
  Id?: string;
  Arn?: string;
  Name?: string;
  PolicyTypes?: Array<{ Type?: PolicyType; Status?: string }>;
}

/** An organizational unit. */
export interface OrganizationalUnit extends JsonObject {
  Id?: string;
  Arn?: string;
  Name?: string;
}

/** A parent reference for an account or OU. */
export interface Parent extends JsonObject {
  Id?: string;
  Type?: "ROOT" | "ORGANIZATIONAL_UNIT";
}

/** A child reference for an account or OU. */
export interface Child extends JsonObject {
  Id?: string;
  Type?: "ACCOUNT" | "ORGANIZATIONAL_UNIT";
}

/** A handshake between two accounts. */
export interface Handshake extends JsonObject {
  Id?: string;
  Arn?: string;
  Parties?: HandshakeParty[];
  State?: string;
  Action?: string;
}

/** Result of an asynchronous account creation request. */
export interface CreateAccountStatus extends JsonObject {
  Id?: string;
  AccountName?: string;
  State?: "IN_PROGRESS" | "SUCCEEDED" | "FAILED";
  AccountId?: AccountId;
  GovCloudAccountId?: AccountId;
  FailureReason?: string;
}

/** An organization record. */
export interface Organization extends JsonObject {
  Id?: string;
  Arn?: string;
  FeatureSet?: "ALL" | "CONSOLIDATED_BILLING";
  MasterAccountArn?: string;
  MasterAccountId?: AccountId;
  MasterAccountEmail?: string;
}

/** A service principal enabled for the organization. */
export interface EnabledServicePrincipal extends JsonObject {
  ServicePrincipal?: string;
  DateEnabled?: string;
}

/** A service for which an account is a delegated administrator. */
export interface DelegatedService extends JsonObject {
  ServicePrincipal?: string;
  DelegationEnabledDate?: string;
}

/** Pagination fields shared by every list request. */
export interface PageRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface AcceptHandshakeRequest extends JsonObject {
  HandshakeId: string;
}

export interface AttachPolicyRequest extends JsonObject {
  PolicyId: PolicyId;
  TargetId: ResourceId;
}

export interface CancelHandshakeRequest extends JsonObject {
  HandshakeId: string;
}

export interface CloseAccountRequest extends JsonObject {
  AccountId: AccountId;
}

export interface CreateAccountRequest extends JsonObject {
  Email: string;
  AccountName: string;
  RoleName?: string;
  IamUserAccessToBilling?: "ALLOW" | "DENY";
  Tags?: Tag[];
}

export interface CreateGovCloudAccountRequest extends JsonObject {
  Email: string;
  AccountName: string;
  RoleName?: string;
  IamUserAccessToBilling?: "ALLOW" | "DENY";
  Tags?: Tag[];
}

export interface CreateOrganizationRequest extends JsonObject {
  FeatureSet?: "ALL" | "CONSOLIDATED_BILLING";
}

export interface CreateOrganizationalUnitRequest extends JsonObject {
  ParentId: ResourceId;
  Name: string;
  Tags?: Tag[];
}

export interface CreatePolicyRequest extends JsonObject {
  Content: string;
  Description: string;
  Name: string;
  Type: PolicyType;
  Tags?: Tag[];
}

export interface DeclineHandshakeRequest extends JsonObject {
  HandshakeId: string;
}

export interface DeleteOrganizationalUnitRequest extends JsonObject {
  OrganizationalUnitId: ResourceId;
}

export interface DeletePolicyRequest extends JsonObject {
  PolicyId: PolicyId;
}

export interface DeregisterDelegatedAdministratorRequest extends JsonObject {
  AccountId: AccountId;
  ServicePrincipal: string;
}

export interface DescribeAccountRequest extends JsonObject {
  AccountId: AccountId;
}

export interface DescribeCreateAccountStatusRequest extends JsonObject {
  CreateAccountRequestId: string;
}

export interface DescribeEffectivePolicyRequest extends JsonObject {
  PolicyType: PolicyType;
  TargetId?: ResourceId;
}

export interface DescribeHandshakeRequest extends JsonObject {
  HandshakeId: string;
}

export interface DescribeOrganizationalUnitRequest extends JsonObject {
  OrganizationalUnitId: ResourceId;
}

export interface DescribePolicyRequest extends JsonObject {
  PolicyId: PolicyId;
}

export interface DetachPolicyRequest extends JsonObject {
  PolicyId: PolicyId;
  TargetId: ResourceId;
}

export interface DisableAWSServiceAccessRequest extends JsonObject {
  ServicePrincipal: string;
}

export interface DisablePolicyTypeRequest extends JsonObject {
  RootId: ResourceId;
  PolicyType: PolicyType;
}

export interface EnableAWSServiceAccessRequest extends JsonObject {
  ServicePrincipal: string;
}

export interface EnablePolicyTypeRequest extends JsonObject {
  RootId: ResourceId;
  PolicyType: PolicyType;
}

export interface InviteAccountToOrganizationRequest extends JsonObject {
  Target: HandshakeParty;
  Notes?: string;
  Tags?: Tag[];
}

export interface ListAccountsForParentRequest extends PageRequest {
  ParentId: ResourceId;
}

export interface ListChildrenRequest extends PageRequest {
  ParentId: ResourceId;
  ChildType: "ACCOUNT" | "ORGANIZATIONAL_UNIT";
}

export interface ListCreateAccountStatusRequest extends PageRequest {
  States?: Array<"IN_PROGRESS" | "SUCCEEDED" | "FAILED">;
}

export interface ListDelegatedAdministratorsRequest extends PageRequest {
  ServicePrincipal?: string;
}

export interface ListDelegatedServicesForAccountRequest extends PageRequest {
  AccountId: AccountId;
}

export interface ListHandshakesFilter extends JsonObject {
  ActionType?: string;
  ParentHandshakeId?: string;
}

export interface ListHandshakesForAccountRequest extends PageRequest {
  Filter?: ListHandshakesFilter;
}

export interface ListHandshakesForOrganizationRequest extends PageRequest {
  Filter?: ListHandshakesFilter;
}

export interface ListOrganizationalUnitsForParentRequest extends PageRequest {
  ParentId: ResourceId;
}

export interface ListParentsRequest extends PageRequest {
  ChildId: ResourceId;
}

export interface ListPoliciesRequest extends PageRequest {
  Filter: PolicyType;
}

export interface ListPoliciesForTargetRequest extends PageRequest {
  TargetId: ResourceId;
  Filter: PolicyType;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceId: ResourceId;
  NextToken?: NextToken;
}

export interface ListTargetsForPolicyRequest extends PageRequest {
  PolicyId: PolicyId;
}

export interface MoveAccountRequest extends JsonObject {
  AccountId: AccountId;
  SourceParentId: ResourceId;
  DestinationParentId: ResourceId;
}

export interface PutResourcePolicyRequest extends JsonObject {
  Content: string;
  Tags?: Tag[];
}

export interface RegisterDelegatedAdministratorRequest extends JsonObject {
  AccountId: AccountId;
  ServicePrincipal: string;
}

export interface RemoveAccountFromOrganizationRequest extends JsonObject {
  AccountId: AccountId;
}

export interface TagResourceRequest extends JsonObject {
  ResourceId: ResourceId;
  Tags: Tag[];
}

export interface UntagResourceRequest extends JsonObject {
  ResourceId: ResourceId;
  TagKeys: string[];
}

export interface UpdateOrganizationalUnitRequest extends JsonObject {
  OrganizationalUnitId: ResourceId;
  Name?: string;
}

export interface UpdatePolicyRequest extends JsonObject {
  PolicyId: PolicyId;
  Name?: string;
  Description?: string;
  Content?: string;
}

export interface AcceptHandshakeResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface CancelHandshakeResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface DeclineHandshakeResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface CreateAccountResponse extends JsonObject {
  CreateAccountStatus?: CreateAccountStatus;
}

export interface CreateGovCloudAccountResponse extends JsonObject {
  CreateAccountStatus?: CreateAccountStatus;
}

export interface CreateOrganizationResponse extends JsonObject {
  Organization?: Organization;
}

export interface CreateOrganizationalUnitResponse extends JsonObject {
  OrganizationalUnit?: OrganizationalUnit;
}

export interface CreatePolicyResponse extends JsonObject {
  Policy?: JsonObject;
}

export interface DescribeAccountResponse extends JsonObject {
  Account?: Account;
}

export interface DescribeCreateAccountStatusResponse extends JsonObject {
  CreateAccountStatus?: CreateAccountStatus;
}

export interface DescribeEffectivePolicyResponse extends JsonObject {
  EffectivePolicy?: JsonObject;
}

export interface DescribeHandshakeResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface DescribeOrganizationResponse extends JsonObject {
  Organization?: Organization;
}

export interface DescribeOrganizationalUnitResponse extends JsonObject {
  OrganizationalUnit?: OrganizationalUnit;
}

export interface DescribePolicyResponse extends JsonObject {
  Policy?: JsonObject;
}

export interface DescribeResourcePolicyResponse extends JsonObject {
  ResourcePolicy?: JsonObject;
}

export interface DisablePolicyTypeResponse extends JsonObject {
  Root?: Root;
}

export interface EnableAllFeaturesResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface EnablePolicyTypeResponse extends JsonObject {
  Root?: Root;
}

export interface InviteAccountToOrganizationResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface ListAWSServiceAccessForOrganizationResponse extends JsonObject {
  EnabledServicePrincipals?: EnabledServicePrincipal[];
  NextToken?: NextToken;
}

export interface ListAccountsResponse extends JsonObject {
  Accounts?: Account[];
  NextToken?: NextToken;
}

export interface ListAccountsForParentResponse extends JsonObject {
  Accounts?: Account[];
  NextToken?: NextToken;
}

export interface ListChildrenResponse extends JsonObject {
  Children?: Child[];
  NextToken?: NextToken;
}

export interface ListCreateAccountStatusResponse extends JsonObject {
  CreateAccountStatuses?: CreateAccountStatus[];
  NextToken?: NextToken;
}

export interface ListDelegatedAdministratorsResponse extends JsonObject {
  DelegatedAdministrators?: Account[];
  NextToken?: NextToken;
}

export interface ListDelegatedServicesForAccountResponse extends JsonObject {
  DelegatedServices?: DelegatedService[];
  NextToken?: NextToken;
}

export interface ListHandshakesForAccountResponse extends JsonObject {
  Handshakes?: Handshake[];
  NextToken?: NextToken;
}

export interface ListHandshakesForOrganizationResponse extends JsonObject {
  Handshakes?: Handshake[];
  NextToken?: NextToken;
}

export interface ListOrganizationalUnitsForParentResponse extends JsonObject {
  OrganizationalUnits?: OrganizationalUnit[];
  NextToken?: NextToken;
}

export interface ListParentsResponse extends JsonObject {
  Parents?: Parent[];
  NextToken?: NextToken;
}

export interface ListPoliciesResponse extends JsonObject {
  Policies?: PolicySummary[];
  NextToken?: NextToken;
}

export interface ListPoliciesForTargetResponse extends JsonObject {
  Policies?: PolicySummary[];
  NextToken?: NextToken;
}

export interface ListRootsResponse extends JsonObject {
  Roots?: Root[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
  NextToken?: NextToken;
}

export interface ListTargetsForPolicyResponse extends JsonObject {
  Targets?: JsonObject[];
  NextToken?: NextToken;
}

export interface PutResourcePolicyResponse extends JsonObject {
  ResourcePolicy?: JsonObject;
}

export interface UpdateOrganizationalUnitResponse extends JsonObject {
  OrganizationalUnit?: OrganizationalUnit;
}

export interface UpdatePolicyResponse extends JsonObject {
  Policy?: JsonObject;
}

export type EmptyResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.AcceptHandshake", operationId: "AcceptHandshake" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.AttachPolicy", operationId: "AttachPolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.CancelHandshake", operationId: "CancelHandshake" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.CloseAccount", operationId: "CloseAccount" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.CreateAccount", operationId: "CreateAccount" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.CreateGovCloudAccount", operationId: "CreateGovCloudAccount" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.CreateOrganization", operationId: "CreateOrganization" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.CreateOrganizationalUnit", operationId: "CreateOrganizationalUnit" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.CreatePolicy", operationId: "CreatePolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DeclineHandshake", operationId: "DeclineHandshake" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DeleteOrganization", operationId: "DeleteOrganization" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DeleteOrganizationalUnit", operationId: "DeleteOrganizationalUnit" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DeletePolicy", operationId: "DeletePolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DeleteResourcePolicy", operationId: "DeleteResourcePolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DeregisterDelegatedAdministrator", operationId: "DeregisterDelegatedAdministrator" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeAccount", operationId: "DescribeAccount" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeCreateAccountStatus", operationId: "DescribeCreateAccountStatus" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeEffectivePolicy", operationId: "DescribeEffectivePolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeHandshake", operationId: "DescribeHandshake" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeOrganization", operationId: "DescribeOrganization" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeOrganizationalUnit", operationId: "DescribeOrganizationalUnit" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DescribePolicy", operationId: "DescribePolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeResourcePolicy", operationId: "DescribeResourcePolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DetachPolicy", operationId: "DetachPolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DisableAWSServiceAccess", operationId: "DisableAWSServiceAccess" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.DisablePolicyType", operationId: "DisablePolicyType" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.EnableAWSServiceAccess", operationId: "EnableAWSServiceAccess" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.EnableAllFeatures", operationId: "EnableAllFeatures" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.EnablePolicyType", operationId: "EnablePolicyType" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.InviteAccountToOrganization", operationId: "InviteAccountToOrganization" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.LeaveOrganization", operationId: "LeaveOrganization" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListAWSServiceAccessForOrganization", operationId: "ListAWSServiceAccessForOrganization" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListAccounts", operationId: "ListAccounts" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListAccountsForParent", operationId: "ListAccountsForParent" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListChildren", operationId: "ListChildren" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListCreateAccountStatus", operationId: "ListCreateAccountStatus" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListDelegatedAdministrators", operationId: "ListDelegatedAdministrators" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListDelegatedServicesForAccount", operationId: "ListDelegatedServicesForAccount" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListHandshakesForAccount", operationId: "ListHandshakesForAccount" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListHandshakesForOrganization", operationId: "ListHandshakesForOrganization" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListOrganizationalUnitsForParent", operationId: "ListOrganizationalUnitsForParent" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListParents", operationId: "ListParents" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListPolicies", operationId: "ListPolicies" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListPoliciesForTarget", operationId: "ListPoliciesForTarget" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListRoots", operationId: "ListRoots" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListTagsForResource", operationId: "ListTagsForResource" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.ListTargetsForPolicy", operationId: "ListTargetsForPolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.MoveAccount", operationId: "MoveAccount" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.PutResourcePolicy", operationId: "PutResourcePolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.RegisterDelegatedAdministrator", operationId: "RegisterDelegatedAdministrator" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.RemoveAccountFromOrganization", operationId: "RemoveAccountFromOrganization" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.TagResource", operationId: "TagResource" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.UntagResource", operationId: "UntagResource" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.UpdateOrganizationalUnit", operationId: "UpdateOrganizationalUnit" },
  { method: "POST", path: "/#X-Amz-Target=AWSOrganizationsV20161128.UpdatePolicy", operationId: "UpdatePolicy" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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
 * Client for the AWS Organizations API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class OrganizationsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: OrganizationsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://organizations.${region}.amazonaws.com`).replace(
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

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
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
        throw new OrganizationsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof OrganizationsApiError) {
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

  /** Accepts a handshake request from another account. */
  acceptHandshake(body: AcceptHandshakeRequest, options?: RequestOptions): Promise<AcceptHandshakeResponse> {
    return this.request<AcceptHandshakeResponse>("AcceptHandshake", "/#X-Amz-Target=AWSOrganizationsV20161128.AcceptHandshake", body, options);
  }

  /** Attaches a policy to a root, OU or account. */
  attachPolicy(body: AttachPolicyRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("AttachPolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.AttachPolicy", body, options);
  }

  /** Cancels a handshake originated by this account. */
  cancelHandshake(body: CancelHandshakeRequest, options?: RequestOptions): Promise<CancelHandshakeResponse> {
    return this.request<CancelHandshakeResponse>("CancelHandshake", "/#X-Amz-Target=AWSOrganizationsV20161128.CancelHandshake", body, options);
  }

  /** Closes a member account. */
  closeAccount(body: CloseAccountRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("CloseAccount", "/#X-Amz-Target=AWSOrganizationsV20161128.CloseAccount", body, options);
  }

  /** Creates an account that joins the organization. */
  createAccount(body: CreateAccountRequest, options?: RequestOptions): Promise<CreateAccountResponse> {
    return this.request<CreateAccountResponse>("CreateAccount", "/#X-Amz-Target=AWSOrganizationsV20161128.CreateAccount", body, options);
  }

  /** Creates a GovCloud account linked to a commercial account. */
  createGovCloudAccount(body: CreateGovCloudAccountRequest, options?: RequestOptions): Promise<CreateGovCloudAccountResponse> {
    return this.request<CreateGovCloudAccountResponse>("CreateGovCloudAccount", "/#X-Amz-Target=AWSOrganizationsV20161128.CreateGovCloudAccount", body, options);
  }

  /** Creates an organization with the calling account as management account. */
  createOrganization(body: CreateOrganizationRequest = {}, options?: RequestOptions): Promise<CreateOrganizationResponse> {
    return this.request<CreateOrganizationResponse>("CreateOrganization", "/#X-Amz-Target=AWSOrganizationsV20161128.CreateOrganization", body, options);
  }

  /** Creates an organizational unit. */
  createOrganizationalUnit(body: CreateOrganizationalUnitRequest, options?: RequestOptions): Promise<CreateOrganizationalUnitResponse> {
    return this.request<CreateOrganizationalUnitResponse>("CreateOrganizationalUnit", "/#X-Amz-Target=AWSOrganizationsV20161128.CreateOrganizationalUnit", body, options);
  }

  /** Creates an organization policy. */
  createPolicy(body: CreatePolicyRequest, options?: RequestOptions): Promise<CreatePolicyResponse> {
    return this.request<CreatePolicyResponse>("CreatePolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.CreatePolicy", body, options);
  }

  /** Declines a handshake request. */
  declineHandshake(body: DeclineHandshakeRequest, options?: RequestOptions): Promise<DeclineHandshakeResponse> {
    return this.request<DeclineHandshakeResponse>("DeclineHandshake", "/#X-Amz-Target=AWSOrganizationsV20161128.DeclineHandshake", body, options);
  }

  /** Deletes the organization. */
  deleteOrganization(body: JsonObject = {}, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteOrganization", "/#X-Amz-Target=AWSOrganizationsV20161128.DeleteOrganization", body, options);
  }

  /** Deletes an organizational unit. */
  deleteOrganizationalUnit(body: DeleteOrganizationalUnitRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteOrganizationalUnit", "/#X-Amz-Target=AWSOrganizationsV20161128.DeleteOrganizationalUnit", body, options);
  }

  /** Deletes an organization policy. */
  deletePolicy(body: DeletePolicyRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeletePolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.DeletePolicy", body, options);
  }

  /** Deletes the organization resource policy. */
  deleteResourcePolicy(body: JsonObject = {}, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteResourcePolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.DeleteResourcePolicy", body, options);
  }

  /** Revokes delegated administrator privileges from an account. */
  deregisterDelegatedAdministrator(body: DeregisterDelegatedAdministratorRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeregisterDelegatedAdministrator", "/#X-Amz-Target=AWSOrganizationsV20161128.DeregisterDelegatedAdministrator", body, options);
  }

  /** Describes an account in the organization. */
  describeAccount(body: DescribeAccountRequest, options?: RequestOptions): Promise<DescribeAccountResponse> {
    return this.request<DescribeAccountResponse>("DescribeAccount", "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeAccount", body, options);
  }

  /** Retrieves the status of an account creation request. */
  describeCreateAccountStatus(body: DescribeCreateAccountStatusRequest, options?: RequestOptions): Promise<DescribeCreateAccountStatusResponse> {
    return this.request<DescribeCreateAccountStatusResponse>("DescribeCreateAccountStatus", "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeCreateAccountStatus", body, options);
  }

  /** Returns the effective policy for a policy type and account. */
  describeEffectivePolicy(body: DescribeEffectivePolicyRequest, options?: RequestOptions): Promise<DescribeEffectivePolicyResponse> {
    return this.request<DescribeEffectivePolicyResponse>("DescribeEffectivePolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeEffectivePolicy", body, options);
  }

  /** Describes a handshake. */
  describeHandshake(body: DescribeHandshakeRequest, options?: RequestOptions): Promise<DescribeHandshakeResponse> {
    return this.request<DescribeHandshakeResponse>("DescribeHandshake", "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeHandshake", body, options);
  }

  /** Describes the organization of the calling account. */
  describeOrganization(body: JsonObject = {}, options?: RequestOptions): Promise<DescribeOrganizationResponse> {
    return this.request<DescribeOrganizationResponse>("DescribeOrganization", "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeOrganization", body, options);
  }

  /** Describes an organizational unit. */
  describeOrganizationalUnit(body: DescribeOrganizationalUnitRequest, options?: RequestOptions): Promise<DescribeOrganizationalUnitResponse> {
    return this.request<DescribeOrganizationalUnitResponse>("DescribeOrganizationalUnit", "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeOrganizationalUnit", body, options);
  }

  /** Describes an organization policy. */
  describePolicy(body: DescribePolicyRequest, options?: RequestOptions): Promise<DescribePolicyResponse> {
    return this.request<DescribePolicyResponse>("DescribePolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.DescribePolicy", body, options);
  }

  /** Describes the organization resource policy. */
  describeResourcePolicy(body: JsonObject = {}, options?: RequestOptions): Promise<DescribeResourcePolicyResponse> {
    return this.request<DescribeResourcePolicyResponse>("DescribeResourcePolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.DescribeResourcePolicy", body, options);
  }

  /** Detaches a policy from a root, OU or account. */
  detachPolicy(body: DetachPolicyRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DetachPolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.DetachPolicy", body, options);
  }

  /** Disables integration of a service with the organization. */
  disableAWSServiceAccess(body: DisableAWSServiceAccessRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DisableAWSServiceAccess", "/#X-Amz-Target=AWSOrganizationsV20161128.DisableAWSServiceAccess", body, options);
  }

  /** Disables a policy type in a root. */
  disablePolicyType(body: DisablePolicyTypeRequest, options?: RequestOptions): Promise<DisablePolicyTypeResponse> {
    return this.request<DisablePolicyTypeResponse>("DisablePolicyType", "/#X-Amz-Target=AWSOrganizationsV20161128.DisablePolicyType", body, options);
  }

  /** Enables integration of a service with the organization. */
  enableAWSServiceAccess(body: EnableAWSServiceAccessRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("EnableAWSServiceAccess", "/#X-Amz-Target=AWSOrganizationsV20161128.EnableAWSServiceAccess", body, options);
  }

  /** Enables all features in the organization. */
  enableAllFeatures(body: JsonObject = {}, options?: RequestOptions): Promise<EnableAllFeaturesResponse> {
    return this.request<EnableAllFeaturesResponse>("EnableAllFeatures", "/#X-Amz-Target=AWSOrganizationsV20161128.EnableAllFeatures", body, options);
  }

  /** Enables a policy type in a root. */
  enablePolicyType(body: EnablePolicyTypeRequest, options?: RequestOptions): Promise<EnablePolicyTypeResponse> {
    return this.request<EnablePolicyTypeResponse>("EnablePolicyType", "/#X-Amz-Target=AWSOrganizationsV20161128.EnablePolicyType", body, options);
  }

  /** Invites an account to join the organization. */
  inviteAccountToOrganization(body: InviteAccountToOrganizationRequest, options?: RequestOptions): Promise<InviteAccountToOrganizationResponse> {
    return this.request<InviteAccountToOrganizationResponse>("InviteAccountToOrganization", "/#X-Amz-Target=AWSOrganizationsV20161128.InviteAccountToOrganization", body, options);
  }

  /** Removes the calling member account from the organization. */
  leaveOrganization(body: JsonObject = {}, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("LeaveOrganization", "/#X-Amz-Target=AWSOrganizationsV20161128.LeaveOrganization", body, options);
  }

  /** Lists the services enabled for integration with the organization. */
  listAWSServiceAccessForOrganization(body: PageRequest = {}, options?: RequestOptions): Promise<ListAWSServiceAccessForOrganizationResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListAWSServiceAccessForOrganization", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListAWSServiceAccessForOrganizationResponse>("ListAWSServiceAccessForOrganization", path, body, options);
  }

  /** Lists all accounts in the organization. */
  listAccounts(body: PageRequest = {}, options?: RequestOptions): Promise<ListAccountsResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListAccounts", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListAccountsResponse>("ListAccounts", path, body, options);
  }

  /** Lists the accounts directly under a root or OU. */
  listAccountsForParent(body: ListAccountsForParentRequest, options?: RequestOptions): Promise<ListAccountsForParentResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListAccountsForParent", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListAccountsForParentResponse>("ListAccountsForParent", path, body, options);
  }

  /** Lists the children of a root or OU. */
  listChildren(body: ListChildrenRequest, options?: RequestOptions): Promise<ListChildrenResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListChildren", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListChildrenResponse>("ListChildren", path, body, options);
  }

  /** Lists account creation requests by state. */
  listCreateAccountStatus(body: ListCreateAccountStatusRequest = {}, options?: RequestOptions): Promise<ListCreateAccountStatusResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListCreateAccountStatus", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListCreateAccountStatusResponse>("ListCreateAccountStatus", path, body, options);
  }

  /** Lists delegated administrators in the organization. */
  listDelegatedAdministrators(body: ListDelegatedAdministratorsRequest = {}, options?: RequestOptions): Promise<ListDelegatedAdministratorsResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListDelegatedAdministrators", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListDelegatedAdministratorsResponse>("ListDelegatedAdministrators", path, body, options);
  }

  /** Lists the services for which an account is a delegated administrator. */
  listDelegatedServicesForAccount(body: ListDelegatedServicesForAccountRequest, options?: RequestOptions): Promise<ListDelegatedServicesForAccountResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListDelegatedServicesForAccount", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListDelegatedServicesForAccountResponse>("ListDelegatedServicesForAccount", path, body, options);
  }

  /** Lists handshakes for the calling account. */
  listHandshakesForAccount(body: ListHandshakesForAccountRequest = {}, options?: RequestOptions): Promise<ListHandshakesForAccountResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListHandshakesForAccount", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListHandshakesForAccountResponse>("ListHandshakesForAccount", path, body, options);
  }

  /** Lists handshakes for the organization. */
  listHandshakesForOrganization(body: ListHandshakesForOrganizationRequest = {}, options?: RequestOptions): Promise<ListHandshakesForOrganizationResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListHandshakesForOrganization", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListHandshakesForOrganizationResponse>("ListHandshakesForOrganization", path, body, options);
  }

  /** Lists the OUs in a parent root or OU. */
  listOrganizationalUnitsForParent(body: ListOrganizationalUnitsForParentRequest, options?: RequestOptions): Promise<ListOrganizationalUnitsForParentResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListOrganizationalUnitsForParent", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListOrganizationalUnitsForParentResponse>("ListOrganizationalUnitsForParent", path, body, options);
  }

  /** Lists the parents of a child OU or account. */
  listParents(body: ListParentsRequest, options?: RequestOptions): Promise<ListParentsResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListParents", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListParentsResponse>("ListParents", path, body, options);
  }

  /** Lists policies of a given type. */
  listPolicies(body: ListPoliciesRequest, options?: RequestOptions): Promise<ListPoliciesResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListPolicies", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListPoliciesResponse>("ListPolicies", path, body, options);
  }

  /** Lists policies of a given type attached to a target. */
  listPoliciesForTarget(body: ListPoliciesForTargetRequest, options?: RequestOptions): Promise<ListPoliciesForTargetResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListPoliciesForTarget", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListPoliciesForTargetResponse>("ListPoliciesForTarget", path, body, options);
  }

  /** Lists the roots in the organization. */
  listRoots(body: PageRequest = {}, options?: RequestOptions): Promise<ListRootsResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListRoots", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListRootsResponse>("ListRoots", path, body, options);
  }

  /** Lists the tags attached to a resource. */
  listTagsForResource(body: ListTagsForResourceRequest, options?: RequestOptions): Promise<ListTagsForResourceResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListTagsForResource", { NextToken: body.NextToken });
    return this.request<ListTagsForResourceResponse>("ListTagsForResource", path, body, options);
  }

  /** Lists the targets a policy is attached to. */
  listTargetsForPolicy(body: ListTargetsForPolicyRequest, options?: RequestOptions): Promise<ListTargetsForPolicyResponse> {
    const path = appendQuery("/#X-Amz-Target=AWSOrganizationsV20161128.ListTargetsForPolicy", { MaxResults: body.MaxResults, NextToken: body.NextToken });
    return this.request<ListTargetsForPolicyResponse>("ListTargetsForPolicy", path, body, options);
  }

  /** Moves an account between parents. */
  moveAccount(body: MoveAccountRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("MoveAccount", "/#X-Amz-Target=AWSOrganizationsV20161128.MoveAccount", body, options);
  }

  /** Creates or updates the organization resource policy. */
  putResourcePolicy(body: PutResourcePolicyRequest, options?: RequestOptions): Promise<PutResourcePolicyResponse> {
    return this.request<PutResourcePolicyResponse>("PutResourcePolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.PutResourcePolicy", body, options);
  }

  /** Registers an account as a delegated administrator. */
  registerDelegatedAdministrator(body: RegisterDelegatedAdministratorRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("RegisterDelegatedAdministrator", "/#X-Amz-Target=AWSOrganizationsV20161128.RegisterDelegatedAdministrator", body, options);
  }

  /** Removes a member account from the organization. */
  removeAccountFromOrganization(body: RemoveAccountFromOrganizationRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("RemoveAccountFromOrganization", "/#X-Amz-Target=AWSOrganizationsV20161128.RemoveAccountFromOrganization", body, options);
  }

  /** Adds tags to a resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("TagResource", "/#X-Amz-Target=AWSOrganizationsV20161128.TagResource", body, options);
  }

  /** Removes tags from a resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("UntagResource", "/#X-Amz-Target=AWSOrganizationsV20161128.UntagResource", body, options);
  }

  /** Renames an organizational unit. */
  updateOrganizationalUnit(body: UpdateOrganizationalUnitRequest, options?: RequestOptions): Promise<UpdateOrganizationalUnitResponse> {
    return this.request<UpdateOrganizationalUnitResponse>("UpdateOrganizationalUnit", "/#X-Amz-Target=AWSOrganizationsV20161128.UpdateOrganizationalUnit", body, options);
  }

  /** Updates an organization policy. */
  updatePolicy(body: UpdatePolicyRequest, options?: RequestOptions): Promise<UpdatePolicyResponse> {
    return this.request<UpdatePolicyResponse>("UpdatePolicy", "/#X-Amz-Target=AWSOrganizationsV20161128.UpdatePolicy", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: OrganizationsClientConfig = {}): OrganizationsClient {
  return new OrganizationsClient(config);
}
