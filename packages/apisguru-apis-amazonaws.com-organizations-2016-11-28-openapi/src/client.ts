import { appendQuery, resolveSameOrigin } from "./url";
import type {
  AcceptHandshakeRequest,
  AcceptHandshakeResponse,
  AttachPolicyRequest,
  CancelHandshakeRequest,
  CancelHandshakeResponse,
  CloseAccountRequest,
  CreateAccountRequest,
  CreateAccountResponse,
  CreateGovCloudAccountRequest,
  CreateGovCloudAccountResponse,
  CreateOrganizationRequest,
  CreateOrganizationResponse,
  CreateOrganizationalUnitRequest,
  CreateOrganizationalUnitResponse,
  CreatePolicyRequest,
  CreatePolicyResponse,
  DeclineHandshakeRequest,
  DeclineHandshakeResponse,
  DeleteOrganizationalUnitRequest,
  DeletePolicyRequest,
  DeregisterDelegatedAdministratorRequest,
  DescribeAccountRequest,
  DescribeAccountResponse,
  DescribeCreateAccountStatusRequest,
  DescribeCreateAccountStatusResponse,
  DescribeEffectivePolicyRequest,
  DescribeEffectivePolicyResponse,
  DescribeHandshakeRequest,
  DescribeHandshakeResponse,
  DescribeOrganizationResponse,
  DescribeOrganizationalUnitRequest,
  DescribeOrganizationalUnitResponse,
  DescribePolicyRequest,
  DescribePolicyResponse,
  DescribeResourcePolicyResponse,
  DetachPolicyRequest,
  DisableAWSServiceAccessRequest,
  DisablePolicyTypeRequest,
  DisablePolicyTypeResponse,
  EmptyResponse,
  EnableAWSServiceAccessRequest,
  EnableAllFeaturesResponse,
  EnablePolicyTypeRequest,
  EnablePolicyTypeResponse,
  EndpointSpec,
  InviteAccountToOrganizationRequest,
  InviteAccountToOrganizationResponse,
  JsonObject,
  ListAWSServiceAccessForOrganizationResponse,
  ListAccountsForParentRequest,
  ListAccountsForParentResponse,
  ListAccountsResponse,
  ListChildrenRequest,
  ListChildrenResponse,
  ListCreateAccountStatusRequest,
  ListCreateAccountStatusResponse,
  ListDelegatedAdministratorsRequest,
  ListDelegatedAdministratorsResponse,
  ListDelegatedServicesForAccountRequest,
  ListDelegatedServicesForAccountResponse,
  ListHandshakesForAccountRequest,
  ListHandshakesForAccountResponse,
  ListHandshakesForOrganizationRequest,
  ListHandshakesForOrganizationResponse,
  ListOrganizationalUnitsForParentRequest,
  ListOrganizationalUnitsForParentResponse,
  ListParentsRequest,
  ListParentsResponse,
  ListPoliciesForTargetRequest,
  ListPoliciesForTargetResponse,
  ListPoliciesRequest,
  ListPoliciesResponse,
  ListRootsResponse,
  ListTagsForResourceRequest,
  ListTagsForResourceResponse,
  ListTargetsForPolicyRequest,
  ListTargetsForPolicyResponse,
  MoveAccountRequest,
  OrganizationsClientConfig,
  PageRequest,
  PutResourcePolicyRequest,
  PutResourcePolicyResponse,
  RegisterDelegatedAdministratorRequest,
  RemoveAccountFromOrganizationRequest,
  RequestOptions,
  TagResourceRequest,
  UntagResourceRequest,
  UpdateOrganizationalUnitRequest,
  UpdateOrganizationalUnitResponse,
  UpdatePolicyRequest,
  UpdatePolicyResponse,
} from "./types";

export type * from "./types";

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://organizations.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "AWSOrganizationsV20161128";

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

/**
 * Operation ids in declaration order. The route table is derived from this
 * list so each operation name is stored exactly once.
 */
const OPS = [
  "AcceptHandshake",
  "AttachPolicy",
  "CancelHandshake",
  "CloseAccount",
  "CreateAccount",
  "CreateGovCloudAccount",
  "CreateOrganization",
  "CreateOrganizationalUnit",
  "CreatePolicy",
  "DeclineHandshake",
  "DeleteOrganization",
  "DeleteOrganizationalUnit",
  "DeletePolicy",
  "DeleteResourcePolicy",
  "DeregisterDelegatedAdministrator",
  "DescribeAccount",
  "DescribeCreateAccountStatus",
  "DescribeEffectivePolicy",
  "DescribeHandshake",
  "DescribeOrganization",
  "DescribeOrganizationalUnit",
  "DescribePolicy",
  "DescribeResourcePolicy",
  "DetachPolicy",
  "DisableAWSServiceAccess",
  "DisablePolicyType",
  "EnableAWSServiceAccess",
  "EnableAllFeatures",
  "EnablePolicyType",
  "InviteAccountToOrganization",
  "LeaveOrganization",
  "ListAWSServiceAccessForOrganization",
  "ListAccounts",
  "ListAccountsForParent",
  "ListChildren",
  "ListCreateAccountStatus",
  "ListDelegatedAdministrators",
  "ListDelegatedServicesForAccount",
  "ListHandshakesForAccount",
  "ListHandshakesForOrganization",
  "ListOrganizationalUnitsForParent",
  "ListParents",
  "ListPolicies",
  "ListPoliciesForTarget",
  "ListRoots",
  "ListTagsForResource",
  "ListTargetsForPolicy",
  "MoveAccount",
  "PutResourcePolicy",
  "RegisterDelegatedAdministrator",
  "RemoveAccountFromOrganization",
  "TagResource",
  "UntagResource",
  "UpdateOrganizationalUnit",
  "UpdatePolicy",
] as const;

export type OperationId = (typeof OPS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

const RETRYABLE: Record<number, true> = { 429: true, 500: true, 502: true, 503: true, 504: true };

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

  private request<T>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const target = `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
    const url = this.buildUrl(query === undefined ? target : appendQuery(target, query));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers ?? {};

    const attempt = async (n: number): Promise<T> => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      const last = n >= this.maxRetries;
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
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
        if (RETRYABLE[response.status] && !last) {
          await sleep(backoffMs(n, response.headers.get("Retry-After")));
          return attempt(n + 1);
        }
        throw new OrganizationsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof OrganizationsApiError || last) {
          throw error;
        }
        await sleep(backoffMs(n, null));
        return attempt(n + 1);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    };

    return attempt(0);
  }

  /** Accepts a handshake request from another account. */
  acceptHandshake(body: AcceptHandshakeRequest, options?: RequestOptions): Promise<AcceptHandshakeResponse> {
    return this.request<AcceptHandshakeResponse>("AcceptHandshake", body, options);
  }

  /** Attaches a policy to a root, OU or account. */
  attachPolicy(body: AttachPolicyRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("AttachPolicy", body, options);
  }

  /** Cancels a handshake originated by this account. */
  cancelHandshake(body: CancelHandshakeRequest, options?: RequestOptions): Promise<CancelHandshakeResponse> {
    return this.request<CancelHandshakeResponse>("CancelHandshake", body, options);
  }

  /** Closes a member account. */
  closeAccount(body: CloseAccountRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("CloseAccount", body, options);
  }

  /** Creates an account that joins the organization. */
  createAccount(body: CreateAccountRequest, options?: RequestOptions): Promise<CreateAccountResponse> {
    return this.request<CreateAccountResponse>("CreateAccount", body, options);
  }

  /** Creates a GovCloud account linked to a commercial account. */
  createGovCloudAccount(body: CreateGovCloudAccountRequest, options?: RequestOptions): Promise<CreateGovCloudAccountResponse> {
    return this.request<CreateGovCloudAccountResponse>("CreateGovCloudAccount", body, options);
  }

  /** Creates an organization with the calling account as management account. */
  createOrganization(body: CreateOrganizationRequest = {}, options?: RequestOptions): Promise<CreateOrganizationResponse> {
    return this.request<CreateOrganizationResponse>("CreateOrganization", body, options);
  }

  /** Creates an organizational unit. */
  createOrganizationalUnit(body: CreateOrganizationalUnitRequest, options?: RequestOptions): Promise<CreateOrganizationalUnitResponse> {
    return this.request<CreateOrganizationalUnitResponse>("CreateOrganizationalUnit", body, options);
  }

  /** Creates an organization policy. */
  createPolicy(body: CreatePolicyRequest, options?: RequestOptions): Promise<CreatePolicyResponse> {
    return this.request<CreatePolicyResponse>("CreatePolicy", body, options);
  }

  /** Declines a handshake request. */
  declineHandshake(body: DeclineHandshakeRequest, options?: RequestOptions): Promise<DeclineHandshakeResponse> {
    return this.request<DeclineHandshakeResponse>("DeclineHandshake", body, options);
  }

  /** Deletes the organization. */
  deleteOrganization(body: JsonObject = {}, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteOrganization", body, options);
  }

  /** Deletes an organizational unit. */
  deleteOrganizationalUnit(body: DeleteOrganizationalUnitRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteOrganizationalUnit", body, options);
  }

  /** Deletes an organization policy. */
  deletePolicy(body: DeletePolicyRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeletePolicy", body, options);
  }

  /** Deletes the organization resource policy. */
  deleteResourcePolicy(body: JsonObject = {}, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteResourcePolicy", body, options);
  }

  /** Revokes delegated administrator privileges from an account. */
  deregisterDelegatedAdministrator(body: DeregisterDelegatedAdministratorRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeregisterDelegatedAdministrator", body, options);
  }

  /** Describes an account in the organization. */
  describeAccount(body: DescribeAccountRequest, options?: RequestOptions): Promise<DescribeAccountResponse> {
    return this.request<DescribeAccountResponse>("DescribeAccount", body, options);
  }

  /** Retrieves the status of an account creation request. */
  describeCreateAccountStatus(body: DescribeCreateAccountStatusRequest, options?: RequestOptions): Promise<DescribeCreateAccountStatusResponse> {
    return this.request<DescribeCreateAccountStatusResponse>("DescribeCreateAccountStatus", body, options);
  }

  /** Returns the effective policy for a policy type and account. */
  describeEffectivePolicy(body: DescribeEffectivePolicyRequest, options?: RequestOptions): Promise<DescribeEffectivePolicyResponse> {
    return this.request<DescribeEffectivePolicyResponse>("DescribeEffectivePolicy", body, options);
  }

  /** Describes a handshake. */
  describeHandshake(body: DescribeHandshakeRequest, options?: RequestOptions): Promise<DescribeHandshakeResponse> {
    return this.request<DescribeHandshakeResponse>("DescribeHandshake", body, options);
  }

  /** Describes the organization of the calling account. */
  describeOrganization(body: JsonObject = {}, options?: RequestOptions): Promise<DescribeOrganizationResponse> {
    return this.request<DescribeOrganizationResponse>("DescribeOrganization", body, options);
  }

  /** Describes an organizational unit. */
  describeOrganizationalUnit(body: DescribeOrganizationalUnitRequest, options?: RequestOptions): Promise<DescribeOrganizationalUnitResponse> {
    return this.request<DescribeOrganizationalUnitResponse>("DescribeOrganizationalUnit", body, options);
  }

  /** Describes an organization policy. */
  describePolicy(body: DescribePolicyRequest, options?: RequestOptions): Promise<DescribePolicyResponse> {
    return this.request<DescribePolicyResponse>("DescribePolicy", body, options);
  }

  /** Describes the organization resource policy. */
  describeResourcePolicy(body: JsonObject = {}, options?: RequestOptions): Promise<DescribeResourcePolicyResponse> {
    return this.request<DescribeResourcePolicyResponse>("DescribeResourcePolicy", body, options);
  }

  /** Detaches a policy from a root, OU or account. */
  detachPolicy(body: DetachPolicyRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DetachPolicy", body, options);
  }

  /** Disables integration of a service with the organization. */
  disableAWSServiceAccess(body: DisableAWSServiceAccessRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DisableAWSServiceAccess", body, options);
  }

  /** Disables a policy type in a root. */
  disablePolicyType(body: DisablePolicyTypeRequest, options?: RequestOptions): Promise<DisablePolicyTypeResponse> {
    return this.request<DisablePolicyTypeResponse>("DisablePolicyType", body, options);
  }

  /** Enables integration of a service with the organization. */
  enableAWSServiceAccess(body: EnableAWSServiceAccessRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("EnableAWSServiceAccess", body, options);
  }

  /** Enables all features in the organization. */
  enableAllFeatures(body: JsonObject = {}, options?: RequestOptions): Promise<EnableAllFeaturesResponse> {
    return this.request<EnableAllFeaturesResponse>("EnableAllFeatures", body, options);
  }

  /** Enables a policy type in a root. */
  enablePolicyType(body: EnablePolicyTypeRequest, options?: RequestOptions): Promise<EnablePolicyTypeResponse> {
    return this.request<EnablePolicyTypeResponse>("EnablePolicyType", body, options);
  }

  /** Invites an account to join the organization. */
  inviteAccountToOrganization(body: InviteAccountToOrganizationRequest, options?: RequestOptions): Promise<InviteAccountToOrganizationResponse> {
    return this.request<InviteAccountToOrganizationResponse>("InviteAccountToOrganization", body, options);
  }

  /** Removes the calling member account from the organization. */
  leaveOrganization(body: JsonObject = {}, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("LeaveOrganization", body, options);
  }

  /** Lists the services enabled for integration with the organization. */
  listAWSServiceAccessForOrganization(body: PageRequest = {}, options?: RequestOptions): Promise<ListAWSServiceAccessForOrganizationResponse> {
    return this.request<ListAWSServiceAccessForOrganizationResponse>("ListAWSServiceAccessForOrganization", body, options, pageQuery(body));
  }

  /** Lists all accounts in the organization. */
  listAccounts(body: PageRequest = {}, options?: RequestOptions): Promise<ListAccountsResponse> {
    return this.request<ListAccountsResponse>("ListAccounts", body, options, pageQuery(body));
  }

  /** Lists the accounts directly under a root or OU. */
  listAccountsForParent(body: ListAccountsForParentRequest, options?: RequestOptions): Promise<ListAccountsForParentResponse> {
    return this.request<ListAccountsForParentResponse>("ListAccountsForParent", body, options, pageQuery(body));
  }

  /** Lists the children of a root or OU. */
  listChildren(body: ListChildrenRequest, options?: RequestOptions): Promise<ListChildrenResponse> {
    return this.request<ListChildrenResponse>("ListChildren", body, options, pageQuery(body));
  }

  /** Lists account creation requests by state. */
  listCreateAccountStatus(body: ListCreateAccountStatusRequest = {}, options?: RequestOptions): Promise<ListCreateAccountStatusResponse> {
    return this.request<ListCreateAccountStatusResponse>("ListCreateAccountStatus", body, options, pageQuery(body));
  }

  /** Lists delegated administrators in the organization. */
  listDelegatedAdministrators(body: ListDelegatedAdministratorsRequest = {}, options?: RequestOptions): Promise<ListDelegatedAdministratorsResponse> {
    return this.request<ListDelegatedAdministratorsResponse>("ListDelegatedAdministrators", body, options, pageQuery(body));
  }

  /** Lists the services for which an account is a delegated administrator. */
  listDelegatedServicesForAccount(body: ListDelegatedServicesForAccountRequest, options?: RequestOptions): Promise<ListDelegatedServicesForAccountResponse> {
    return this.request<ListDelegatedServicesForAccountResponse>("ListDelegatedServicesForAccount", body, options, pageQuery(body));
  }

  /** Lists handshakes for the calling account. */
  listHandshakesForAccount(body: ListHandshakesForAccountRequest = {}, options?: RequestOptions): Promise<ListHandshakesForAccountResponse> {
    return this.request<ListHandshakesForAccountResponse>("ListHandshakesForAccount", body, options, pageQuery(body));
  }

  /** Lists handshakes for the organization. */
  listHandshakesForOrganization(body: ListHandshakesForOrganizationRequest = {}, options?: RequestOptions): Promise<ListHandshakesForOrganizationResponse> {
    return this.request<ListHandshakesForOrganizationResponse>("ListHandshakesForOrganization", body, options, pageQuery(body));
  }

  /** Lists the OUs in a parent root or OU. */
  listOrganizationalUnitsForParent(body: ListOrganizationalUnitsForParentRequest, options?: RequestOptions): Promise<ListOrganizationalUnitsForParentResponse> {
    return this.request<ListOrganizationalUnitsForParentResponse>("ListOrganizationalUnitsForParent", body, options, pageQuery(body));
  }

  /** Lists the parents of a child OU or account. */
  listParents(body: ListParentsRequest, options?: RequestOptions): Promise<ListParentsResponse> {
    return this.request<ListParentsResponse>("ListParents", body, options, pageQuery(body));
  }

  /** Lists policies of a given type. */
  listPolicies(body: ListPoliciesRequest, options?: RequestOptions): Promise<ListPoliciesResponse> {
    return this.request<ListPoliciesResponse>("ListPolicies", body, options, pageQuery(body));
  }

  /** Lists policies of a given type attached to a target. */
  listPoliciesForTarget(body: ListPoliciesForTargetRequest, options?: RequestOptions): Promise<ListPoliciesForTargetResponse> {
    return this.request<ListPoliciesForTargetResponse>("ListPoliciesForTarget", body, options, pageQuery(body));
  }

  /** Lists the roots in the organization. */
  listRoots(body: PageRequest = {}, options?: RequestOptions): Promise<ListRootsResponse> {
    return this.request<ListRootsResponse>("ListRoots", body, options, pageQuery(body));
  }

  /** Lists the tags attached to a resource. */
  listTagsForResource(body: ListTagsForResourceRequest, options?: RequestOptions): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>("ListTagsForResource", body, options, {
      NextToken: body.NextToken,
    });
  }

  /** Lists the targets a policy is attached to. */
  listTargetsForPolicy(body: ListTargetsForPolicyRequest, options?: RequestOptions): Promise<ListTargetsForPolicyResponse> {
    return this.request<ListTargetsForPolicyResponse>("ListTargetsForPolicy", body, options, pageQuery(body));
  }

  /** Moves an account between parents. */
  moveAccount(body: MoveAccountRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("MoveAccount", body, options);
  }

  /** Creates or updates the organization resource policy. */
  putResourcePolicy(body: PutResourcePolicyRequest, options?: RequestOptions): Promise<PutResourcePolicyResponse> {
    return this.request<PutResourcePolicyResponse>("PutResourcePolicy", body, options);
  }

  /** Registers an account as a delegated administrator. */
  registerDelegatedAdministrator(body: RegisterDelegatedAdministratorRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("RegisterDelegatedAdministrator", body, options);
  }

  /** Removes a member account from the organization. */
  removeAccountFromOrganization(body: RemoveAccountFromOrganizationRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("RemoveAccountFromOrganization", body, options);
  }

  /** Adds tags to a resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("TagResource", body, options);
  }

  /** Removes tags from a resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("UntagResource", body, options);
  }

  /** Renames an organizational unit. */
  updateOrganizationalUnit(body: UpdateOrganizationalUnitRequest, options?: RequestOptions): Promise<UpdateOrganizationalUnitResponse> {
    return this.request<UpdateOrganizationalUnitResponse>("UpdateOrganizationalUnit", body, options);
  }

  /** Updates an organization policy. */
  updatePolicy(body: UpdatePolicyRequest, options?: RequestOptions): Promise<UpdatePolicyResponse> {
    return this.request<UpdatePolicyResponse>("UpdatePolicy", body, options);
  }
}

function pageQuery(body: PageRequest): Record<string, string | number | undefined> {
  return { MaxResults: body.MaxResults, NextToken: body.NextToken };
}

/** Creates a client with the given configuration. */
export function createClient(config: OrganizationsClientConfig = {}): OrganizationsClient {
  return new OrganizationsClient(config);
}
