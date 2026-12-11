/**
 * Zero-dependency TypeScript SDK for the Google Cloud Identity API (v1beta1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one short row of a route table, so the shipped runtime is
 * a single generic dispatcher while the typed surface covers the whole document.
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
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  fetch?: FetchLike;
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

/** One routed operation: verb, path template and the generated method name. */
type Route = readonly [verb: string, path: string, fn: string];

const ROUTES: readonly Route[] = [
  ["GET", "/v1beta1/devices", "devicesList"],
  ["POST", "/v1beta1/devices", "devicesCreate"],
  ["GET", "/v1beta1/groups", "groupsList"],
  ["POST", "/v1beta1/groups", "groupsCreate"],
  ["GET", "/v1beta1/groups:lookup", "groupsLookup"],
  ["GET", "/v1beta1/groups:search", "groupsSearch"],
  ["GET", "/v1beta1/inboundSamlSsoProfiles", "inboundSamlSsoProfilesList"],
  ["POST", "/v1beta1/inboundSamlSsoProfiles", "inboundSamlSsoProfilesCreate"],
  ["GET", "/v1beta1/inboundSsoAssignments", "inboundSsoAssignmentsList"],
  ["POST", "/v1beta1/inboundSsoAssignments", "inboundSsoAssignmentsCreate"],
  ["DELETE", "/v1beta1/{name}", "inboundSsoAssignmentsDelete"],
  ["GET", "/v1beta1/{name}", "inboundSsoAssignmentsGet"],
  ["PATCH", "/v1beta1/{name}", "inboundSsoAssignmentsPatch"],
  ["POST", "/v1beta1/{name}:approve", "deviceUsersApprove"],
  ["POST", "/v1beta1/{name}:block", "deviceUsersBlock"],
  ["POST", "/v1beta1/{name}:cancel", "userInvitationsCancel"],
  ["POST", "/v1beta1/{name}:cancelWipe", "deviceUsersCancelWipe"],
  ["GET", "/v1beta1/{name}:isInvitableUser", "userInvitationsIsInvitableUser"],
  ["POST", "/v1beta1/{name}:modifyMembershipRoles", "membershipsModifyMembershipRoles"],
  ["POST", "/v1beta1/{name}:move", "orgMembershipsMove"],
  ["POST", "/v1beta1/{name}:send", "userInvitationsSend"],
  ["POST", "/v1beta1/{name}:wipe", "deviceUsersWipe"],
  ["GET", "/v1beta1/{parent}/deviceUsers", "deviceUsersList"],
  ["GET", "/v1beta1/{parent}/idpCredentials", "idpCredentialsList"],
  ["POST", "/v1beta1/{parent}/idpCredentials:add", "idpCredentialsAdd"],
  ["GET", "/v1beta1/{parent}/memberships", "orgMembershipsList"],
  ["POST", "/v1beta1/{parent}/memberships", "membershipsCreate"],
  ["GET", "/v1beta1/{parent}/memberships:checkTransitiveMembership", "membershipsCheckTransitiveMembership"],
  ["GET", "/v1beta1/{parent}/memberships:getMembershipGraph", "membershipsGetMembershipGraph"],
  ["GET", "/v1beta1/{parent}/memberships:lookup", "membershipsLookup"],
  ["GET", "/v1beta1/{parent}/memberships:searchDirectGroups", "membershipsSearchDirectGroups"],
  ["GET", "/v1beta1/{parent}/memberships:searchTransitiveGroups", "membershipsSearchTransitiveGroups"],
  ["GET", "/v1beta1/{parent}/memberships:searchTransitiveMemberships", "membershipsSearchTransitiveMemberships"],
  ["GET", "/v1beta1/{parent}/userinvitations", "userInvitationsList"],
  ["GET", "/v1beta1/{parent}:lookup", "deviceUsersLookupSelf"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, fn]) => ({
  method,
  path,
  operationId: `cloudidentity.${fn}`,
}));

const CRLF = /[\r\n]/;

/** Header names we are willing to forward: RFC 7230 token characters only. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/;

/** Keys that must never be merged into a plain object (prototype pollution). */
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Reject header values that would split the request (CRLF injection) and
 * strip any control character that could smuggle a second header.
 */
function sanitize(value: string): string {
  if (CRLF.test(value) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("CRLF in header value");
  }
  return value;
}

/** Validate a header name before it reaches `Headers`. */
function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject a value that carries encoded (or raw) traversal separators. */
function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (
    !raw ||
    raw.includes("..") ||
    raw.includes("\\") ||
    raw.includes("//") ||
    CRLF.test(raw) ||
    /%2e|%2f|%5c|%00/i.test(raw) ||
    /^[a-z][a-z0-9+.-]*:/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw.split("/").map(encodeURIComponent).join("/");
}

/**
 * Copy a caller-supplied record into a fresh null-prototype object, dropping
 * `__proto__`, `constructor` and `prototype` keys so a hostile payload cannot
 * reach `Object.prototype`.
 */
export function safeRecord(input: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  if (typeof input !== "object" || input === null) {
    return out;
  }
  for (const [key, value] of Object.entries(input)) {
    if (POLLUTION_KEYS.has(key)) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/**
 * Force every `__proto__` / `constructor` / `prototype` key out of a parsed
 * JSON value by rebuilding plain objects with `Object.prototype` as prototype.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > 64) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (POLLUTION_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(entry, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Parse a `Retry-After` header: delta-seconds or an HTTP-date.
 * Returns 0 when the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    return 0;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Number(trimmed) * 1000);
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? 0 : Math.max(0, date - now);
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** True when the failure was caused by an abort rather than the network. */
const isAbort = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "name" in error && (error as { name: unknown }).name === "AbortError";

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
        headers.set(headerName(key), sanitize(value));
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
        payload = JSON.stringify(sanitizeJson(body));
      }
      const response = await client.fetchFn(url, {
        method: verb,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      let parsed: unknown;
      if (text) {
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
        await pause(Math.min(backoff, client.maxDelayMs));
        continue;
      }
      throw new ApiError(`HTTP ${status}`, status, sanitizeJson(parsed));
    } catch (error) {
      if (error instanceof ApiError || attempt >= client.maxRetries) {
        throw error;
      }
      if (isAbort(error) || signal?.aborted) {
        throw error;
      }
      await pause(Math.min(client.baseDelayMs * (attempt + 1), client.maxDelayMs));
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }
}

/** Typed client for the Google Cloud Identity API. */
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
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.getAccessToken = options.getAccessToken;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The base URL is parsed once, its origin is the only origin the request can
   * ever target, and every interpolated path parameter is traversal-checked
   * before it is encoded (SSRF / path-traversal defence).
   */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query?: Record<string, QueryValue> | object
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error("Unsupported base URL protocol");
    }
    if (!path.startsWith("/") || path.includes("..") || path.includes("\\")) {
      throw new Error("Unsafe endpoint path");
    }
    const params = safeRecord(pathParams);
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      if (typeof value !== "string" && typeof value !== "number") {
        throw new Error(`Invalid path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}/${resolved.replace(/^\/+/, "")}`);
    if (url.origin !== base.origin || url.username || url.password) {
      throw new Error("Origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(safeRecord(query))) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        if (CRLF.test(String(value))) {
          throw new Error("CRLF in query value");
        }
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }
}

/** Runtime shape of one generated operation method. */
type RouteHandler = (this: CloudIdentityClient, a?: unknown, b?: unknown, c?: unknown) => Promise<unknown>;

const prototype = CloudIdentityClient.prototype as unknown as Record<string, RouteHandler>;

for (const [verb, path, fn] of ROUTES) {
  const hasPath = path.includes("{");
  const hasBody = verb === "POST" || verb === "PATCH" || verb === "PUT";
  const paramsIndex = hasBody && !hasPath ? 1 : 0;
  const bodyIndex = paramsIndex === 0 && hasBody ? 1 : 0;
  const optionsIndex = hasBody ? 2 : 1;

  prototype[fn] = async function (a, b, c) {
    const args: readonly unknown[] = [a, b, c];
    const params = safeRecord(args[paramsIndex]);
    const pathParams: Record<string, string | number> = {};
    if (hasPath) {
      const key = path.includes("{name}") ? "name" : "parent";
      const raw = params[key];
      if (typeof raw === "string" || typeof raw === "number") {
        pathParams[key] = raw;
      }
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

/** Query shape shared by paged collection endpoints. */
type Paged = GoogleApiQuery & { pageSize?: number; pageToken?: string };

/** Query shape shared by parented collection endpoints. */
type Parented = Paged & { parent: string };

/**
 * Typed operation surface of {@link CloudIdentityClient}.
 *
 * Declared separately from the class body: implementations are generated from
 * the route table at module load, while these signatures are erased at build
 * time and therefore cost nothing in the shipped bundle.
 */
export interface CloudIdentityClient {
  /** `GET /v1beta1/devices` */
  devicesList(
    params?: Paged & {
      customer?: string;
      filter?: string;
      orderBy?: string;
      view?: "VIEW_UNSPECIFIED" | "COMPANY_INVENTORY" | "USER_ASSIGNED_DEVICES";
    },
    options?: CallOptions
  ): Promise<ListDevicesResponse>;
  /** `POST /v1beta1/devices` */
  devicesCreate(body: JsonObject, params?: GoogleApiQuery, options?: CallOptions): Promise<Operation>;
  /** `GET /v1beta1/groups` */
  groupsList(
    params?: Paged & {
      parent?: string;
      view?: "VIEW_UNSPECIFIED" | "BASIC" | "FULL";
    },
    options?: CallOptions
  ): Promise<ListGroupsResponse>;
  /** `POST /v1beta1/groups` */
  groupsCreate(
    body: JsonObject,
    params?: GoogleApiQuery & {
      initialGroupConfig?: "INITIAL_GROUP_CONFIG_UNSPECIFIED" | "WITH_INITIAL_OWNER" | "EMPTY";
    },
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/groups:lookup` */
  groupsLookup(
    params?: GoogleApiQuery & { "groupKey.id"?: string; "groupKey.namespace"?: string },
    options?: CallOptions
  ): Promise<LookupGroupNameResponse>;
  /** `GET /v1beta1/groups:search` */
  groupsSearch(
    params?: Paged & {
      orderBy?: string;
      query?: string;
      view?: "BASIC" | "FULL";
    },
    options?: CallOptions
  ): Promise<SearchGroupsResponse>;
  /** `GET /v1beta1/inboundSamlSsoProfiles` */
  inboundSamlSsoProfilesList(
    params?: Paged & { filter?: string },
    options?: CallOptions
  ): Promise<ListInboundSamlSsoProfilesResponse>;
  /** `POST /v1beta1/inboundSamlSsoProfiles` */
  inboundSamlSsoProfilesCreate(body: JsonObject, params?: GoogleApiQuery, options?: CallOptions): Promise<Operation>;
  /** `GET /v1beta1/inboundSsoAssignments` */
  inboundSsoAssignmentsList(
    params?: Paged & { filter?: string },
    options?: CallOptions
  ): Promise<ListInboundSsoAssignmentsResponse>;
  /** `POST /v1beta1/inboundSsoAssignments` */
  inboundSsoAssignmentsCreate(body: JsonObject, params?: GoogleApiQuery, options?: CallOptions): Promise<Operation>;
  /** `DELETE /v1beta1/{name}` */
  inboundSsoAssignmentsDelete(
    params: GoogleApiQuery & { name: string; customer?: string },
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{name}` */
  inboundSsoAssignmentsGet(
    params: GoogleApiQuery & { name: string; readMask?: string },
    options?: CallOptions
  ): Promise<InboundSsoAssignment>;
  /** `PATCH /v1beta1/{name}` */
  inboundSsoAssignmentsPatch(
    params: GoogleApiQuery & { name: string; updateMask?: string },
    body: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:approve` */
  deviceUsersApprove(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:block` */
  deviceUsersBlock(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:cancel` */
  userInvitationsCancel(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:cancelWipe` */
  deviceUsersCancelWipe(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{name}:isInvitableUser` */
  userInvitationsIsInvitableUser(
    params: GoogleApiQuery & { name: string },
    options?: CallOptions
  ): Promise<IsInvitableUserResponse>;
  /** `POST /v1beta1/{name}:modifyMembershipRoles` */
  membershipsModifyMembershipRoles(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<ModifyMembershipRolesResponse>;
  /** `POST /v1beta1/{name}:move` */
  orgMembershipsMove(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:send` */
  userInvitationsSend(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `POST /v1beta1/{name}:wipe` */
  deviceUsersWipe(
    params: GoogleApiQuery & { name: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{parent}/deviceUsers` */
  deviceUsersList(
    params: Parented & { customer?: string; filter?: string; orderBy?: string },
    options?: CallOptions
  ): Promise<ListDeviceUsersResponse>;
  /** `GET /v1beta1/{parent}/idpCredentials` */
  idpCredentialsList(params: Parented, options?: CallOptions): Promise<ListIdpCredentialsResponse>;
  /** `POST /v1beta1/{parent}/idpCredentials:add` */
  idpCredentialsAdd(
    params: GoogleApiQuery & { parent: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{parent}/memberships` */
  orgMembershipsList(
    params: Parented & { customer?: string; filter?: string },
    options?: CallOptions
  ): Promise<ListOrgMembershipsResponse>;
  /** `POST /v1beta1/{parent}/memberships` */
  membershipsCreate(
    params: GoogleApiQuery & { parent: string },
    body?: JsonObject,
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{parent}/memberships:checkTransitiveMembership` */
  membershipsCheckTransitiveMembership(
    params: GoogleApiQuery & { parent: string; query?: string },
    options?: CallOptions
  ): Promise<CheckTransitiveMembershipResponse>;
  /** `GET /v1beta1/{parent}/memberships:getMembershipGraph` */
  membershipsGetMembershipGraph(
    params: GoogleApiQuery & { parent: string; query?: string },
    options?: CallOptions
  ): Promise<Operation>;
  /** `GET /v1beta1/{parent}/memberships:lookup` */
  membershipsLookup(
    params: GoogleApiQuery & { parent: string; "memberKey.id"?: string; "memberKey.namespace"?: string },
    options?: CallOptions
  ): Promise<LookupMembershipNameResponse>;
  /** `GET /v1beta1/{parent}/memberships:searchDirectGroups` */
  membershipsSearchDirectGroups(
    params: Parented & { orderBy?: string; query?: string },
    options?: CallOptions
  ): Promise<SearchDirectGroupsResponse>;
  /** `GET /v1beta1/{parent}/memberships:searchTransitiveGroups` */
  membershipsSearchTransitiveGroups(
    params: Parented & { query?: string },
    options?: CallOptions
  ): Promise<SearchTransitiveGroupsResponse>;
  /** `GET /v1beta1/{parent}/memberships:searchTransitiveMemberships` */
  membershipsSearchTransitiveMemberships(
    params: Parented,
    options?: CallOptions
  ): Promise<SearchTransitiveMembershipsResponse>;
  /** `GET /v1beta1/{parent}/userinvitations` */
  userInvitationsList(
    params: Parented & { filter?: string; orderBy?: string },
    options?: CallOptions
  ): Promise<ListUserInvitationsResponse>;
  /** `GET /v1beta1/{parent}:lookup` */
  deviceUsersLookupSelf(
    params: Parented & {
      androidId?: string;
      rawResourceId?: string;
      userId?: string;
    },
    options?: CallOptions
  ): Promise<LookupSelfDeviceUsersResponse>;
}
