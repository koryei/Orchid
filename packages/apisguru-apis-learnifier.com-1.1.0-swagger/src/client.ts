/**
 * Zero-dependency TypeScript SDK for the Learnifier API
 * (`apisguru-apis-learnifier.com-1.1.0-swagger`).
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
  { method: "GET", path: "/coursedesigns", operationId: "listCourseDesigns" },
  { method: "GET", path: "/extorgunit", operationId: "getOrgUnitByExternalId" },
  { method: "GET", path: "/extparticipation", operationId: "getParticipationByExternalId" },
  { method: "GET", path: "/extproject", operationId: "getProjectByExternalId" },
  { method: "GET", path: "/extuser", operationId: "getUserByExternalId" },
  { method: "GET", path: "/globalusergroups", operationId: "listGlobalUserGroups" },
  {
    method: "GET",
    path: "/globalusergroups/{groupid}/members",
    operationId: "listGlobalUserGroupMembers",
  },
  { method: "GET", path: "/orgunits", operationId: "listOrgUnits" },
  { method: "POST", path: "/orgunits", operationId: "addOrgUnit" },
  { method: "GET", path: "/orgunits/{orgid}", operationId: "getOrgUnit" },
  { method: "PATCH", path: "/orgunits/{orgid}", operationId: "updateOrgUnit" },
  { method: "GET", path: "/orgunits/{orgid}/projects", operationId: "listOrgUnitProjects" },
  { method: "POST", path: "/orgunits/{orgid}/projects", operationId: "createProject" },
  {
    method: "DELETE",
    path: "/orgunits/{orgid}/projects/{projectid}",
    operationId: "deleteProject",
  },
  { method: "GET", path: "/orgunits/{orgid}/projects/{projectid}", operationId: "getProject" },
  {
    method: "PATCH",
    path: "/orgunits/{orgid}/projects/{projectid}",
    operationId: "updateProject",
  },
  {
    method: "GET",
    path: "/orgunits/{orgid}/projects/{projectid}/participants",
    operationId: "listProjectParticipants",
  },
  {
    method: "POST",
    path: "/orgunits/{orgid}/projects/{projectid}/participants",
    operationId: "addParticipant",
  },
  {
    method: "DELETE",
    path: "/orgunits/{orgid}/projects/{projectid}/participants/${participantId}",
    operationId: "deleteParticipant",
  },
  {
    method: "POST",
    path: "/orgunits/{orgid}/projects/{projectid}/participants/${participantId}/activate",
    operationId: "activateParticipant",
  },
  {
    method: "POST",
    path: "/orgunits/{orgid}/projects/{projectid}/participants/${participantId}/loginlink",
    operationId: "participantLoginLink",
  },
  {
    method: "GET",
    path: "/orgunits/{orgid}/projects/{projectid}/teammembers",
    operationId: "listProjectTeamMembers",
  },
  { method: "GET", path: "/orgunits/{orgid}/usergroups", operationId: "listUserGroups" },
  { method: "POST", path: "/orgunits/{orgid}/usergroups", operationId: "createUserGroup" },
  {
    method: "GET",
    path: "/orgunits/{orgid}/usergroups/{groupid}",
    operationId: "getUserGroup",
  },
  {
    method: "GET",
    path: "/orgunits/{orgid}/usergroups/{groupid}/members",
    operationId: "listUserGroupMembers",
  },
  {
    method: "POST",
    path: "/orgunits/{orgid}/usergroups/{groupid}/members",
    operationId: "addUserGroupMember",
  },
  {
    method: "DELETE",
    path: "/orgunits/{orgid}/usergroups/{groupid}/members/{uuid}",
    operationId: "removeUserGroupMember",
  },
  { method: "GET", path: "/users", operationId: "listUsers" },
  { method: "POST", path: "/users", operationId: "addUser" },
  { method: "GET", path: "/users/{userid}", operationId: "getUser" },
  { method: "PATCH", path: "/users/{userid}", operationId: "updateUser" },
  { method: "GET", path: "/users/{userid}/pic?key={APIKEY}", operationId: "getUserProfilePicture" },
  {
    method: "GET",
    path: "/users/{userid}/projectParticipations",
    operationId: "getUserProjectParticipations",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Error payload returned by the API. */
export interface ApiErrorPayload {
  code?: number;
  field?: string;
  message?: string;
}

/** An organization unit. */
export interface OrgUnit {
  id?: number;
  name?: string;
  parentId?: number;
  externalId?: string;
  type?: string;
}

/** Wrapper around a list of organization units. */
export interface OrgUnits {
  orgUnits?: OrgUnit[];
}

/** A project. */
export interface Project {
  id?: number;
  orgId?: number;
  name?: string;
  note?: string;
  designId?: number;
  locale?: string;
  country?: string;
  timezone?: string;
  status?: "ACTIVATED" | "NEW" | "DISABLED";
  userTitle?: string;
  userDescription?: string;
  externalId?: string;
  adminUrl?: string;
  created?: string;
  createdBy?: string;
}

/** A participation of a user in a project. */
export interface Participation {
  id?: number;
  projectId?: number;
  userId?: string;
  activated?: boolean;
  inError?: boolean;
  externalId?: string;
  accessLink?: string;
  activitiesCompleted?: number;
  activitiesTotal?: number;
  expiration?: string;
  errorMessage?: string;
  firstAccess?: string;
  lastAccess?: string;
  firstActivation?: string;
  lastActivation?: string;
  firstMail?: string;
  lastMail?: string;
}

/** A user. */
export interface User {
  id?: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  primaryEmail?: string;
  externalId?: string;
  homeOrg?: number;
  hardLock?: boolean;
  locked?: boolean;
  authorizationPossible?: boolean;
  firstLogin?: string;
  lastLogin?: string;
  prefs?: { locale?: string };
}

/** A user group. */
export interface UserGroup {
  groupId?: number;
  name?: string;
  parent?: number;
  globalId?: number;
  userGroup?: number;
  children?: UserGroup[];
}

/** A global user group. */
export interface GlobalUserGroup {
  id?: number;
  name?: string;
  parent?: number;
  softiId?: string;
  created?: string;
  createdBy?: string;
  updated?: string;
  updatedBy?: string;
}

/** A course design template. */
export interface CourseDesign {
  name?: string;
  description?: string;
  locale?: string;
  enabled?: boolean;
  sticky?: boolean;
  lockedDesign?: boolean;
  softid?: string;
  tags?: string[];
  created?: string;
  createdBy?: string;
  locked?: string;
  lockedBy?: string;
}

/** A project team member. */
export interface ProjectTeamMember {
  userid?: string;
  roles?: { name?: string; roleid?: string };
}

/** Participation information for a user across projects. */
export interface UserParticipationInfo {
  id?: number;
  projectId?: number;
  projectName?: string;
  projectOrgId?: number;
  projectStatus?: "ACTIVATED" | "NEW" | "DISABLED";
  projectThumbnail?: string;
  projectUserTitle?: string;
  activated?: boolean;
  inError?: boolean;
  accessLink?: string;
  activitiesCompleted?: number;
  activitiesTotal?: number;
  expiration?: string;
  errorMessage?: string;
  externalId?: string;
  firstAccess?: string;
  lastAccess?: string;
  firstActivation?: string;
  lastActivation?: string;
  firstMail?: string;
  lastMail?: string;
}

/** A generated one time use login link. */
export interface LoginLink {
  link?: string;
}

/** Id of a created group. */
export interface GroupId {
  groupId?: number;
}

/** Id of a created user. */
export interface UserId {
  uuid?: string;
}

/** Response of a user creation. */
export interface AddUserResponse {
  userId?: string;
}

/** Response of an organization unit creation. */
export interface AddOrganizationUnitResponse {
  ouId?: number;
}

/** Body accepted when adding an organization unit. */
export interface AddOrganizationUnit {
  displayName: string;
  caller?: string;
  clientNumber?: string;
  country?: string;
  externalId?: string;
  parent?: number;
}

/** Body accepted when updating an organization unit. */
export interface UpdateOrganizationUnit {
  caller?: string;
  clientNumber?: string;
  country?: string;
  displayName?: string;
  externalId?: string;
  parent?: number;
}

/** Body accepted when creating a project. */
export interface AddProject {
  name: string;
  designId: number;
  country?: string;
  createdBy?: string;
  locale?: string;
  note?: string;
  timezone?: string;
  userDescription?: string;
  userTitle?: string;
}

/** Body accepted when updating a project. */
export interface UpdateProject {
  name?: string;
  note?: string;
  country?: string;
  locale?: string;
  timezone?: string;
  status?: "ACTIVATED" | "NEW" | "DISABLED";
  userDescription?: string;
  userTitle?: string;
}

/** Body accepted when adding a participant. */
export interface AddParticipant {
  email?: string;
  userid?: string;
  extid?: string;
}

/** Body accepted when adding a user group. */
export interface AddUserGroup {
  name: string;
  parent?: number;
}

/** Body accepted when adding a user group member. */
export interface AddUserGroupMember {
  uuid: string;
}

/** Body accepted when adding or updating a user. */
export interface AddUser {
  primaryEmail?: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  externalId?: string;
  locale?: string;
  hardLock?: boolean;
  homeOrg?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Learnifier server of the OpenAPI document. */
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
}

/** Arguments shared by every SDK call. */
export interface CallArgs {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Options accepted by calls without parameters. */
export interface RequestOptions {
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

const DEFAULT_BASE_URL = "https://learnifier.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\$?\{(\w+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, PathValue>): string {
  return template.replace(PLACEHOLDER, (match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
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
 * Typed client for the Learnifier API.
 *
 * @example
 * const client = new OrchidClient();
 * const orgUnits = await client.listOrgUnits();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(template: string, args: CallArgs = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(template, args.path ?? {});
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(args.query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /coursedesigns` */
  listCourseDesigns(options: RequestOptions = {}): Promise<CourseDesign[]> {
    return this.request<CourseDesign[]>("GET", "/coursedesigns", { signal: options.signal });
  }

  /** `GET /extorgunit` */
  getOrgUnitByExternalId(extid: string, options: RequestOptions = {}): Promise<OrgUnit> {
    return this.request<OrgUnit>("GET", "/extorgunit", {
      query: { extid },
      signal: options.signal,
    });
  }

  /** `GET /extparticipation` */
  getParticipationByExternalId(
    extid: string,
    options: RequestOptions = {}
  ): Promise<Participation> {
    return this.request<Participation>("GET", "/extparticipation", {
      query: { extid },
      signal: options.signal,
    });
  }

  /** `GET /extproject` */
  getProjectByExternalId(extid: string, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("GET", "/extproject", {
      query: { extid },
      signal: options.signal,
    });
  }

  /** `GET /extuser` */
  getUserByExternalId(extid: string, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", "/extuser", { query: { extid }, signal: options.signal });
  }

  /** `GET /globalusergroups` */
  listGlobalUserGroups(options: RequestOptions = {}): Promise<GlobalUserGroup[]> {
    return this.request<GlobalUserGroup[]>("GET", "/globalusergroups", {
      signal: options.signal,
    });
  }

  /** `GET /globalusergroups/{groupid}/members` */
  listGlobalUserGroupMembers(groupid: PathValue, options: RequestOptions = {}): Promise<User[]> {
    return this.request<User[]>("GET", "/globalusergroups/{groupid}/members", {
      path: { groupid },
      signal: options.signal,
    });
  }

  /** `GET /orgunits` */
  listOrgUnits(options: RequestOptions = {}): Promise<OrgUnits> {
    return this.request<OrgUnits>("GET", "/orgunits", { signal: options.signal });
  }

  /** `POST /orgunits` */
  addOrgUnit(
    body: AddOrganizationUnit,
    options: RequestOptions = {}
  ): Promise<AddOrganizationUnitResponse> {
    return this.request<AddOrganizationUnitResponse>("POST", "/orgunits", {
      body,
      signal: options.signal,
    });
  }

  /** `GET /orgunits/{orgid}` */
  getOrgUnit(orgid: PathValue, options: RequestOptions = {}): Promise<OrgUnit> {
    return this.request<OrgUnit>("GET", "/orgunits/{orgid}", {
      path: { orgid },
      signal: options.signal,
    });
  }

  /** `PATCH /orgunits/{orgid}` */
  updateOrgUnit(
    orgid: PathValue,
    body: UpdateOrganizationUnit,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", "/orgunits/{orgid}", {
      path: { orgid },
      body,
      signal: options.signal,
    });
  }

  /** `GET /orgunits/{orgid}/projects` */
  listOrgUnitProjects(orgid: PathValue, options: RequestOptions = {}): Promise<Project[]> {
    return this.request<Project[]>("GET", "/orgunits/{orgid}/projects", {
      path: { orgid },
      signal: options.signal,
    });
  }

  /** `POST /orgunits/{orgid}/projects` */
  createProject(orgid: PathValue, body: AddProject, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("POST", "/orgunits/{orgid}/projects", {
      path: { orgid },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /orgunits/{orgid}/projects/{projectid}` */
  deleteProject(
    orgid: PathValue,
    projectid: PathValue,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", "/orgunits/{orgid}/projects/{projectid}", {
      path: { orgid, projectid },
      signal: options.signal,
    });
  }

  /** `GET /orgunits/{orgid}/projects/{projectid}` */
  getProject(
    orgid: PathValue,
    projectid: PathValue,
    options: RequestOptions = {}
  ): Promise<Project> {
    return this.request<Project>("GET", "/orgunits/{orgid}/projects/{projectid}", {
      path: { orgid, projectid },
      signal: options.signal,
    });
  }

  /** `PATCH /orgunits/{orgid}/projects/{projectid}` */
  updateProject(
    orgid: PathValue,
    projectid: PathValue,
    body: UpdateProject,
    options: RequestOptions = {}
  ): Promise<Project> {
    return this.request<Project>("PATCH", "/orgunits/{orgid}/projects/{projectid}", {
      path: { orgid, projectid },
      body,
      signal: options.signal,
    });
  }

  /** `GET /orgunits/{orgid}/projects/{projectid}/participants` */
  listProjectParticipants(
    orgid: PathValue,
    projectid: PathValue,
    options: RequestOptions = {}
  ): Promise<Participation[]> {
    return this.request<Participation[]>(
      "GET",
      "/orgunits/{orgid}/projects/{projectid}/participants",
      { path: { orgid, projectid }, signal: options.signal }
    );
  }

  /** `POST /orgunits/{orgid}/projects/{projectid}/participants` */
  addParticipant(
    orgid: PathValue,
    projectid: PathValue,
    body: AddParticipant,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      "/orgunits/{orgid}/projects/{projectid}/participants",
      { path: { orgid, projectid }, body, signal: options.signal }
    );
  }

  /** `DELETE /orgunits/{orgid}/projects/{projectid}/participants/${participantId}` */
  deleteParticipant(
    orgid: PathValue,
    projectid: PathValue,
    participantId: PathValue,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/orgunits/{orgid}/projects/{projectid}/participants/${participantId}",
      { path: { orgid, projectid, participantId }, signal: options.signal }
    );
  }

  /** `POST /orgunits/{orgid}/projects/{projectid}/participants/${participantId}/activate` */
  activateParticipant(
    orgid: PathValue,
    projectid: PathValue,
    participantId: PathValue,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      "/orgunits/{orgid}/projects/{projectid}/participants/${participantId}/activate",
      { path: { orgid, projectid, participantId }, signal: options.signal }
    );
  }

  /** `POST /orgunits/{orgid}/projects/{projectid}/participants/${participantId}/loginlink` */
  participantLoginLink(
    orgid: PathValue,
    projectid: PathValue,
    participantId: PathValue,
    options: RequestOptions = {}
  ): Promise<LoginLink> {
    return this.request<LoginLink>(
      "POST",
      "/orgunits/{orgid}/projects/{projectid}/participants/${participantId}/loginlink",
      { path: { orgid, projectid, participantId }, signal: options.signal }
    );
  }

  /** `GET /orgunits/{orgid}/projects/{projectid}/teammembers` */
  listProjectTeamMembers(
    orgid: PathValue,
    projectid: PathValue,
    options: RequestOptions = {}
  ): Promise<ProjectTeamMember[]> {
    return this.request<ProjectTeamMember[]>(
      "GET",
      "/orgunits/{orgid}/projects/{projectid}/teammembers",
      { path: { orgid, projectid }, signal: options.signal }
    );
  }

  /** `GET /orgunits/{orgid}/usergroups` */
  listUserGroups(orgid: PathValue, options: RequestOptions = {}): Promise<UserGroup[]> {
    return this.request<UserGroup[]>("GET", "/orgunits/{orgid}/usergroups", {
      path: { orgid },
      signal: options.signal,
    });
  }

  /** `POST /orgunits/{orgid}/usergroups` */
  createUserGroup(
    orgid: PathValue,
    body: AddUserGroup,
    options: RequestOptions = {}
  ): Promise<GroupId[]> {
    return this.request<GroupId[]>("POST", "/orgunits/{orgid}/usergroups", {
      path: { orgid },
      body,
      signal: options.signal,
    });
  }

  /** `GET /orgunits/{orgid}/usergroups/{groupid}` */
  getUserGroup(
    orgid: PathValue,
    groupid: PathValue,
    options: RequestOptions = {}
  ): Promise<UserGroup> {
    return this.request<UserGroup>("GET", "/orgunits/{orgid}/usergroups/{groupid}", {
      path: { orgid, groupid },
      signal: options.signal,
    });
  }

  /** `GET /orgunits/{orgid}/usergroups/{groupid}/members` */
  listUserGroupMembers(
    orgid: PathValue,
    groupid: PathValue,
    options: RequestOptions = {}
  ): Promise<User[]> {
    return this.request<User[]>("GET", "/orgunits/{orgid}/usergroups/{groupid}/members", {
      path: { orgid, groupid },
      signal: options.signal,
    });
  }

  /** `POST /orgunits/{orgid}/usergroups/{groupid}/members` */
  addUserGroupMember(
    orgid: PathValue,
    groupid: PathValue,
    body: AddUserGroupMember,
    options: RequestOptions = {}
  ): Promise<UserId> {
    return this.request<UserId>("POST", "/orgunits/{orgid}/usergroups/{groupid}/members", {
      path: { orgid, groupid },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /orgunits/{orgid}/usergroups/{groupid}/members/{uuid}` */
  removeUserGroupMember(
    orgid: PathValue,
    groupid: PathValue,
    uuid: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/orgunits/{orgid}/usergroups/{groupid}/members/{uuid}",
      { path: { orgid, groupid, uuid }, signal: options.signal }
    );
  }

  /** `GET /users` */
  listUsers(
    params: { limit?: number; offset?: number } = {},
    options: RequestOptions = {}
  ): Promise<User[]> {
    return this.request<User[]>("GET", "/users", {
      query: { limit: params.limit, offset: params.offset },
      signal: options.signal,
    });
  }

  /** `POST /users` */
  addUser(body: AddUser, options: RequestOptions = {}): Promise<AddUserResponse> {
    return this.request<AddUserResponse>("POST", "/users", { body, signal: options.signal });
  }

  /** `GET /users/{userid}` */
  getUser(userid: PathValue, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", "/users/{userid}", {
      path: { userid },
      signal: options.signal,
    });
  }

  /** `PATCH /users/{userid}` */
  updateUser(userid: PathValue, body: AddUser, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", "/users/{userid}", {
      path: { userid },
      body,
      signal: options.signal,
    });
  }

  /** `GET /users/{userid}/pic?key={APIKEY}` */
  async getUserProfilePicture(
    userid: PathValue,
    apikey: string,
    options: RequestOptions = {}
  ): Promise<Response> {
    const response = await this.send("GET", "/users/{userid}/pic?key={APIKEY}", {
      path: { userid, APIKEY: apikey },
      signal: options.signal,
    });
    if (!response.ok) {
      const text = await response.text();
      throw new ApiError(
        `HTTP ${response.status} for GET /users/{userid}/pic`,
        response.status,
        parseBody(text, false)
      );
    }
    return response;
  }

  /** `GET /users/{userid}/projectParticipations` */
  getUserProjectParticipations(
    userid: PathValue,
    options: RequestOptions = {}
  ): Promise<UserParticipationInfo> {
    return this.request<UserParticipationInfo>("GET", "/users/{userid}/projectParticipations", {
      path: { userid },
      signal: options.signal,
    });
  }

  private async request<T>(method: string, path: string, args: CallArgs): Promise<T> {
    const response = await this.send(method, path, args);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    }
    return parsed as T;
  }

  private async send(method: string, path: string, args: CallArgs): Promise<Response> {
    const url = this.buildUrl(path, args);
    const body = args.body === undefined ? undefined : JSON.stringify(args.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          await response.text();
          await sleep(delay);
          continue;
        }
        return response;
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
