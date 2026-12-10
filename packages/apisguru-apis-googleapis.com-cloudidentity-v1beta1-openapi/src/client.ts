/**
 * Zero-dependency TypeScript SDK for the Google Cloud Identity API (v1beta1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1beta1/devices", operationId: "cloudidentity.devices.list" },
  { method: "POST", path: "/v1beta1/devices", operationId: "cloudidentity.devices.create" },
  { method: "GET", path: "/v1beta1/groups", operationId: "cloudidentity.groups.list" },
  { method: "POST", path: "/v1beta1/groups", operationId: "cloudidentity.groups.create" },
  { method: "GET", path: "/v1beta1/groups:lookup", operationId: "cloudidentity.groups.lookup" },
  { method: "GET", path: "/v1beta1/groups:search", operationId: "cloudidentity.groups.search" },
  { method: "GET", path: "/v1beta1/inboundSamlSsoProfiles", operationId: "cloudidentity.inboundSamlSsoProfiles.list" },
  { method: "POST", path: "/v1beta1/inboundSamlSsoProfiles", operationId: "cloudidentity.inboundSamlSsoProfiles.create" },
  { method: "GET", path: "/v1beta1/inboundSsoAssignments", operationId: "cloudidentity.inboundSsoAssignments.list" },
  { method: "POST", path: "/v1beta1/inboundSsoAssignments", operationId: "cloudidentity.inboundSsoAssignments.create" },
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "cloudidentity.inboundSsoAssignments.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "cloudidentity.inboundSsoAssignments.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "cloudidentity.inboundSsoAssignments.patch" },
  { method: "POST", path: "/v1beta1/{name}:approve", operationId: "cloudidentity.devices.deviceUsers.approve" },
  { method: "POST", path: "/v1beta1/{name}:block", operationId: "cloudidentity.devices.deviceUsers.block" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "cloudidentity.customers.userinvitations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:cancelWipe", operationId: "cloudidentity.devices.deviceUsers.cancelWipe" },
  { method: "GET", path: "/v1beta1/{name}:isInvitableUser", operationId: "cloudidentity.customers.userinvitations.isInvitableUser" },
  { method: "POST", path: "/v1beta1/{name}:modifyMembershipRoles", operationId: "cloudidentity.groups.memberships.modifyMembershipRoles" },
  { method: "POST", path: "/v1beta1/{name}:move", operationId: "cloudidentity.orgUnits.memberships.move" },
  { method: "POST", path: "/v1beta1/{name}:send", operationId: "cloudidentity.customers.userinvitations.send" },
  { method: "POST", path: "/v1beta1/{name}:wipe", operationId: "cloudidentity.devices.deviceUsers.wipe" },
  { method: "GET", path: "/v1beta1/{parent}/deviceUsers", operationId: "cloudidentity.devices.deviceUsers.list" },
  { method: "GET", path: "/v1beta1/{parent}/idpCredentials", operationId: "cloudidentity.inboundSamlSsoProfiles.idpCredentials.list" },
  { method: "POST", path: "/v1beta1/{parent}/idpCredentials:add", operationId: "cloudidentity.inboundSamlSsoProfiles.idpCredentials.add" },
  { method: "GET", path: "/v1beta1/{parent}/memberships", operationId: "cloudidentity.orgUnits.memberships.list" },
  { method: "POST", path: "/v1beta1/{parent}/memberships", operationId: "cloudidentity.groups.memberships.create" },
  { method: "GET", path: "/v1beta1/{parent}/memberships:checkTransitiveMembership", operationId: "cloudidentity.groups.memberships.checkTransitiveMembership" },
  { method: "GET", path: "/v1beta1/{parent}/memberships:getMembershipGraph", operationId: "cloudidentity.groups.memberships.getMembershipGraph" },
  { method: "GET", path: "/v1beta1/{parent}/memberships:lookup", operationId: "cloudidentity.groups.memberships.lookup" },
  { method: "GET", path: "/v1beta1/{parent}/memberships:searchDirectGroups", operationId: "cloudidentity.groups.memberships.searchDirectGroups" },
  { method: "GET", path: "/v1beta1/{parent}/memberships:searchTransitiveGroups", operationId: "cloudidentity.groups.memberships.searchTransitiveGroups" },
  { method: "GET", path: "/v1beta1/{parent}/memberships:searchTransitiveMemberships", operationId: "cloudidentity.groups.memberships.searchTransitiveMemberships" },
  { method: "GET", path: "/v1beta1/{parent}/userinvitations", operationId: "cloudidentity.customers.userinvitations.list" },
  { method: "GET", path: "/v1beta1/{parent}:lookup", operationId: "cloudidentity.devices.deviceUsers.lookup" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON object used for unmodelled payload fragments. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link CloudIdentityClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** OAuth access token supplier, invoked before every attempt. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
}

/** Per-call options. */
export interface CallOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** The `Status` error model returned inside a failed `Operation`. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly JsonObject[];
}

/** A long-running operation. */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: Status;
}

/** A device known to Cloud Identity. */
export interface Device {
  name?: string;
  deviceId?: string;
  assetTag?: string;
  hostname?: string;
  serialNumber?: string;
  deviceType?: string;
  ownerType?: string;
  managementState?: string;
  compromisedState?: string;
  encryptionState?: string;
  model?: string;
  manufacturer?: string;
  brand?: string;
  osVersion?: string;
  releaseVersion?: string;
  buildNumber?: string;
  basebandVersion?: string;
  bootloaderVersion?: string;
  kernelVersion?: string;
  imei?: string;
  meid?: string;
  networkOperator?: string;
  createTime?: string;
  lastSyncTime?: string;
  securityPatchTime?: string;
  enabledDeveloperOptions?: boolean;
  enabledUsbDebugging?: boolean;
  clientTypes?: readonly string[];
  otherAccounts?: readonly string[];
  wifiMacAddresses?: readonly string[];
}

/** A user's use of a device. */
export interface DeviceUser {
  name?: string;
  userEmail?: string;
  managementState?: string;
  compromisedState?: string;
  passwordState?: string;
  createTime?: string;
  firstSyncTime?: string;
  lastSyncTime?: string;
  languageCode?: string;
  userAgent?: string;
}

/** A group resource. */
export interface Group {
  name?: string;
  parent?: string;
  displayName?: string;
  description?: string;
  labels?: Record<string, string>;
  groupKey?: EntityKey;
  additionalGroupKeys?: readonly EntityKey[];
  createTime?: string;
  updateTime?: string;
}

/** A unique identifier for an entity. */
export interface EntityKey {
  id?: string;
  namespace?: string;
}

/** A membership of an entity in a group. */
export interface Membership {
  name?: string;
  preferredMemberKey?: EntityKey;
  memberKey?: EntityKey;
  roles?: readonly MembershipRole[];
  type?: string;
  deliverySetting?: string;
  createTime?: string;
  updateTime?: string;
}

/** A role granted to a membership. */
export interface MembershipRole {
  name?: string;
  expiryDetail?: { expireTime?: string };
  restrictionEvaluations?: JsonObject;
}

/** SAML SSO profile for inbound federation. */
export interface InboundSamlSsoProfile {
  name?: string;
  customer?: string;
  displayName?: string;
  idpConfig?: JsonObject;
  spConfig?: JsonObject;
}

/** Inbound SSO assignment target. */
export interface InboundSsoAssignment {
  name?: string;
  customer?: string;
  ssoMode?: string;
  rank?: number;
  targetGroup?: string;
  targetOrgUnit?: string;
  samlSsoInfo?: JsonObject;
  signInBehavior?: JsonObject;
}

/** An identity-provider credential. */
export interface IdpCredential {
  name?: string;
  updateTime?: string;
  dsaKeyInfo?: JsonObject;
  rsaKeyInfo?: JsonObject;
}

/** A pending user invitation. */
export interface UserInvitation {
  name?: string;
  state?: string;
  mailsSentCount?: string;
  updateTime?: string;
}

/** A membership in an org unit. */
export interface OrgMembership {
  name?: string;
  member?: string;
  memberUri?: string;
  type?: string;
}

/** Paged list of devices. */
export interface ListDevicesResponse {
  devices?: readonly Device[];
  nextPageToken?: string;
}

/** Paged list of device users. */
export interface ListDeviceUsersResponse {
  deviceUsers?: readonly DeviceUser[];
  nextPageToken?: string;
}

/** Paged list of groups. */
export interface ListGroupsResponse {
  groups?: readonly Group[];
  nextPageToken?: string;
}

/** Search result for groups. */
export interface SearchGroupsResponse {
  groups?: readonly Group[];
  nextPageToken?: string;
}

/** Group lookup result. */
export interface LookupGroupNameResponse {
  name?: string;
}

/** Paged list of inbound SAML SSO profiles. */
export interface ListInboundSamlSsoProfilesResponse {
  inboundSamlSsoProfiles?: readonly InboundSamlSsoProfile[];
  nextPageToken?: string;
}

/** Paged list of inbound SSO assignments. */
export interface ListInboundSsoAssignmentsResponse {
  inboundSsoAssignments?: readonly InboundSsoAssignment[];
  nextPageToken?: string;
}

/** Paged list of identity-provider credentials. */
export interface ListIdpCredentialsResponse {
  idpCredentials?: readonly IdpCredential[];
  nextPageToken?: string;
}

/** Paged list of memberships. */
export interface ListMembershipsResponse {
  memberships?: readonly Membership[];
  nextPageToken?: string;
}

/** Paged list of org memberships. */
export interface ListOrgMembershipsResponse {
  orgMemberships?: readonly OrgMembership[];
  nextPageToken?: string;
}

/** Paged list of user invitations. */
export interface ListUserInvitationsResponse {
  userInvitations?: readonly UserInvitation[];
  nextPageToken?: string;
}

/** Transitive membership check result. */
export interface CheckTransitiveMembershipResponse {
  hasMembership?: boolean;
}

/** Membership lookup result. */
export interface LookupMembershipNameResponse {
  name?: string;
}

/** Invitability check result. */
export interface IsInvitableUserResponse {
  isInvitableUser?: boolean;
}

/** Membership graph result. */
export interface GetMembershipGraphResponse {
  adjacencyList?: readonly JsonObject[];
  groups?: readonly Group[];
}

/** Direct-group search result. */
export interface SearchDirectGroupsResponse {
  memberships?: readonly JsonObject[];
  nextPageToken?: string;
}

/** Transitive-group search result. */
export interface SearchTransitiveGroupsResponse {
  memberships?: readonly JsonObject[];
  nextPageToken?: string;
}

/** Transitive-membership search result. */
export interface SearchTransitiveMembershipsResponse {
  memberships?: readonly JsonObject[];
  nextPageToken?: string;
}

/** Role modification result. */
export interface ModifyMembershipRolesResponse {
  membership?: Membership;
}

/** Self device user lookup result. */
export interface LookupSelfDeviceUsersResponse {
  customer?: string;
  names?: readonly string[];
  nextPageToken?: string;
}

/** Common Google API query parameters accepted by every endpoint. */
export interface GoogleApiQuery {
  "access_token"?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
  "$.xgafv"?: "1" | "2";
}

const DEFAULT_BASE_URL = "https://cloudidentity.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || /[\r\n]/.test(raw) || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Google Cloud Identity API.
 *
 * @example
 * const client = new CloudIdentityClient({ getAccessToken: () => token });
 * const groups = await client.groupsList({ parent: "customers/C046psxkn" });
 */
export class CloudIdentityClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly getAccessToken?: () => Promise<string | undefined> | string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.getAccessToken = options.getAccessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query?: Record<string, QueryValue> | object
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1beta1/devices` — lists or searches devices. */
  async devicesList(
    params: GoogleApiQuery & {
      customer?: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
      view?: "VIEW_UNSPECIFIED" | "COMPANY_INVENTORY" | "USER_ASSIGNED_DEVICES";
    } = {},
    options: CallOptions = {}
  ): Promise<ListDevicesResponse> {
    return this.request<ListDevicesResponse>("GET", "/v1beta1/devices", {}, params, undefined, options);
  }

  /** `POST /v1beta1/devices` — creates a company-owned device. */
  async devicesCreate(
    body: JsonObject,
    params: GoogleApiQuery = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/devices", {}, params, body, options);
  }

  /** `GET /v1beta1/groups` — lists group resources under a parent. */
  async groupsList(
    params: GoogleApiQuery & {
      pageSize?: number;
      pageToken?: string;
      parent?: string;
      view?: "VIEW_UNSPECIFIED" | "BASIC" | "FULL";
    } = {},
    options: CallOptions = {}
  ): Promise<ListGroupsResponse> {
    return this.request<ListGroupsResponse>("GET", "/v1beta1/groups", {}, params, undefined, options);
  }

  /** `POST /v1beta1/groups` — creates a group. */
  async groupsCreate(
    body: JsonObject,
    params: GoogleApiQuery & {
      initialGroupConfig?: "INITIAL_GROUP_CONFIG_UNSPECIFIED" | "WITH_INITIAL_OWNER" | "EMPTY";
    } = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/groups", {}, params, body, options);
  }

  /** `GET /v1beta1/groups:lookup` — looks up a group resource name by entity key. */
  async groupsLookup(
    params: GoogleApiQuery & { "groupKey.id"?: string; "groupKey.namespace"?: string } = {},
    options: CallOptions = {}
  ): Promise<LookupGroupNameResponse> {
    return this.request<LookupGroupNameResponse>("GET", "/v1beta1/groups:lookup", {}, params, undefined, options);
  }

  /** `GET /v1beta1/groups:search` — searches groups matching a query. */
  async groupsSearch(
    params: GoogleApiQuery & {
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
      query?: string;
      view?: "BASIC" | "FULL";
    } = {},
    options: CallOptions = {}
  ): Promise<SearchGroupsResponse> {
    return this.request<SearchGroupsResponse>("GET", "/v1beta1/groups:search", {}, params, undefined, options);
  }

  /** `GET /v1beta1/inboundSamlSsoProfiles` — lists inbound SAML SSO profiles. */
  async inboundSamlSsoProfilesList(
    params: GoogleApiQuery & { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: CallOptions = {}
  ): Promise<ListInboundSamlSsoProfilesResponse> {
    return this.request<ListInboundSamlSsoProfilesResponse>(
      "GET",
      "/v1beta1/inboundSamlSsoProfiles",
      {},
      params,
      undefined,
      options
    );
  }

  /** `POST /v1beta1/inboundSamlSsoProfiles` — creates an inbound SAML SSO profile. */
  async inboundSamlSsoProfilesCreate(
    body: JsonObject,
    params: GoogleApiQuery = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/inboundSamlSsoProfiles", {}, params, body, options);
  }

  /** `GET /v1beta1/inboundSsoAssignments` — lists inbound SSO assignments. */
  async inboundSsoAssignmentsList(
    params: GoogleApiQuery & { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: CallOptions = {}
  ): Promise<ListInboundSsoAssignmentsResponse> {
    return this.request<ListInboundSsoAssignmentsResponse>(
      "GET",
      "/v1beta1/inboundSsoAssignments",
      {},
      params,
      undefined,
      options
    );
  }

  /** `POST /v1beta1/inboundSsoAssignments` — creates an inbound SSO assignment. */
  async inboundSsoAssignmentsCreate(
    body: JsonObject,
    params: GoogleApiQuery = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/inboundSsoAssignments", {}, params, body, options);
  }

  /** `DELETE /v1beta1/{name}` — deletes an inbound SSO assignment. */
  async inboundSsoAssignmentsDelete(
    params: GoogleApiQuery & { name: string; customer?: string },
    options: CallOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("DELETE", "/v1beta1/{name}", { name }, query, undefined, options);
  }

  /** `GET /v1beta1/{name}` — gets an inbound SSO assignment. */
  async inboundSsoAssignmentsGet(
    params: GoogleApiQuery & { name: string; readMask?: string },
    options: CallOptions = {}
  ): Promise<InboundSsoAssignment> {
    const { name, ...query } = params;
    return this.request<InboundSsoAssignment>("GET", "/v1beta1/{name}", { name }, query, undefined, options);
  }

  /** `PATCH /v1beta1/{name}` — updates an inbound SSO assignment. */
  async inboundSsoAssignmentsPatch(
    params: GoogleApiQuery & { name: string; updateMask?: string },
    body: JsonObject,
    options: CallOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("PATCH", "/v1beta1/{name}", { name }, query, body, options);
  }

  /** `POST /v1beta1/{name}:approve` — approves a device user. */
  async deviceUsersApprove(
    params: GoogleApiQuery & { name: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("POST", "/v1beta1/{name}:approve", { name }, query, body, options);
  }

  /** `POST /v1beta1/{name}:block` — blocks a device user. */
  async deviceUsersBlock(
    params: GoogleApiQuery & { name: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("POST", "/v1beta1/{name}:block", { name }, query, body, options);
  }

  /** `POST /v1beta1/{name}:cancel` — cancels a sent user invitation. */
  async userInvitationsCancel(
    params: GoogleApiQuery & { name: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("POST", "/v1beta1/{name}:cancel", { name }, query, body, options);
  }

  /** `POST /v1beta1/{name}:cancelWipe` — cancels an unfinished user account wipe. */
  async deviceUsersCancelWipe(
    params: GoogleApiQuery & { name: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("POST", "/v1beta1/{name}:cancelWipe", { name }, query, body, options);
  }

  /** `GET /v1beta1/{name}:isInvitableUser` — checks whether a user is invitable. */
  async userInvitationsIsInvitableUser(
    params: GoogleApiQuery & { name: string },
    options: CallOptions = {}
  ): Promise<IsInvitableUserResponse> {
    const { name, ...query } = params;
    return this.request<IsInvitableUserResponse>(
      "GET",
      "/v1beta1/{name}:isInvitableUser",
      { name },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{name}:modifyMembershipRoles` — modifies membership roles. */
  async membershipsModifyMembershipRoles(
    params: GoogleApiQuery & { name: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<ModifyMembershipRolesResponse> {
    const { name, ...query } = params;
    return this.request<ModifyMembershipRolesResponse>(
      "POST",
      "/v1beta1/{name}:modifyMembershipRoles",
      { name },
      query,
      body,
      options
    );
  }

  /** `POST /v1beta1/{name}:move` — moves an org membership to a new org unit. */
  async orgMembershipsMove(
    params: GoogleApiQuery & { name: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("POST", "/v1beta1/{name}:move", { name }, query, body, options);
  }

  /** `POST /v1beta1/{name}:send` — sends a user invitation email. */
  async userInvitationsSend(
    params: GoogleApiQuery & { name: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("POST", "/v1beta1/{name}:send", { name }, query, body, options);
  }

  /** `POST /v1beta1/{name}:wipe` — wipes the user's account on a device. */
  async deviceUsersWipe(
    params: GoogleApiQuery & { name: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("POST", "/v1beta1/{name}:wipe", { name }, query, body, options);
  }

  /** `GET /v1beta1/{parent}/deviceUsers` — lists or searches device users. */
  async deviceUsersList(
    params: GoogleApiQuery & {
      parent: string;
      customer?: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options: CallOptions = {}
  ): Promise<ListDeviceUsersResponse> {
    const { parent, ...query } = params;
    return this.request<ListDeviceUsersResponse>(
      "GET",
      "/v1beta1/{parent}/deviceUsers",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/idpCredentials` — lists IdP credentials of a SAML profile. */
  async idpCredentialsList(
    params: GoogleApiQuery & { parent: string; pageSize?: number; pageToken?: string },
    options: CallOptions = {}
  ): Promise<ListIdpCredentialsResponse> {
    const { parent, ...query } = params;
    return this.request<ListIdpCredentialsResponse>(
      "GET",
      "/v1beta1/{parent}/idpCredentials",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/idpCredentials:add` — adds an IdP credential. */
  async idpCredentialsAdd(
    params: GoogleApiQuery & { parent: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    const { parent, ...query } = params;
    return this.request<Operation>(
      "POST",
      "/v1beta1/{parent}/idpCredentials:add",
      { parent },
      query,
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/memberships` — lists org memberships of an org unit. */
  async orgMembershipsList(
    params: GoogleApiQuery & {
      parent: string;
      customer?: string;
      filter?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options: CallOptions = {}
  ): Promise<ListOrgMembershipsResponse> {
    const { parent, ...query } = params;
    return this.request<ListOrgMembershipsResponse>(
      "GET",
      "/v1beta1/{parent}/memberships",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/memberships` — creates a membership. */
  async membershipsCreate(
    params: GoogleApiQuery & { parent: string },
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<Operation> {
    const { parent, ...query } = params;
    return this.request<Operation>("POST", "/v1beta1/{parent}/memberships", { parent }, query, body, options);
  }

  /** `GET /v1beta1/{parent}/memberships:checkTransitiveMembership` — checks transitive membership. */
  async membershipsCheckTransitiveMembership(
    params: GoogleApiQuery & { parent: string; query?: string },
    options: CallOptions = {}
  ): Promise<CheckTransitiveMembershipResponse> {
    const { parent, ...query } = params;
    return this.request<CheckTransitiveMembershipResponse>(
      "GET",
      "/v1beta1/{parent}/memberships:checkTransitiveMembership",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/memberships:getMembershipGraph` — returns a membership graph. */
  async membershipsGetMembershipGraph(
    params: GoogleApiQuery & { parent: string; query?: string },
    options: CallOptions = {}
  ): Promise<Operation> {
    const { parent, ...query } = params;
    return this.request<Operation>(
      "GET",
      "/v1beta1/{parent}/memberships:getMembershipGraph",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/memberships:lookup` — looks up a membership resource name. */
  async membershipsLookup(
    params: GoogleApiQuery & { parent: string; "memberKey.id"?: string; "memberKey.namespace"?: string },
    options: CallOptions = {}
  ): Promise<LookupMembershipNameResponse> {
    const { parent, ...query } = params;
    return this.request<LookupMembershipNameResponse>(
      "GET",
      "/v1beta1/{parent}/memberships:lookup",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/memberships:searchDirectGroups` — searches direct groups of a member. */
  async membershipsSearchDirectGroups(
    params: GoogleApiQuery & {
      parent: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
      query?: string;
    },
    options: CallOptions = {}
  ): Promise<SearchDirectGroupsResponse> {
    const { parent, ...query } = params;
    return this.request<SearchDirectGroupsResponse>(
      "GET",
      "/v1beta1/{parent}/memberships:searchDirectGroups",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/memberships:searchTransitiveGroups` — searches transitive groups. */
  async membershipsSearchTransitiveGroups(
    params: GoogleApiQuery & { parent: string; pageSize?: number; pageToken?: string; query?: string },
    options: CallOptions = {}
  ): Promise<SearchTransitiveGroupsResponse> {
    const { parent, ...query } = params;
    return this.request<SearchTransitiveGroupsResponse>(
      "GET",
      "/v1beta1/{parent}/memberships:searchTransitiveGroups",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/memberships:searchTransitiveMemberships` — searches transitive memberships. */
  async membershipsSearchTransitiveMemberships(
    params: GoogleApiQuery & { parent: string; pageSize?: number; pageToken?: string },
    options: CallOptions = {}
  ): Promise<SearchTransitiveMembershipsResponse> {
    const { parent, ...query } = params;
    return this.request<SearchTransitiveMembershipsResponse>(
      "GET",
      "/v1beta1/{parent}/memberships:searchTransitiveMemberships",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/userinvitations` — lists user invitations. */
  async userInvitationsList(
    params: GoogleApiQuery & {
      parent: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options: CallOptions = {}
  ): Promise<ListUserInvitationsResponse> {
    const { parent, ...query } = params;
    return this.request<ListUserInvitationsResponse>(
      "GET",
      "/v1beta1/{parent}/userinvitations",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}:lookup` — looks up the caller's device user resource names. */
  async deviceUsersLookupSelf(
    params: GoogleApiQuery & {
      parent: string;
      androidId?: string;
      pageSize?: number;
      pageToken?: string;
      rawResourceId?: string;
      userId?: string;
    },
    options: CallOptions = {}
  ): Promise<LookupSelfDeviceUsersResponse> {
    const { parent, ...query } = params;
    return this.request<LookupSelfDeviceUsersResponse>(
      "GET",
      "/v1beta1/{parent}:lookup",
      { parent },
      query,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string | number>,
    query: object | undefined,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.getAccessToken) {
          const token = await this.getAccessToken();
          if (token) {
            headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
          }
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CloudIdentityClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudIdentityClient {
  return new CloudIdentityClient(options);
}
