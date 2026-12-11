/**
 * Zero-dependency TypeScript SDK for the Google Cloud Identity API (v1beta1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is dispatched from one compact route table, so the runtime
 * footprint stays tiny while the typed surface covers the whole document.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
  /** Upper bound for a single backoff sleep in milliseconds (default 2000). */
  maxDelayMs?: number;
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

/**
 * Argument shape of one route: `0` query only, `1` body at a fixed path,
 * `2` `{name}` plus query, `3` `{name}` plus body, `4` `{parent}` plus query,
 * `5` `{parent}` plus body.
 */
type RouteMode = 0 | 1 | 2 | 3 | 4 | 5;

/** One routed operation: verb, path template, method name, operationId, mode. */
type Route = readonly [verb: string, path: string, fn: string, operationId: string, mode: RouteMode];

/** Every operation of the OpenAPI document, packed as a single table. */
const ROUTES: readonly Route[] = [
  ["GET", "/v1beta1/devices", "devicesList", "cloudidentity.devices.list", 0],
  ["POST", "/v1beta1/devices", "devicesCreate", "cloudidentity.devices.create", 1],
  ["GET", "/v1beta1/groups", "groupsList", "cloudidentity.groups.list", 0],
  ["POST", "/v1beta1/groups", "groupsCreate", "cloudidentity.groups.create", 1],
  ["GET", "/v1beta1/groups:lookup", "groupsLookup", "cloudidentity.groups.lookup", 0],
  ["GET", "/v1beta1/groups:search", "groupsSearch", "cloudidentity.groups.search", 0],
  ["GET", "/v1beta1/inboundSamlSsoProfiles", "inboundSamlSsoProfilesList", "cloudidentity.inboundSamlSsoProfiles.list", 0],
  ["POST", "/v1beta1/inboundSamlSsoProfiles", "inboundSamlSsoProfilesCreate", "cloudidentity.inboundSamlSsoProfiles.create", 1],
  ["GET", "/v1beta1/inboundSsoAssignments", "inboundSsoAssignmentsList", "cloudidentity.inboundSsoAssignments.list", 0],
  ["POST", "/v1beta1/inboundSsoAssignments", "inboundSsoAssignmentsCreate", "cloudidentity.inboundSsoAssignments.create", 1],
  ["DELETE", "/v1beta1/{name}", "inboundSsoAssignmentsDelete", "cloudidentity.inboundSsoAssignments.delete", 2],
  ["GET", "/v1beta1/{name}", "inboundSsoAssignmentsGet", "cloudidentity.inboundSsoAssignments.get", 2],
  ["PATCH", "/v1beta1/{name}", "inboundSsoAssignmentsPatch", "cloudidentity.inboundSsoAssignments.patch", 3],
  ["POST", "/v1beta1/{name}:approve", "deviceUsersApprove", "cloudidentity.devices.deviceUsers.approve", 3],
  ["POST", "/v1beta1/{name}:block", "deviceUsersBlock", "cloudidentity.devices.deviceUsers.block", 3],
  ["POST", "/v1beta1/{name}:cancel", "userInvitationsCancel", "cloudidentity.customers.userinvitations.cancel", 3],
  ["POST", "/v1beta1/{name}:cancelWipe", "deviceUsersCancelWipe", "cloudidentity.devices.deviceUsers.cancelWipe", 3],
  ["GET", "/v1beta1/{name}:isInvitableUser", "userInvitationsIsInvitableUser", "cloudidentity.customers.userinvitations.isInvitableUser", 2],
  ["POST", "/v1beta1/{name}:modifyMembershipRoles", "membershipsModifyMembershipRoles", "cloudidentity.groups.memberships.modifyMembershipRoles", 3],
  ["POST", "/v1beta1/{name}:move", "orgMembershipsMove", "cloudidentity.orgUnits.memberships.move", 3],
  ["POST", "/v1beta1/{name}:send", "userInvitationsSend", "cloudidentity.customers.userinvitations.send", 3],
  ["POST", "/v1beta1/{name}:wipe", "deviceUsersWipe", "cloudidentity.devices.deviceUsers.wipe", 3],
  ["GET", "/v1beta1/{parent}/deviceUsers", "deviceUsersList", "cloudidentity.devices.deviceUsers.list", 4],
  ["GET", "/v1beta1/{parent}/idpCredentials", "idpCredentialsList", "cloudidentity.inboundSamlSsoProfiles.idpCredentials.list", 4],
  ["POST", "/v1beta1/{parent}/idpCredentials:add", "idpCredentialsAdd", "cloudidentity.inboundSamlSsoProfiles.idpCredentials.add", 5],
  ["GET", "/v1beta1/{parent}/memberships", "orgMembershipsList", "cloudidentity.orgUnits.memberships.list", 4],
  ["POST", "/v1beta1/{parent}/memberships", "membershipsCreate", "cloudidentity.groups.memberships.create", 5],
  ["GET", "/v1beta1/{parent}/memberships:checkTransitiveMembership", "membershipsCheckTransitiveMembership", "cloudidentity.groups.memberships.checkTransitiveMembership", 4],
  ["GET", "/v1beta1/{parent}/memberships:getMembershipGraph", "membershipsGetMembershipGraph", "cloudidentity.groups.memberships.getMembershipGraph", 4],
  ["GET", "/v1beta1/{parent}/memberships:lookup", "membershipsLookup", "cloudidentity.groups.memberships.lookup", 4],
  ["GET", "/v1beta1/{parent}/memberships:searchDirectGroups", "membershipsSearchDirectGroups", "cloudidentity.groups.memberships.searchDirectGroups", 4],
  ["GET", "/v1beta1/{parent}/memberships:searchTransitiveGroups", "membershipsSearchTransitiveGroups", "cloudidentity.groups.memberships.searchTransitiveGroups", 4],
  ["GET", "/v1beta1/{parent}/memberships:searchTransitiveMemberships", "membershipsSearchTransitiveMemberships", "cloudidentity.groups.memberships.searchTransitiveMemberships", 4],
  ["GET", "/v1beta1/{parent}/userinvitations", "userInvitationsList", "cloudidentity.customers.userinvitations.list", 4],
  ["GET", "/v1beta1/{parent}:lookup", "deviceUsersLookupSelf", "cloudidentity.devices.deviceUsers.lookup", 4],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, , operationId]) => ({
  method,
  path,
  operationId,
}));

/** Reject header values that would split the request (CRLF injection). */
function sanitize(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("CRLF in header value");
  }
  return value;
}

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n]/.test(raw) || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Parse a `Retry-After` header: delta-seconds or an HTTP-date.
 * Returns 0 when the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number {
  if (value === null) {
    return 0;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Number(trimmed) * 1000);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(0, date - now);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** True when the failure was caused by an abort rather than the network. */
function isAbort(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && (error as { name: unknown }).name === "AbortError";
}

/** Perform one request with timeout, auth, retries and JSON decoding. */
async function send<T>(
  client: CloudIdentityClient,
  verb: string,
  path: string,
  pathParams: Record<string, string | number>,
  query: Record<string, unknown>,
  body: unknown,
  options: CallOptions
): Promise<T> {
  const url = client.buildUrl(path, pathParams, query);
  for (let attempt = 0; ; attempt += 1) {
    if (options.signal?.aborted) {
      throw new ApiError("Request aborted", 0, undefined);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), client.timeoutMs);
    const signal = options.signal;
    const forwardAbort = (): void => controller.abort();
    signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(client.headers)) {
        headers.set(key, sanitize(value));
      }
      if (client.getAccessToken) {
        const token = await client.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitize(`Bearer ${token}`));
        }
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const response = await client.fetchFn(url, {
        method: verb,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      let parsed: unknown;
      if (text.length > 0) {
        try {
          parsed = JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
          parsed = text;
        }
      }
      if (response.ok) {
        return parsed as T;
      }
      const status = response.status;
      if (attempt < client.maxRetries && (status === 429 || (status > 501 && status < 505))) {
        const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
        const backoff = retryAfter > 0 ? retryAfter : client.baseDelayMs * (attempt + 1);
        await sleep(Math.min(backoff, client.maxDelayMs));
        continue;
      }
      throw new ApiError(`HTTP ${status}`, status, parsed);
    } catch (error) {
      if (error instanceof ApiError || attempt >= client.maxRetries) {
        throw error;
      }
      if (isAbort(error) || signal?.aborted) {
        throw error;
      }
      await sleep(Math.min(client.baseDelayMs * (attempt + 1), client.maxDelayMs));
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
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
  declare readonly baseUrl: string;
  declare readonly headers: Readonly<Record<string, string>>;
  declare readonly timeoutMs: number;
  declare readonly maxRetries: number;
  declare readonly baseDelayMs: number;
  declare readonly maxDelayMs: number;
  declare readonly fetchFn: FetchLike;
  declare readonly getAccessToken?: () => Promise<string | undefined> | string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://cloudidentity.googleapis.com";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    const injected = options.fetch;
    this.fetchFn = injected ?? ((input, init) => globalThis.fetch(input, init));
    this.getAccessToken = options.getAccessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query?: Record<string, QueryValue> | object
  ): URL {
    const base = new URL(this.baseUrl);
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}/${resolved.replace(/^\/+/, "")}`);
    if (url.origin !== base.origin) {
      throw new Error("Origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }
}

/** Runtime shape of one generated operation method. */
type RouteHandler = (this: CloudIdentityClient, a?: unknown, b?: unknown, c?: unknown) => Promise<unknown>;

const prototype = CloudIdentityClient.prototype as unknown as Record<string, RouteHandler>;

for (const [verb, path, fn, , mode] of ROUTES) {
  const hasPath = mode > 1;
  const hasBody = mode % 2 === 1;
  const paramsIndex = mode === 1 ? 1 : 0;
  const bodyIndex = hasPath ? 1 : 0;
  const optionsIndex = hasBody ? 2 : 1;

  prototype[fn] = async function (a, b, c) {
    const args: readonly unknown[] = [a, b, c];
    const params = { ...((args[paramsIndex] ?? {}) as Record<string, unknown>) };
    const pathParams: Record<string, string | number> = {};
    if (hasPath) {
      const key = mode < 4 ? "name" : "parent";
      pathParams[key] = params[key] as string | number;
      delete params[key];
    }
    const body = hasBody ? (args[bodyIndex] ?? {}) : undefined;
    const options = (args[optionsIndex] as CallOptions | undefined) ?? {};
    return send(this, verb, path, pathParams, params, body, options);
  };
}

/** Convenience factory mirroring `new CloudIdentityClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudIdentityClient {
  return new CloudIdentityClient(options);
}

/**
 * Typed operation surface of {@link CloudIdentityClient}.
 *
 * Declared separately from the class body: implementations are generated from
 * {@link ROUTES} at module load, while these signatures are erased at build
 * time and therefore cost nothing in the shipped bundle.
 */
export interface CloudIdentityClient {
  /** `GET /v1beta1/devices` — lists or searches devices. */
  devicesList(
    params?: GoogleApiQuery & {
      customer?: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
      view?: "VIEW_UNSPECIFIED" | "COMPANY_INVENTORY" | "USER_ASSIGNED_DEVICES";
    },
    options?: CallOptions
  ): Promise<ListDevicesResponse>;
  /** `POST /v1beta1/devices` — creates a company-owned device. */
  devicesCreate(body: JsonObject, params?: GoogleApiQuery, options?: CallOptions): Promise<Operation>;
  /** `GET /v1beta1/groups` — lists group resources under a parent. */
  groupsList(
    params?: GoogleApiQuery & {
      pageSize?: number;
      pageToken?: string;
      parent?: string;
      view?: "VIEW_UNSPECIFIED" | "BASIC" | "FULL";
    },
    options?: CallOptions
  ): Promise<ListGroupsResponse>;
  /** `POST /v1beta1/groups` — creates a group. */
  groupsCreate(
    body: JsonObject,
    params?: GoogleApiQuery & {
      initialGroupConfig?: "INITIAL_GROUP_CONFIG_UNSPECIFIED" | "WITH_INITIAL_OWNER" | "EMPTY";
    },
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/groups:lookup` — looks up a group resource name by entity key. */
  groupsLookup(
    params?: GoogleApiQuery & { "groupKey.id"?: string; "groupKey.namespace"?: string },
    options?: CallOptions
  ): Promise<LookupGroupNameResponse>;
  /** `GET /v1beta1/groups:search` — searches groups matching a query. */
  groupsSearch(
    params?: GoogleApiQuery & {
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
      query?: string;
      view?: "BASIC" | "FULL";
    },
    options?: CallOptions
  ): Promise<SearchGroupsResponse>;
  /** `GET /v1beta1/inboundSamlSsoProfiles` — lists inbound SAML SSO profiles. */
  inboundSamlSsoProfilesList(
    params?: GoogleApiQuery & { filter?: string; pageSize?: number; pageToken?: string },
    options?: CallOptions
  ): Promise<ListInboundSamlSsoProfilesResponse>;
  /** `POST /v1beta1/inboundSamlSsoProfiles` — creates an inbound SAML SSO profile. */
  inboundSamlSsoProfilesCreate(body: JsonObject, params?: GoogleApiQuery, options?: CallOptions): Promise<Operation>;
  /** `GET /v1beta1/inboundSsoAssignments` — lists inbound SSO assignments. */
  inboundSsoAssignmentsList(
    params?: GoogleApiQuery & { filter?: string; pageSize?: number; pageToken?: string },
    options?: CallOptions
  ): Promise<ListInboundSsoAssignmentsResponse>;
  /** `POST /v1beta1/inboundSsoAssignments` — creates an inbound SSO assignment. */
  inboundSsoAssignmentsCreate(body: JsonObject, params?: GoogleApiQuery, options?: CallOptions): Promise<Operation>;
  /** `DELETE /v1beta1/{name}` — deletes an inbound SSO assignment. */
  inboundSsoAssignmentsDelete(
    params: GoogleApiQuery & { name: string; customer?: string },
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{name}` — gets an inbound SSO assignment. */
  inboundSsoAssignmentsGet(
    params: GoogleApiQuery & { name: string; readMask?: string },
    options?: CallOptions
  ): Promise<InboundSsoAssignment>;
  /** `PATCH /v1beta1/{name}` — updates an inbound SSO assignment. */
  inboundSsoAssignmentsPatch(
    params: GoogleApiQuery & { name: string; updateMask?: string },
    body: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:approve` — approves a device user. */
  deviceUsersApprove(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:block` — blocks a device user. */
  deviceUsersBlock(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:cancel` — cancels a sent user invitation. */
  userInvitationsCancel(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:cancelWipe` — cancels an unfinished user account wipe. */
  deviceUsersCancelWipe(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{name}:isInvitableUser` — checks whether a user is invitable. */
  userInvitationsIsInvitableUser(
    params: GoogleApiQuery & { name: string },
    options?: CallOptions
  ): Promise<IsInvitableUserResponse>;
  /** `POST /v1beta1/{name}:modifyMembershipRoles` — modifies membership roles. */
  membershipsModifyMembershipRoles(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<ModifyMembershipRolesResponse>;
  /** `POST /v1beta1/{name}:move` — moves an org membership to a new org unit. */
  orgMembershipsMove(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:send` — sends a user invitation email. */
  userInvitationsSend(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:wipe` — wipes the user's account on a device. */
  deviceUsersWipe(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{parent}/deviceUsers` — lists or searches device users. */
  deviceUsersList(
    params: GoogleApiQuery & {
      parent: string;
      customer?: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options?: CallOptions
  ): Promise<ListDeviceUsersResponse>;
  /** `GET /v1beta1/{parent}/idpCredentials` — lists IdP credentials of a SAML profile. */
  idpCredentialsList(
    params: GoogleApiQuery & { parent: string; pageSize?: number; pageToken?: string },
    options?: CallOptions
  ): Promise<ListIdpCredentialsResponse>;
  /** `POST /v1beta1/{parent}/idpCredentials:add` — adds an IdP credential. */
  idpCredentialsAdd(
    params: GoogleApiQuery & { parent: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{parent}/memberships` — lists org memberships of an org unit. */
  orgMembershipsList(
    params: GoogleApiQuery & {
      parent: string;
      customer?: string;
      filter?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options?: CallOptions
  ): Promise<ListOrgMembershipsResponse>;
  /** `POST /v1beta1/{parent}/memberships` — creates a membership. */
  membershipsCreate(
    params: GoogleApiQuery & { parent: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{parent}/memberships:checkTransitiveMembership` — checks transitive membership. */
  membershipsCheckTransitiveMembership(
    params: GoogleApiQuery & { parent: string; query?: string },
    options?: CallOptions
  ): Promise<CheckTransitiveMembershipResponse>;
  /** `GET /v1beta1/{parent}/memberships:getMembershipGraph` — returns a membership graph. */
  membershipsGetMembershipGraph(
    params: GoogleApiQuery & { parent: string; query?: string },
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{parent}/memberships:lookup` — looks up a membership resource name. */
  membershipsLookup(
    params: GoogleApiQuery & { parent: string; "memberKey.id"?: string; "memberKey.namespace"?: string },
    options?: CallOptions
  ): Promise<LookupMembershipNameResponse>;
  /** `GET /v1beta1/{parent}/memberships:searchDirectGroups` — searches direct groups of a member. */
  membershipsSearchDirectGroups(
    params: GoogleApiQuery & {
      parent: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
      query?: string;
    },
    options?: CallOptions
  ): Promise<SearchDirectGroupsResponse>;
  /** `GET /v1beta1/{parent}/memberships:searchTransitiveGroups` — searches transitive groups. */
  membershipsSearchTransitiveGroups(
    params: GoogleApiQuery & { parent: string; pageSize?: number; pageToken?: string; query?: string },
    options?: CallOptions
  ): Promise<SearchTransitiveGroupsResponse>;
  /** `GET /v1beta1/{parent}/memberships:searchTransitiveMemberships` — searches transitive memberships. */
  membershipsSearchTransitiveMemberships(
    params: GoogleApiQuery & { parent: string; pageSize?: number; pageToken?: string },
    options?: CallOptions
  ): Promise<SearchTransitiveMembershipsResponse>;
  /** `GET /v1beta1/{parent}/userinvitations` — lists user invitations. */
  userInvitationsList(
    params: GoogleApiQuery & {
      parent: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options?: CallOptions
  ): Promise<ListUserInvitationsResponse>;
  /** `GET /v1beta1/{parent}:lookup` — looks up the caller's device user resource names. */
  deviceUsersLookupSelf(
    params: GoogleApiQuery & {
      parent: string;
      androidId?: string;
      pageSize?: number;
      pageToken?: string;
      rawResourceId?: string;
      userId?: string;
    },
    options?: CallOptions
  ): Promise<LookupSelfDeviceUsersResponse>;
}
