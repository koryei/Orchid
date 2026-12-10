/**
 * Zero-dependency TypeScript SDK for the Amazon Detective API (2018-10-26).
 *
 * Only Web Standards are used: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is addressed by its REST path with path
 * parameters substituted and optional query parameters appended.
 */

/** Free-form JSON object used for map payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link DetectiveClient}. */
export interface DetectiveClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DetectiveApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DetectiveApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default regional endpoint (us-east-1) for the Detective API. */
export const DEFAULT_BASE_URL = "https://api.detective.us-east-1.amazonaws.com";
export const API_VERSION = "2018-10-26";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Data source packages that can be ingested by a behavior graph. */
export type DatasourcePackage = "DETECTIVE_CORE" | "EKS_AUDIT" | "ASFF_SECURITYHUB_FINDING";

/** Membership status of an account in a behavior graph. */
export type MemberStatus =
  | "INVITED"
  | "VERIFICATION_IN_PROGRESS"
  | "VERIFICATION_FAILED"
  | "ENABLED"
  | "ACCEPTED_BUT_DISABLED";

/** Reason a member account is accepted but not enabled. */
export type MemberDisabledReason = "VOLUME_TOO_HIGH" | "VOLUME_UNKNOWN";

/** Ingest state of a data source package. */
export type DatasourcePackageIngestState = "STARTED" | "STOPPED" | "DISABLED";

/** Invitation type of a behavior graph membership. */
export type InvitationType = "INVITATION" | "ORGANIZATION";

/** An Amazon Web Services account invited to, or enabled in, a graph. */
export interface Account {
  AccountId: string;
  EmailAddress: string;
}

/** Details about a member account in a behavior graph. */
export interface MemberDetail {
  AccountId?: string;
  EmailAddress?: string;
  GraphArn?: string;
  MasterId?: string;
  AdministratorId?: string;
  Status?: MemberStatus;
  DisabledReason?: MemberDisabledReason;
  InvitedTime?: string;
  UpdatedTime?: string;
  VolumeUsageInBytes?: number;
  VolumeUsageUpdatedTime?: string;
  PercentOfGraphUtilization?: number;
  PercentOfGraphUtilizationUpdatedTime?: string;
  InvitationType?: InvitationType;
  VolumeUsageByDatasourcePackage?: Record<string, DatasourcePackageUsageInfo>;
  DatasourcePackageIngestStates?: Record<string, DatasourcePackageIngestState>;
}

/** Information on the usage of a data source package. */
export interface DatasourcePackageUsageInfo {
  VolumeUsageInBytes?: number;
  VolumeUsageUpdateTime?: string;
}

/** Details about the data source packages ingested by a graph. */
export interface DatasourcePackageIngestDetail {
  DatasourcePackageIngestState?: DatasourcePackageIngestState;
  LastIngestStateChange?: Record<string, { Timestamp?: string }>;
}

/** A behavior graph in Detective. */
export interface Graph {
  Arn?: string;
  CreatedTime?: string;
}

/** Information about the Detective administrator account for an organization. */
export interface Administrator {
  AccountId?: string;
  GraphArn?: string;
  DelegationTime?: string;
}

/** A member account that could not be processed. */
export interface UnprocessedAccount {
  AccountId?: string;
  Reason?: string;
}

/** A behavior graph that could not be processed. */
export interface UnprocessedGraph {
  GraphArn?: string;
  Reason?: string;
}

/** Data source package history for one account in a behavior graph. */
export interface MembershipDatasources {
  AccountId?: string;
  GraphArn?: string;
  DatasourcePackageIngestHistory?: Record<string, Record<string, { Timestamp?: string }>>;
}

/** Response of {@link DetectiveClient.batchGetGraphMemberDatasources}. */
export interface BatchGetGraphMemberDatasourcesResponse {
  MemberDatasources?: MembershipDatasources[];
  UnprocessedAccounts?: UnprocessedAccount[];
}

/** Response of {@link DetectiveClient.batchGetMembershipDatasources}. */
export interface BatchGetMembershipDatasourcesResponse {
  MembershipDatasources?: MembershipDatasources[];
  UnprocessedGraphs?: UnprocessedGraph[];
}

/** Response of {@link DetectiveClient.createGraph}. */
export interface CreateGraphResponse {
  GraphArn?: string;
}

/** Response of {@link DetectiveClient.createMembers}. */
export interface CreateMembersResponse {
  Members?: MemberDetail[];
  UnprocessedAccounts?: UnprocessedAccount[];
}

/** Response of {@link DetectiveClient.deleteMembers}. */
export interface DeleteMembersResponse {
  AccountIds?: string[];
  UnprocessedAccounts?: UnprocessedAccount[];
}

/** Response of {@link DetectiveClient.describeOrganizationConfiguration}. */
export interface DescribeOrganizationConfigurationResponse {
  AutoEnable?: boolean;
}

/** Response of {@link DetectiveClient.getMembers}. */
export interface GetMembersResponse {
  MemberDetails?: MemberDetail[];
  UnprocessedAccounts?: UnprocessedAccount[];
}

/** Response of {@link DetectiveClient.listDatasourcePackages}. */
export interface ListDatasourcePackagesResponse {
  DatasourcePackages?: Record<string, DatasourcePackageIngestDetail>;
  NextToken?: string;
}

/** Response of {@link DetectiveClient.listGraphs}. */
export interface ListGraphsResponse {
  GraphList?: Graph[];
  NextToken?: string;
}

/** Response of {@link DetectiveClient.listInvitations}. */
export interface ListInvitationsResponse {
  Invitations?: MemberDetail[];
  NextToken?: string;
}

/** Response of {@link DetectiveClient.listMembers}. */
export interface ListMembersResponse {
  MemberDetails?: MemberDetail[];
  NextToken?: string;
}

/** Response of {@link DetectiveClient.listOrganizationAdminAccounts}. */
export interface ListOrganizationAdminAccountsResponse {
  Administrators?: Administrator[];
  NextToken?: string;
}

/** Response of {@link DetectiveClient.listTagsForResource}. */
export interface ListTagsForResourceResponse {
  Tags?: Record<string, string>;
}

/** Request body of {@link DetectiveClient.acceptInvitation}. */
export interface AcceptInvitationRequest {
  GraphArn: string;
}

/** Request body of {@link DetectiveClient.batchGetGraphMemberDatasources}. */
export interface BatchGetGraphMemberDatasourcesRequest {
  GraphArn: string;
  AccountIds: string[];
}

/** Request body of {@link DetectiveClient.batchGetMembershipDatasources}. */
export interface BatchGetMembershipDatasourcesRequest {
  GraphArns: string[];
}

/** Request body of {@link DetectiveClient.createGraph}. */
export interface CreateGraphRequest {
  Tags?: Record<string, string>;
}

/** Request body of {@link DetectiveClient.createMembers}. */
export interface CreateMembersRequest {
  GraphArn: string;
  Message?: string;
  DisableEmailNotification?: boolean;
  Accounts: Account[];
}

/** Request body of {@link DetectiveClient.deleteGraph}. */
export interface DeleteGraphRequest {
  GraphArn: string;
}

/** Request body of {@link DetectiveClient.deleteMembers}. */
export interface DeleteMembersRequest {
  GraphArn: string;
  AccountIds: string[];
}

/** Request body carrying only a behavior graph ARN. */
export interface GraphArnRequest {
  GraphArn: string;
}

/** Request body of {@link DetectiveClient.enableOrganizationAdminAccount}. */
export interface EnableOrganizationAdminAccountRequest {
  AccountId: string;
}

/** Request body of {@link DetectiveClient.getMembers}. */
export interface GetMembersRequest {
  GraphArn: string;
  AccountIds: string[];
}

/** Request body of {@link DetectiveClient.listDatasourcePackages}. */
export interface ListDatasourcePackagesRequest {
  GraphArn: string;
  NextToken?: string;
  MaxResults?: number;
}

/** Request body accepting only pagination fields. */
export interface PaginationRequest {
  NextToken?: string;
  MaxResults?: number;
}

/** Request body of {@link DetectiveClient.listMembers}. */
export interface ListMembersRequest extends PaginationRequest {
  GraphArn: string;
}

/** Request body of {@link DetectiveClient.tagResource}. */
export interface TagResourceRequest {
  Tags: Record<string, string>;
}

/** Request body of {@link DetectiveClient.updateDatasourcePackages}. */
export interface UpdateDatasourcePackagesRequest {
  GraphArn: string;
  DatasourcePackages: DatasourcePackage[];
}

/** Request body of {@link DetectiveClient.updateOrganizationConfiguration}. */
export interface UpdateOrganizationConfigurationRequest {
  GraphArn: string;
  AutoEnable?: boolean;
}

/** Request body of {@link DetectiveClient.startMonitoringMember}. */
export interface StartMonitoringMemberRequest {
  GraphArn: string;
  AccountId: string;
}

/**
 * Every (method, path) pair exposed by this SDK.
 *
 * Path templates use `{Name}` placeholders that mirror the OpenAPI document.
 */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: "/invitation", operationId: "AcceptInvitation" },
  {
    method: "POST",
    path: "/graph/datasources/get",
    operationId: "BatchGetGraphMemberDatasources",
  },
  {
    method: "POST",
    path: "/membership/datasources/get",
    operationId: "BatchGetMembershipDatasources",
  },
  { method: "POST", path: "/graph", operationId: "CreateGraph" },
  { method: "POST", path: "/graph/members", operationId: "CreateMembers" },
  { method: "POST", path: "/graph/removal", operationId: "DeleteGraph" },
  { method: "POST", path: "/graph/members/removal", operationId: "DeleteMembers" },
  {
    method: "POST",
    path: "/orgs/describeOrganizationConfiguration",
    operationId: "DescribeOrganizationConfiguration",
  },
  {
    method: "POST",
    path: "/orgs/disableAdminAccount",
    operationId: "DisableOrganizationAdminAccount",
  },
  { method: "POST", path: "/membership/removal", operationId: "DisassociateMembership" },
  {
    method: "POST",
    path: "/orgs/enableAdminAccount",
    operationId: "EnableOrganizationAdminAccount",
  },
  { method: "POST", path: "/graph/members/get", operationId: "GetMembers" },
  { method: "POST", path: "/graph/datasources/list", operationId: "ListDatasourcePackages" },
  { method: "POST", path: "/graphs/list", operationId: "ListGraphs" },
  { method: "POST", path: "/invitations/list", operationId: "ListInvitations" },
  { method: "POST", path: "/graph/members/list", operationId: "ListMembers" },
  { method: "POST", path: "/orgs/adminAccountslist", operationId: "ListOrganizationAdminAccounts" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/invitation/removal", operationId: "RejectInvitation" },
  { method: "POST", path: "/graph/member/monitoringstate", operationId: "StartMonitoringMember" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/graph/datasources/update", operationId: "UpdateDatasourcePackages" },
  {
    method: "POST",
    path: "/orgs/updateOrganizationConfiguration",
    operationId: "UpdateOrganizationConfiguration",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/**
 * Appends query parameters to a path, preserving any `#fragment`.
 *
 * `undefined` values are dropped and array values are repeated.
 */
export function appendQuery(path: string, query: Record<string, QueryValue>): string {
  const hashIndex = path.indexOf("#");
  const base = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else {
      params.append(key, String(value));
    }
  }
  const qs = params.toString();
  if (qs.length === 0) return path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${qs}${hash}`;
}

/**
 * Substitutes `{Name}` placeholders in a path template.
 *
 * Values are percent-encoded, except for characters listed in `safe`.
 */
export function expandPath(
  template: string,
  values: Record<string, string>,
  safe = ""
): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`missing path parameter: ${name}`);
    }
    let encoded = encodeURIComponent(value);
    for (const ch of safe) {
      encoded = encoded.split(encodeURIComponent(ch)).join(ch);
    }
    return encoded;
  });
}

/** Resolves a relative path against the base URL without escaping its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const normalized = path.replace(/\\/g, "/");
  if (normalized.startsWith("//") || normalized.startsWith("/\\")) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  const resolved = new URL(normalized, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  return resolved.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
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

function arnPath(template: string, resourceArn: string): string {
  return expandPath(template, { ResourceArn: resourceArn }, ":");
}

/** Per-call transport details shared by every generated method. */
interface CallOptions extends RequestOptions {
  body?: unknown;
}

/**
 * Client for the Amazon Detective API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class DetectiveClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DetectiveClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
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
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const external = options.signal ?? this.signal;
    const payload =
      options.body === undefined
        ? undefined
        : typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new DetectiveApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DetectiveApiError) throw error;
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

  /** Accepts an invitation to contribute data to a behavior graph. */
  acceptInvitation(body: AcceptInvitationRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("AcceptInvitation", "PUT", "/invitation", { ...options, body });
  }

  /** Gets data source package information for the behavior graph. */
  batchGetGraphMemberDatasources(
    body: BatchGetGraphMemberDatasourcesRequest,
    options?: RequestOptions
  ): Promise<BatchGetGraphMemberDatasourcesResponse> {
    return this.request<BatchGetGraphMemberDatasourcesResponse>(
      "BatchGetGraphMemberDatasources",
      "POST",
      "/graph/datasources/get",
      { ...options, body }
    );
  }

  /** Gets data source package history for an account. */
  batchGetMembershipDatasources(
    body: BatchGetMembershipDatasourcesRequest,
    options?: RequestOptions
  ): Promise<BatchGetMembershipDatasourcesResponse> {
    return this.request<BatchGetMembershipDatasourcesResponse>(
      "BatchGetMembershipDatasources",
      "POST",
      "/membership/datasources/get",
      { ...options, body }
    );
  }

  /** Creates a new behavior graph for the calling account. */
  createGraph(
    body: CreateGraphRequest = {},
    options?: RequestOptions
  ): Promise<CreateGraphResponse> {
    return this.request<CreateGraphResponse>("CreateGraph", "POST", "/graph", { ...options, body });
  }

  /** Sends invitations to, or enables, member accounts. */
  createMembers(
    body: CreateMembersRequest,
    options?: RequestOptions
  ): Promise<CreateMembersResponse> {
    return this.request<CreateMembersResponse>("CreateMembers", "POST", "/graph/members", {
      ...options,
      body,
    });
  }

  /** Disables the specified behavior graph and queues it for deletion. */
  deleteGraph(body: DeleteGraphRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("DeleteGraph", "POST", "/graph/removal", { ...options, body });
  }

  /** Removes member accounts from the behavior graph. */
  deleteMembers(
    body: DeleteMembersRequest,
    options?: RequestOptions
  ): Promise<DeleteMembersResponse> {
    return this.request<DeleteMembersResponse>("DeleteMembers", "POST", "/graph/members/removal", {
      ...options,
      body,
    });
  }

  /** Returns the organization behavior graph configuration. */
  describeOrganizationConfiguration(
    body: GraphArnRequest,
    options?: RequestOptions
  ): Promise<DescribeOrganizationConfigurationResponse> {
    return this.request<DescribeOrganizationConfigurationResponse>(
      "DescribeOrganizationConfiguration",
      "POST",
      "/orgs/describeOrganizationConfiguration",
      { ...options, body }
    );
  }

  /** Removes the Detective administrator account in the current Region. */
  disableOrganizationAdminAccount(options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DisableOrganizationAdminAccount",
      "POST",
      "/orgs/disableAdminAccount",
      options
    );
  }

  /** Removes the member account from the specified behavior graph. */
  disassociateMembership(body: GraphArnRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("DisassociateMembership", "POST", "/membership/removal", {
      ...options,
      body,
    });
  }

  /** Designates the Detective administrator account for the organization. */
  enableOrganizationAdminAccount(
    body: EnableOrganizationAdminAccountRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>("EnableOrganizationAdminAccount", "POST", "/orgs/enableAdminAccount", {
      ...options,
      body,
    });
  }

  /** Returns membership details for specified member accounts. */
  getMembers(body: GetMembersRequest, options?: RequestOptions): Promise<GetMembersResponse> {
    return this.request<GetMembersResponse>("GetMembers", "POST", "/graph/members/get", {
      ...options,
      body,
    });
  }

  /** Lists data source packages in the behavior graph. */
  listDatasourcePackages(
    body: ListDatasourcePackagesRequest,
    options?: RequestOptions
  ): Promise<ListDatasourcePackagesResponse> {
    return this.request<ListDatasourcePackagesResponse>(
      "ListDatasourcePackages",
      "POST",
      "/graph/datasources/list",
      { ...options, body }
    );
  }

  /** Returns the behavior graphs the account administers. */
  listGraphs(
    body: PaginationRequest = {},
    options?: RequestOptions
  ): Promise<ListGraphsResponse> {
    return this.request<ListGraphsResponse>("ListGraphs", "POST", "/graphs/list", {
      ...options,
      body,
    });
  }

  /** Retrieves open and accepted behavior graph invitations. */
  listInvitations(
    body: PaginationRequest = {},
    options?: RequestOptions
  ): Promise<ListInvitationsResponse> {
    return this.request<ListInvitationsResponse>("ListInvitations", "POST", "/invitations/list", {
      ...options,
      body,
    });
  }

  /** Retrieves the member accounts for a behavior graph. */
  listMembers(
    body: ListMembersRequest,
    options?: RequestOptions
  ): Promise<ListMembersResponse> {
    return this.request<ListMembersResponse>("ListMembers", "POST", "/graph/members/list", {
      ...options,
      body,
    });
  }

  /** Returns the Detective administrator accounts for an organization. */
  listOrganizationAdminAccounts(
    body: PaginationRequest = {},
    options?: RequestOptions
  ): Promise<ListOrganizationAdminAccountsResponse> {
    return this.request<ListOrganizationAdminAccountsResponse>(
      "ListOrganizationAdminAccounts",
      "POST",
      "/orgs/adminAccountslist",
      { ...options, body }
    );
  }

  /** Returns the tag values assigned to a behavior graph. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      arnPath("/tags/{ResourceArn}", resourceArn),
      options
    );
  }

  /** Applies tag values to a behavior graph. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>("TagResource", "POST", arnPath("/tags/{ResourceArn}", resourceArn), {
      ...options,
      body,
    });
  }

  /** Rejects an invitation to contribute account data to a behavior graph. */
  rejectInvitation(body: GraphArnRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("RejectInvitation", "POST", "/invitation/removal", {
      ...options,
      body,
    });
  }

  /** Enables data ingest for a member account that is accepted but disabled. */
  startMonitoringMember(body: StartMonitoringMemberRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("StartMonitoringMember", "POST", "/graph/member/monitoringstate", {
      ...options,
      body,
    });
  }

  /** Removes tags from a behavior graph. */
  untagResource(resourceArn: string, tagKeys: string[], options?: RequestOptions): Promise<void> {
    const path = appendQuery(arnPath("/tags/{ResourceArn}#tagKeys", resourceArn), { tagKeys });
    return this.request<void>("UntagResource", "DELETE", path, options);
  }

  /** Starts data source packages for the behavior graph. */
  updateDatasourcePackages(
    body: UpdateDatasourcePackagesRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>("UpdateDatasourcePackages", "POST", "/graph/datasources/update", {
      ...options,
      body,
    });
  }

  /** Updates the Organizations integration configuration. */
  updateOrganizationConfiguration(
    body: UpdateOrganizationConfigurationRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "UpdateOrganizationConfiguration",
      "POST",
      "/orgs/updateOrganizationConfiguration",
      { ...options, body }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DetectiveClientConfig = {}): DetectiveClient {
  return new DetectiveClient(config);
}
