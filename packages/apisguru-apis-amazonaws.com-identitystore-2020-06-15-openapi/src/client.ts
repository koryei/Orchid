/**
 * Zero-dependency TypeScript SDK for the AWS SSO Identity Store API
 * (2020-06-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST to the service root whose
 * `X-Amz-Target` header selects the operation, exactly as described by
 * `specs/valid/apisguru-apis-amazonaws.com-identitystore-2020-06-15-openapi.json`.
 */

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link IdentityStoreClient}. */
export interface IdentityStoreClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Body returned by every documented error response. */
export interface IdentityStoreErrorBody {
  __type?: string;
  message?: string;
}

/** Error thrown for every non-2xx response. */
export class IdentityStoreApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IdentityStoreApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://identitystore.${DEFAULT_REGION}.amazonaws.com`;

const TARGET_PREFIX = "/#X-Amz-Target=AWSIdentityStore.";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation id defined by the Identity Store API. */
export const OPERATION_IDS = [
  "CreateGroup",
  "CreateGroupMembership",
  "CreateUser",
  "DeleteGroup",
  "DeleteGroupMembership",
  "DeleteUser",
  "DescribeGroup",
  "DescribeGroupMembership",
  "DescribeUser",
  "GetGroupId",
  "GetGroupMembershipId",
  "GetUserId",
  "IsMemberInGroups",
  "ListGroupMemberships",
  "ListGroupMembershipsForMember",
  "ListGroups",
  "ListUsers",
  "UpdateGroup",
  "UpdateUser",
] as const;

/** Union of the operation ids exposed by this SDK. */
export type OperationId = (typeof OPERATION_IDS)[number];

/**
 * Returns the OpenAPI path of an operation.
 *
 * The Identity Store API multiplexes every operation onto the service root
 * and selects it with the `X-Amz-Target` header, so the documented path is the
 * root path followed by a `X-Amz-Target=<operation>` fragment.
 */
export function endpointPath(operationId: OperationId): string {
  return `${TARGET_PREFIX}${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: endpointPath(operationId),
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Scalar query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined | null | ReadonlyArray<string | number>;

/** Query parameter bag. */
export type QueryParams = Record<string, QueryValue>;

/** Result of splitting an OpenAPI path template on its `#` fragment marker. */
export interface TemplateParts {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Query parameter names encoded in the fragment (`#a&b`). */
  readonly queryKeys: string[];
  /** Header name/value pairs encoded in the fragment (`#Header=value`). */
  readonly headers: Record<string, string>;
}

/**
 * Splits a path template such as `/#X-Amz-Target=AWSIdentityStore.ListUsers`
 * or `/finding/{id}#analyzerArn` into its HTTP path, header pairs and query
 * keys. Fragments are documentation in the OpenAPI document; on the wire they
 * travel either as headers (`key=value`) or query parameters (bare `key`).
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, queryKeys: [], headers: {} };
  }
  const headers: Record<string, string> = {};
  const queryKeys: string[] = [];
  for (const part of template.slice(hashAt + 1).split("&")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      headers[part.slice(0, eq)] = part.slice(eq + 1);
    } else if (part.length > 0) {
      queryKeys.push(part);
    }
  }
  return { path: template.slice(0, hashAt), queryKeys, headers };
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads. Slashes are encoded rather than rejected so
 * ARNs stay usable.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\t\\]/.test(raw) || /(^|[/\\])\.\.?([/\\]|$)/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/** Identifier of an identity store, e.g. `d-1234567890`. */
export type IdentityStoreId = string;
/** Identifier of a user, group or membership. */
export type ResourceId = string;
/** Unique user name inside an identity store. */
export type UserName = string;
/** Display name of a group. */
export type GroupDisplayName = string;
/** Free-form sensitive string attribute. */
export type SensitiveStringType = string;
/** Boolean attribute. */
export type SensitiveBooleanType = boolean;
/** Opaque pagination token. */
export type NextToken = string;
/** Page size for List operations. */
export type MaxResults = number;
/** JMESPath-like attribute path. */
export type AttributePath = string;
/** Document-typed attribute value. */
export type AttributeValue = JsonObject;
/** Issuer of an external identifier. */
export type ExternalIdIssuer = string;
/** Identifier issued by an external identity provider. */
export type ExternalIdIdentifier = string;

/** Identifier issued to a resource by an external identity provider. */
export interface ExternalId {
  Issuer: ExternalIdIssuer;
  Id: ExternalIdIdentifier;
}

/** An entity attribute that is unique to a specific entity. */
export interface UniqueAttribute {
  AttributePath: AttributePath;
  AttributeValue: AttributeValue;
}

/** Unique identifier for a user or group that is not the primary identifier. */
export interface AlternateIdentifier {
  ExternalId?: ExternalId;
  UniqueAttribute?: UniqueAttribute;
}

/** Identifier of a group member. */
export interface MemberId {
  UserId?: ResourceId;
}

/** Query filter used by ListUsers and ListGroups. */
export interface Filter {
  AttributePath: AttributePath;
  AttributeValue: SensitiveStringType;
}

export type Filters = Filter[];

/** One attribute operation applied by UpdateGroup and UpdateUser. */
export interface AttributeOperation {
  AttributePath: AttributePath;
  AttributeValue?: AttributeValue;
}

export type AttributeOperations = AttributeOperation[];

/** The full name of a user. */
export interface Name {
  Formatted?: SensitiveStringType;
  FamilyName?: SensitiveStringType;
  GivenName?: SensitiveStringType;
  MiddleName?: SensitiveStringType;
  HonorificPrefix?: SensitiveStringType;
  HonorificSuffix?: SensitiveStringType;
}

/** Email address associated with a user. */
export interface Email {
  Value?: SensitiveStringType;
  Type?: SensitiveStringType;
  Primary?: SensitiveBooleanType;
}

/** Address associated with a user. */
export interface Address {
  StreetAddress?: SensitiveStringType;
  Locality?: SensitiveStringType;
  Region?: SensitiveStringType;
  PostalCode?: SensitiveStringType;
  Country?: SensitiveStringType;
  Formatted?: SensitiveStringType;
  Type?: SensitiveStringType;
  Primary?: SensitiveBooleanType;
}

/** Phone number associated with a user. */
export interface PhoneNumber {
  Value?: SensitiveStringType;
  Type?: SensitiveStringType;
  Primary?: SensitiveBooleanType;
}

export type Emails = Email[];
export type Addresses = Address[];
export type PhoneNumbers = PhoneNumber[];
export type ExternalIds = ExternalId[];
export type GroupIds = ResourceId[];

/** A user object with metadata and attributes. */
export interface User {
  UserName?: UserName;
  UserId: ResourceId;
  ExternalIds?: ExternalIds;
  Name?: Name;
  DisplayName?: SensitiveStringType;
  NickName?: SensitiveStringType;
  ProfileUrl?: SensitiveStringType;
  Emails?: Emails;
  Addresses?: Addresses;
  PhoneNumbers?: PhoneNumbers;
  UserType?: SensitiveStringType;
  Title?: SensitiveStringType;
  PreferredLanguage?: SensitiveStringType;
  Locale?: SensitiveStringType;
  Timezone?: SensitiveStringType;
  IdentityStoreId: IdentityStoreId;
}

/** A group object with metadata and attributes. */
export interface Group {
  GroupId: ResourceId;
  DisplayName?: GroupDisplayName;
  ExternalIds?: ExternalIds;
  Description?: SensitiveStringType;
  IdentityStoreId: IdentityStoreId;
}

/** A membership between a group and a member. */
export interface GroupMembership {
  IdentityStoreId: IdentityStoreId;
  MembershipId?: ResourceId;
  GroupId?: ResourceId;
  MemberId?: MemberId;
}

/** Result of one membership existence check. */
export interface GroupMembershipExistenceResult {
  GroupId?: ResourceId;
  MemberId?: MemberId;
  MembershipExists?: SensitiveBooleanType;
}

export type GroupMembershipExistenceResults = GroupMembershipExistenceResult[];
export type GroupMemberships = GroupMembership[];
export type Groups = Group[];
export type Users = User[];

/** Empty JSON object returned by delete and update operations. */
export type EmptyResponse = Record<string, never>;

export interface CreateGroupRequest {
  IdentityStoreId: IdentityStoreId;
  DisplayName?: GroupDisplayName;
  Description?: SensitiveStringType;
}

export interface CreateGroupResponse {
  GroupId: ResourceId;
  IdentityStoreId: IdentityStoreId;
}

export interface CreateGroupMembershipRequest {
  IdentityStoreId: IdentityStoreId;
  GroupId: ResourceId;
  MemberId: MemberId;
}

export interface CreateGroupMembershipResponse {
  MembershipId: ResourceId;
  IdentityStoreId: IdentityStoreId;
}

export interface CreateUserRequest {
  IdentityStoreId: IdentityStoreId;
  UserName?: UserName;
  Name?: Name;
  DisplayName?: SensitiveStringType;
  NickName?: SensitiveStringType;
  ProfileUrl?: SensitiveStringType;
  Emails?: Emails;
  Addresses?: Addresses;
  PhoneNumbers?: PhoneNumbers;
  UserType?: SensitiveStringType;
  Title?: SensitiveStringType;
  PreferredLanguage?: SensitiveStringType;
  Locale?: SensitiveStringType;
  Timezone?: SensitiveStringType;
}

export interface CreateUserResponse {
  UserId: ResourceId;
  IdentityStoreId: IdentityStoreId;
}

export interface DeleteGroupRequest {
  IdentityStoreId: IdentityStoreId;
  GroupId: ResourceId;
}

export type DeleteGroupResponse = EmptyResponse;

export interface DeleteGroupMembershipRequest {
  IdentityStoreId: IdentityStoreId;
  MembershipId: ResourceId;
}

export type DeleteGroupMembershipResponse = EmptyResponse;

export interface DeleteUserRequest {
  IdentityStoreId: IdentityStoreId;
  UserId: ResourceId;
}

export type DeleteUserResponse = EmptyResponse;

export interface DescribeGroupRequest {
  IdentityStoreId: IdentityStoreId;
  GroupId: ResourceId;
}

export interface DescribeGroupResponse {
  GroupId: ResourceId;
  DisplayName?: GroupDisplayName;
  ExternalIds?: ExternalIds;
  Description?: SensitiveStringType;
  IdentityStoreId: IdentityStoreId;
}

export interface DescribeGroupMembershipRequest {
  IdentityStoreId: IdentityStoreId;
  MembershipId: ResourceId;
}

export interface DescribeGroupMembershipResponse {
  IdentityStoreId: IdentityStoreId;
  MembershipId: ResourceId;
  GroupId: ResourceId;
  MemberId: MemberId;
}

export interface DescribeUserRequest {
  IdentityStoreId: IdentityStoreId;
  UserId: ResourceId;
}

export type DescribeUserResponse = User;

export interface GetGroupIdRequest {
  IdentityStoreId: IdentityStoreId;
  AlternateIdentifier: AlternateIdentifier;
}

export interface GetGroupIdResponse {
  GroupId: ResourceId;
  IdentityStoreId: IdentityStoreId;
}

export interface GetGroupMembershipIdRequest {
  IdentityStoreId: IdentityStoreId;
  GroupId: ResourceId;
  MemberId: MemberId;
}

export interface GetGroupMembershipIdResponse {
  MembershipId: ResourceId;
  IdentityStoreId: IdentityStoreId;
}

export interface GetUserIdRequest {
  IdentityStoreId: IdentityStoreId;
  AlternateIdentifier: AlternateIdentifier;
}

export interface GetUserIdResponse {
  UserId: ResourceId;
  IdentityStoreId: IdentityStoreId;
}

export interface IsMemberInGroupsRequest {
  IdentityStoreId: IdentityStoreId;
  MemberId: MemberId;
  GroupIds: GroupIds;
}

export interface IsMemberInGroupsResponse {
  Results: GroupMembershipExistenceResults;
}

export interface ListGroupMembershipsRequest {
  IdentityStoreId: IdentityStoreId;
  GroupId: ResourceId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListGroupMembershipsResponse {
  GroupMemberships: GroupMemberships;
  NextToken?: NextToken;
}

export interface ListGroupMembershipsForMemberRequest {
  IdentityStoreId: IdentityStoreId;
  MemberId: MemberId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListGroupMembershipsForMemberResponse {
  GroupMemberships: GroupMemberships;
  NextToken?: NextToken;
}

export interface ListGroupsRequest {
  IdentityStoreId: IdentityStoreId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  Filters?: Filters;
}

export interface ListGroupsResponse {
  Groups: Groups;
  NextToken?: NextToken;
}

export interface ListUsersRequest {
  IdentityStoreId: IdentityStoreId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  Filters?: Filters;
}

export interface ListUsersResponse {
  Users: Users;
  NextToken?: NextToken;
}

export interface UpdateGroupRequest {
  IdentityStoreId: IdentityStoreId;
  GroupId: ResourceId;
  Operations: AttributeOperations;
}

export type UpdateGroupResponse = EmptyResponse;

export interface UpdateUserRequest {
  IdentityStoreId: IdentityStoreId;
  UserId: ResourceId;
  Operations: AttributeOperations;
}

export type UpdateUserResponse = EmptyResponse;

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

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
 * Client for the AWS SSO Identity Store API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class IdentityStoreClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IdentityStoreClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://identitystore.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: OperationId,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.queryKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(parts.headers)) {
          headers.set(key, value);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new IdentityStoreApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof IdentityStoreApiError) {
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

  /** Creates a group within the specified identity store. */
  createGroup(input: CreateGroupRequest, options?: RequestOptions): Promise<CreateGroupResponse> {
    return this.request("POST", "CreateGroup", endpointPath("CreateGroup"), {
      body: input,
      ...options,
    });
  }

  /** Creates a relationship between a member and a group. */
  createGroupMembership(
    input: CreateGroupMembershipRequest,
    options?: RequestOptions
  ): Promise<CreateGroupMembershipResponse> {
    return this.request("POST", "CreateGroupMembership", endpointPath("CreateGroupMembership"), {
      body: input,
      ...options,
    });
  }

  /** Creates a user within the specified identity store. */
  createUser(input: CreateUserRequest, options?: RequestOptions): Promise<CreateUserResponse> {
    return this.request("POST", "CreateUser", endpointPath("CreateUser"), {
      body: input,
      ...options,
    });
  }

  /** Deletes a group within an identity store given GroupId. */
  deleteGroup(
    input: DeleteGroupRequest,
    options?: RequestOptions
  ): Promise<DeleteGroupResponse> {
    return this.request("POST", "DeleteGroup", endpointPath("DeleteGroup"), {
      body: input,
      ...options,
    });
  }

  /** Deletes a membership within a group given MembershipId. */
  deleteGroupMembership(
    input: DeleteGroupMembershipRequest,
    options?: RequestOptions
  ): Promise<DeleteGroupMembershipResponse> {
    return this.request("POST", "DeleteGroupMembership", endpointPath("DeleteGroupMembership"), {
      body: input,
      ...options,
    });
  }

  /** Deletes a user within an identity store given UserId. */
  deleteUser(input: DeleteUserRequest, options?: RequestOptions): Promise<DeleteUserResponse> {
    return this.request("POST", "DeleteUser", endpointPath("DeleteUser"), {
      body: input,
      ...options,
    });
  }

  /** Retrieves group metadata and attributes from GroupId. */
  describeGroup(
    input: DescribeGroupRequest,
    options?: RequestOptions
  ): Promise<DescribeGroupResponse> {
    return this.request("POST", "DescribeGroup", endpointPath("DescribeGroup"), {
      body: input,
      ...options,
    });
  }

  /** Retrieves membership metadata and attributes from MembershipId. */
  describeGroupMembership(
    input: DescribeGroupMembershipRequest,
    options?: RequestOptions
  ): Promise<DescribeGroupMembershipResponse> {
    return this.request(
      "POST",
      "DescribeGroupMembership",
      endpointPath("DescribeGroupMembership"),
      { body: input, ...options }
    );
  }

  /** Retrieves user metadata and attributes from UserId. */
  describeUser(input: DescribeUserRequest, options?: RequestOptions): Promise<DescribeUserResponse> {
    return this.request("POST", "DescribeUser", endpointPath("DescribeUser"), {
      body: input,
      ...options,
    });
  }

  /** Retrieves GroupId in an identity store. */
  getGroupId(input: GetGroupIdRequest, options?: RequestOptions): Promise<GetGroupIdResponse> {
    return this.request("POST", "GetGroupId", endpointPath("GetGroupId"), {
      body: input,
      ...options,
    });
  }

  /** Retrieves the MembershipId in an identity store. */
  getGroupMembershipId(
    input: GetGroupMembershipIdRequest,
    options?: RequestOptions
  ): Promise<GetGroupMembershipIdResponse> {
    return this.request("POST", "GetGroupMembershipId", endpointPath("GetGroupMembershipId"), {
      body: input,
      ...options,
    });
  }

  /** Retrieves the UserId in an identity store. */
  getUserId(input: GetUserIdRequest, options?: RequestOptions): Promise<GetUserIdResponse> {
    return this.request("POST", "GetUserId", endpointPath("GetUserId"), {
      body: input,
      ...options,
    });
  }

  /** Checks the user's membership in all requested groups. */
  isMemberInGroups(
    input: IsMemberInGroupsRequest,
    options?: RequestOptions
  ): Promise<IsMemberInGroupsResponse> {
    return this.request("POST", "IsMemberInGroups", endpointPath("IsMemberInGroups"), {
      body: input,
      ...options,
    });
  }

  /** Lists all GroupMembership objects for the specified group. */
  listGroupMemberships(
    input: ListGroupMembershipsRequest,
    options?: RequestOptions
  ): Promise<ListGroupMembershipsResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.request("POST", "ListGroupMemberships", endpointPath("ListGroupMemberships"), {
      query: { MaxResults, NextToken },
      body,
      ...options,
    });
  }

  /** Lists all GroupMembership objects for the specified member. */
  listGroupMembershipsForMember(
    input: ListGroupMembershipsForMemberRequest,
    options?: RequestOptions
  ): Promise<ListGroupMembershipsForMemberResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.request(
      "POST",
      "ListGroupMembershipsForMember",
      endpointPath("ListGroupMembershipsForMember"),
      { query: { MaxResults, NextToken }, body, ...options }
    );
  }

  /** Lists all groups in the identity store. */
  listGroups(input: ListGroupsRequest, options?: RequestOptions): Promise<ListGroupsResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.request("POST", "ListGroups", endpointPath("ListGroups"), {
      query: { MaxResults, NextToken },
      body,
      ...options,
    });
  }

  /** Lists all users in the identity store. */
  listUsers(input: ListUsersRequest, options?: RequestOptions): Promise<ListUsersResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.request("POST", "ListUsers", endpointPath("ListUsers"), {
      query: { MaxResults, NextToken },
      body,
      ...options,
    });
  }

  /** Updates the group metadata and attributes. */
  updateGroup(
    input: UpdateGroupRequest,
    options?: RequestOptions
  ): Promise<UpdateGroupResponse> {
    return this.request("POST", "UpdateGroup", endpointPath("UpdateGroup"), {
      body: input,
      ...options,
    });
  }

  /** Updates the user metadata and attributes. */
  updateUser(input: UpdateUserRequest, options?: RequestOptions): Promise<UpdateUserResponse> {
    return this.request("POST", "UpdateUser", endpointPath("UpdateUser"), {
      body: input,
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: IdentityStoreClientConfig = {}): IdentityStoreClient {
  return new IdentityStoreClient(config);
}
