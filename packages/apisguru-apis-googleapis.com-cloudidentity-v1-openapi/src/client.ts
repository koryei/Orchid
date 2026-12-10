/**
 * Zero-dependency TypeScript SDK for the Google Cloud Identity API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-googleapis.com-cloudidentity-v1-openapi.json`
 * is declared in {@link SDK_ENDPOINTS} and implemented as a typed method.
 */
import type {
  AddIdpCredentialRequest,
  ApproveDeviceUserRequest,
  BlockDeviceUserRequest,
  CancelUserInvitationRequest,
  CancelWipeDeviceUserRequest,
  CheckTransitiveMembershipResponse,
  Device,
  EntityKey,
  GetMembershipGraphResponse,
  Group,
  InboundSamlSsoProfile,
  InboundSsoAssignment,
  IsInvitableUserResponse,
  ListClientStatesResponse,
  ListDeviceUsersResponse,
  ListDevicesResponse,
  ListGroupsResponse,
  ListIdpCredentialsResponse,
  ListInboundSamlSsoProfilesResponse,
  ListInboundSsoAssignmentsResponse,
  ListMembershipsResponse,
  ListUserInvitationsResponse,
  LookupGroupNameResponse,
  LookupMembershipNameResponse,
  LookupSelfDeviceUsersResponse,
  Membership,
  ModifyMembershipRolesRequest,
  ModifyMembershipRolesResponse,
  Operation,
  SearchDirectGroupsResponse,
  SearchGroupsResponse,
  SearchTransitiveGroupsResponse,
  SearchTransitiveMembershipsResponse,
  SendUserInvitationRequest,
  UserInvitation,
  WipeDeviceUserRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value types accepted for query string parameters. */
export type QueryValue = string | number | boolean | undefined;

/** Configuration for {@link CloudIdentityClient}. */
export interface CloudIdentityClientOptions {
  /** API root, defaults to `https://cloudidentity.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async token supplier, invoked before every request (token refresh friendly). */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values interpolated into `{placeholders}` of the path template. */
  pathParams?: Record<string, string>;
  /** Query parameters; `undefined` values are dropped. */
  query?: object;
  /** JSON-serialisable request body. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class CloudIdentityApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudIdentityApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://cloudidentity.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one resource-name path parameter.
 *
 * Google resource names are slash separated (`devices/{id}/deviceUsers/{id}`),
 * so each segment is percent-encoded individually and the separators kept.
 * Dot segments, empty segments, backslashes and control characters are
 * rejected to stop path traversal and CRLF injection.
 */
function encodeResourcePath(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\")) {
    throw new Error("Path parameter must not contain backslashes");
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0) {
      throw new Error("Path parameter must not contain empty segments");
    }
    if (segment === "." || segment === "..") {
      throw new Error("Path parameter must not contain dot segments");
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: Record<string, string>, query?: object): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourcePath(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
      if (value === undefined || value === null) {
        continue;
      }
      if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
        throw new Error(`Unsupported query value for "${key}"`);
      }
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof CloudIdentityApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Identity API v1. */
export class CloudIdentityClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: CloudIdentityClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof CloudIdentityApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new CloudIdentityApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- devices ------------------------------------------------------------

  /** `GET /v1/devices` - Lists/Searches devices. */
  listDevices(params: ListDevicesParams = {}): Promise<ListDevicesResponse> {
    return this.request<ListDevicesResponse>("GET", "/v1/devices", { query: params });
  }

  /** `POST /v1/devices` - Creates a company-owned device. */
  createDevice(body: Device, params: CreateDeviceParams = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/devices", { query: params, body });
  }

  /** `GET /v1/{parent}/deviceUsers` - Lists/Searches device users. */
  listDeviceUsers(parent: string, params: ListDeviceUsersParams = {}): Promise<ListDeviceUsersResponse> {
    return this.request<ListDeviceUsersResponse>("GET", "/v1/{parent}/deviceUsers", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `GET /v1/{parent}:lookup` - Looks up the caller's device user resource names. */
  lookupDeviceUsers(parent: string, params: LookupDeviceUsersParams = {}): Promise<LookupSelfDeviceUsersResponse> {
    return this.request<LookupSelfDeviceUsersResponse>("GET", "/v1/{parent}:lookup", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `GET /v1/{parent}/clientStates` - Lists the client states for a search query. */
  listClientStates(parent: string, params: ListClientStatesParams = {}): Promise<ListClientStatesResponse> {
    return this.request<ListClientStatesResponse>("GET", "/v1/{parent}/clientStates", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{name}:approve` - Approves a device user to access user data. */
  approveDeviceUser(name: string, body?: ApproveDeviceUserRequest): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:approve", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:block` - Blocks a device user from accessing user data. */
  blockDeviceUser(name: string, body?: BlockDeviceUserRequest): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:block", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:cancelWipe` - Cancels an unfinished user account wipe. */
  cancelWipeDeviceUser(name: string, body?: CancelWipeDeviceUserRequest): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:cancelWipe", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:wipe` - Wipes the user's account on a device. */
  wipeDeviceUser(name: string, body?: WipeDeviceUserRequest): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:wipe", { pathParams: { name }, body });
  }

  // ---- groups -------------------------------------------------------------

  /** `GET /v1/groups` - Lists the group resources under a customer or namespace. */
  listGroups(params: ListGroupsParams = {}): Promise<ListGroupsResponse> {
    return this.request<ListGroupsResponse>("GET", "/v1/groups", { query: params });
  }

  /** `POST /v1/groups` - Creates a group. */
  createGroup(body: Group, params: CreateGroupParams = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/groups", { query: params, body });
  }

  /** `GET /v1/groups:lookup` - Looks up a group resource name by entity key. */
  lookupGroup(params: LookupGroupParams = {}): Promise<LookupGroupNameResponse> {
    return this.request<LookupGroupNameResponse>("GET", "/v1/groups:lookup", { query: params });
  }

  /** `GET /v1/groups:search` - Searches for group resources matching a query. */
  searchGroups(params: SearchGroupsParams = {}): Promise<SearchGroupsResponse> {
    return this.request<SearchGroupsResponse>("GET", "/v1/groups:search", { query: params });
  }

  // ---- memberships --------------------------------------------------------

  /** `GET /v1/{parent}/memberships` - Lists the memberships within a group. */
  listMemberships(parent: string, params: ListMembershipsParams = {}): Promise<ListMembershipsResponse> {
    return this.request<ListMembershipsResponse>("GET", "/v1/{parent}/memberships", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/memberships` - Creates a membership. */
  createMembership(parent: string, body: Membership): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/memberships", { pathParams: { parent }, body });
  }

  /** `POST /v1/{name}:modifyMembershipRoles` - Modifies the roles of a membership. */
  modifyMembershipRoles(name: string, body: ModifyMembershipRolesRequest): Promise<ModifyMembershipRolesResponse> {
    return this.request<ModifyMembershipRolesResponse>("POST", "/v1/{name}:modifyMembershipRoles", {
      pathParams: { name },
      body,
    });
  }

  /** `GET /v1/{parent}/memberships:checkTransitiveMembership` - Checks a potential member. */
  checkTransitiveMembership(
    parent: string,
    params: CheckTransitiveMembershipParams = {}
  ): Promise<CheckTransitiveMembershipResponse> {
    return this.request<CheckTransitiveMembershipResponse>("GET", "/v1/{parent}/memberships:checkTransitiveMembership", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `GET /v1/{parent}/memberships:getMembershipGraph` - Gets a membership graph. */
  getMembershipGraph(parent: string, params: GetMembershipGraphParams = {}): Promise<GetMembershipGraphResponse> {
    return this.request<GetMembershipGraphResponse>("GET", "/v1/{parent}/memberships:getMembershipGraph", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `GET /v1/{parent}/memberships:lookup` - Looks up a membership resource name. */
  lookupMembership(parent: string, params: LookupMembershipParams = {}): Promise<LookupMembershipNameResponse> {
    return this.request<LookupMembershipNameResponse>("GET", "/v1/{parent}/memberships:lookup", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `GET /v1/{parent}/memberships:searchDirectGroups` - Searches direct groups of a member. */
  searchDirectGroups(parent: string, params: SearchDirectGroupsParams = {}): Promise<SearchDirectGroupsResponse> {
    return this.request<SearchDirectGroupsResponse>("GET", "/v1/{parent}/memberships:searchDirectGroups", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `GET /v1/{parent}/memberships:searchTransitiveGroups` - Searches transitive groups of a member. */
  searchTransitiveGroups(
    parent: string,
    params: SearchTransitiveGroupsParams = {}
  ): Promise<SearchTransitiveGroupsResponse> {
    return this.request<SearchTransitiveGroupsResponse>("GET", "/v1/{parent}/memberships:searchTransitiveGroups", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `GET /v1/{parent}/memberships:searchTransitiveMemberships` - Searches transitive memberships of a group. */
  searchTransitiveMemberships(
    parent: string,
    params: SearchTransitiveMembershipsParams = {}
  ): Promise<SearchTransitiveMembershipsResponse> {
    return this.request<SearchTransitiveMembershipsResponse>(
      "GET",
      "/v1/{parent}/memberships:searchTransitiveMemberships",
      { pathParams: { parent }, query: params }
    );
  }

  // ---- customers / user invitations --------------------------------------

  /** `GET /v1/{parent}/userinvitations` - Lists user invitation resources. */
  listUserInvitations(parent: string, params: ListUserInvitationsParams = {}): Promise<ListUserInvitationsResponse> {
    return this.request<ListUserInvitationsResponse>("GET", "/v1/{parent}/userinvitations", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{name}:cancel` - Cancels a user invitation that was already sent. */
  cancelUserInvitation(name: string, body?: CancelUserInvitationRequest): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:cancel", { pathParams: { name }, body });
  }

  /** `GET /v1/{name}:isInvitableUser` - Verifies whether an account can be invited. */
  isInvitableUser(name: string): Promise<IsInvitableUserResponse> {
    return this.request<IsInvitableUserResponse>("GET", "/v1/{name}:isInvitableUser", { pathParams: { name } });
  }

  /** `POST /v1/{name}:send` - Sends a user invitation to email. */
  sendUserInvitation(name: string, body?: SendUserInvitationRequest): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:send", { pathParams: { name }, body });
  }

  // ---- inbound SAML SSO profiles -----------------------------------------

  /** `GET /v1/inboundSamlSsoProfiles` - Lists inbound SAML SSO profiles for a customer. */
  listInboundSamlSsoProfiles(
    params: ListInboundSamlSsoProfilesParams = {}
  ): Promise<ListInboundSamlSsoProfilesResponse> {
    return this.request<ListInboundSamlSsoProfilesResponse>("GET", "/v1/inboundSamlSsoProfiles", { query: params });
  }

  /** `POST /v1/inboundSamlSsoProfiles` - Creates an inbound SAML SSO profile. */
  createInboundSamlSsoProfile(body: InboundSamlSsoProfile): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/inboundSamlSsoProfiles", { body });
  }

  /** `GET /v1/{parent}/idpCredentials` - Lists the IdP credentials of a SAML profile. */
  listIdpCredentials(parent: string, params: ListIdpCredentialsParams = {}): Promise<ListIdpCredentialsResponse> {
    return this.request<ListIdpCredentialsResponse>("GET", "/v1/{parent}/idpCredentials", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/idpCredentials:add` - Adds an IdP credential. */
  addIdpCredential(parent: string, body: AddIdpCredentialRequest): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/idpCredentials:add", { pathParams: { parent }, body });
  }

  // ---- inbound SSO assignments -------------------------------------------

  /** `GET /v1/inboundSsoAssignments` - Lists the inbound SSO assignments for a customer. */
  listInboundSsoAssignments(
    params: ListInboundSsoAssignmentsParams = {}
  ): Promise<ListInboundSsoAssignmentsResponse> {
    return this.request<ListInboundSsoAssignmentsResponse>("GET", "/v1/inboundSsoAssignments", { query: params });
  }

  /** `POST /v1/inboundSsoAssignments` - Creates an inbound SSO assignment. */
  createInboundSsoAssignment(body: InboundSsoAssignment): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/inboundSsoAssignments", { body });
  }

  /** `GET /v1/{name}` - Gets an inbound SSO assignment. */
  getInboundSsoAssignment(name: string, params: GetInboundSsoAssignmentParams = {}): Promise<InboundSsoAssignment> {
    return this.request<InboundSsoAssignment>("GET", "/v1/{name}", { pathParams: { name }, query: params });
  }

  /** `DELETE /v1/{name}` - Deletes an inbound SSO assignment. */
  deleteInboundSsoAssignment(name: string, params: DeleteInboundSsoAssignmentParams = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { pathParams: { name }, query: params });
  }

  /** `PATCH /v1/{name}` - Updates an inbound SSO assignment. */
  patchInboundSsoAssignment(
    name: string,
    body: InboundSsoAssignment,
    params: PatchInboundSsoAssignmentParams = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", { pathParams: { name }, query: params, body });
  }
}

// ---- per-endpoint query parameter types -----------------------------------

/** Query parameters of `devices.list`. */
export interface ListDevicesParams {
  customer?: string;
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  view?: "VIEW_UNSPECIFIED" | "COMPANY_INVENTORY" | "USER_ASSIGNED_DEVICES";
}

/** Query parameters of `devices.create`. */
export interface CreateDeviceParams {
  customer?: string;
}

/** Query parameters of `deviceUsers.list`. */
export interface ListDeviceUsersParams {
  customer?: string;
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `deviceUsers.lookup`. */
export interface LookupDeviceUsersParams {
  androidId?: string;
  pageSize?: number;
  pageToken?: string;
  rawResourceId?: string;
  userId?: string;
}

/** Query parameters of `deviceUsers.clientStates.list`. */
export interface ListClientStatesParams {
  customer?: string;
  filter?: string;
  orderBy?: string;
  pageToken?: string;
}

/** Query parameters of `groups.list`. */
export interface ListGroupsParams {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
  view?: "VIEW_UNSPECIFIED" | "BASIC" | "FULL";
}

/** Query parameters of `groups.create`. */
export interface CreateGroupParams {
  initialGroupConfig?: "INITIAL_GROUP_CONFIG_UNSPECIFIED" | "WITH_INITIAL_OWNER" | "EMPTY";
}

/** Query parameters of `groups.lookup`. */
export interface LookupGroupParams {
  "groupKey.id"?: string;
  "groupKey.namespace"?: string;
}

/** Query parameters of `groups.search`. */
export interface SearchGroupsParams {
  pageSize?: number;
  pageToken?: string;
  query?: string;
  view?: "VIEW_UNSPECIFIED" | "BASIC" | "FULL";
}

/** Query parameters of `memberships.list`. */
export interface ListMembershipsParams {
  pageSize?: number;
  pageToken?: string;
  view?: "VIEW_UNSPECIFIED" | "BASIC" | "FULL";
}

/** Query parameters of `memberships.checkTransitiveMembership`. */
export interface CheckTransitiveMembershipParams {
  query?: string;
}

/** Query parameters of `memberships.getMembershipGraph`. */
export interface GetMembershipGraphParams {
  query?: string;
}

/** Query parameters of `memberships.lookup`. */
export interface LookupMembershipParams {
  "memberKey.id"?: string;
  "memberKey.namespace"?: string;
}

/** Query parameters of `memberships.searchDirectGroups`. */
export interface SearchDirectGroupsParams {
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  query?: string;
}

/** Query parameters of `memberships.searchTransitiveGroups`. */
export interface SearchTransitiveGroupsParams {
  pageSize?: number;
  pageToken?: string;
  query?: string;
}

/** Query parameters of `memberships.searchTransitiveMemberships`. */
export interface SearchTransitiveMembershipsParams {
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `userinvitations.list`. */
export interface ListUserInvitationsParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `inboundSamlSsoProfiles.list`. */
export interface ListInboundSamlSsoProfilesParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `idpCredentials.list`. */
export interface ListIdpCredentialsParams {
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `inboundSsoAssignments.list`. */
export interface ListInboundSsoAssignmentsParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `inboundSsoAssignments.get`. */
export interface GetInboundSsoAssignmentParams {
  readMask?: string;
}

/** Query parameters of `inboundSsoAssignments.delete`. */
export interface DeleteInboundSsoAssignmentParams {
  customer?: string;
}

/** Query parameters of `inboundSsoAssignments.patch`. */
export interface PatchInboundSsoAssignmentParams {
  updateMask?: string;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/devices", operationId: "cloudidentity.devices.list" },
  { method: "POST", path: "/v1/devices", operationId: "cloudidentity.devices.create" },
  { method: "GET", path: "/v1/groups", operationId: "cloudidentity.groups.list" },
  { method: "POST", path: "/v1/groups", operationId: "cloudidentity.groups.create" },
  { method: "GET", path: "/v1/groups:lookup", operationId: "cloudidentity.groups.lookup" },
  { method: "GET", path: "/v1/groups:search", operationId: "cloudidentity.groups.search" },
  { method: "GET", path: "/v1/inboundSamlSsoProfiles", operationId: "cloudidentity.inboundSamlSsoProfiles.list" },
  { method: "POST", path: "/v1/inboundSamlSsoProfiles", operationId: "cloudidentity.inboundSamlSsoProfiles.create" },
  { method: "GET", path: "/v1/inboundSsoAssignments", operationId: "cloudidentity.inboundSsoAssignments.list" },
  { method: "POST", path: "/v1/inboundSsoAssignments", operationId: "cloudidentity.inboundSsoAssignments.create" },
  { method: "DELETE", path: "/v1/{name}", operationId: "cloudidentity.inboundSsoAssignments.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "cloudidentity.inboundSsoAssignments.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "cloudidentity.inboundSsoAssignments.patch" },
  { method: "POST", path: "/v1/{name}:approve", operationId: "cloudidentity.devices.deviceUsers.approve" },
  { method: "POST", path: "/v1/{name}:block", operationId: "cloudidentity.devices.deviceUsers.block" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "cloudidentity.customers.userinvitations.cancel" },
  { method: "POST", path: "/v1/{name}:cancelWipe", operationId: "cloudidentity.devices.deviceUsers.cancelWipe" },
  { method: "GET", path: "/v1/{name}:isInvitableUser", operationId: "cloudidentity.customers.userinvitations.isInvitableUser" },
  {
    method: "POST",
    path: "/v1/{name}:modifyMembershipRoles",
    operationId: "cloudidentity.groups.memberships.modifyMembershipRoles",
  },
  { method: "POST", path: "/v1/{name}:send", operationId: "cloudidentity.customers.userinvitations.send" },
  { method: "POST", path: "/v1/{name}:wipe", operationId: "cloudidentity.devices.deviceUsers.wipe" },
  { method: "GET", path: "/v1/{parent}/clientStates", operationId: "cloudidentity.devices.deviceUsers.clientStates.list" },
  { method: "GET", path: "/v1/{parent}/deviceUsers", operationId: "cloudidentity.devices.deviceUsers.list" },
  { method: "GET", path: "/v1/{parent}/idpCredentials", operationId: "cloudidentity.inboundSamlSsoProfiles.idpCredentials.list" },
  {
    method: "POST",
    path: "/v1/{parent}/idpCredentials:add",
    operationId: "cloudidentity.inboundSamlSsoProfiles.idpCredentials.add",
  },
  { method: "GET", path: "/v1/{parent}/memberships", operationId: "cloudidentity.groups.memberships.list" },
  { method: "POST", path: "/v1/{parent}/memberships", operationId: "cloudidentity.groups.memberships.create" },
  {
    method: "GET",
    path: "/v1/{parent}/memberships:checkTransitiveMembership",
    operationId: "cloudidentity.groups.memberships.checkTransitiveMembership",
  },
  {
    method: "GET",
    path: "/v1/{parent}/memberships:getMembershipGraph",
    operationId: "cloudidentity.groups.memberships.getMembershipGraph",
  },
  { method: "GET", path: "/v1/{parent}/memberships:lookup", operationId: "cloudidentity.groups.memberships.lookup" },
  {
    method: "GET",
    path: "/v1/{parent}/memberships:searchDirectGroups",
    operationId: "cloudidentity.groups.memberships.searchDirectGroups",
  },
  {
    method: "GET",
    path: "/v1/{parent}/memberships:searchTransitiveGroups",
    operationId: "cloudidentity.groups.memberships.searchTransitiveGroups",
  },
  {
    method: "GET",
    path: "/v1/{parent}/memberships:searchTransitiveMemberships",
    operationId: "cloudidentity.groups.memberships.searchTransitiveMemberships",
  },
  { method: "GET", path: "/v1/{parent}/userinvitations", operationId: "cloudidentity.customers.userinvitations.list" },
  { method: "GET", path: "/v1/{parent}:lookup", operationId: "cloudidentity.devices.deviceUsers.lookup" },
];

/** Re-exported entity key type used by lookup helpers. */
export type GroupEntityKey = EntityKey;

/** Re-exported invitation resource type. */
export type Invitation = UserInvitation;
