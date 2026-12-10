/**
 * Zero-dependency TypeScript SDK for AWS CodeStar
 * (`apisguru-apis-amazonaws.com-codestar-2017-04-19-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * CodeStar speaks the AWS JSON 1.1 protocol: every operation is a `POST` to
 * the API root carrying an `X-Amz-Target: CodeStar_20170419.<Operation>` header.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Prefix used by the AWS JSON 1.1 protocol `X-Amz-Target` header. */
export const TARGET_PREFIX = "CodeStar_20170419";

function endpoint(operationId: string): EndpointSpec {
  return {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
    operationId,
  };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("AssociateTeamMember"),
  endpoint("CreateProject"),
  endpoint("CreateUserProfile"),
  endpoint("DeleteProject"),
  endpoint("DeleteUserProfile"),
  endpoint("DescribeProject"),
  endpoint("DescribeUserProfile"),
  endpoint("DisassociateTeamMember"),
  endpoint("ListProjects"),
  endpoint("ListResources"),
  endpoint("ListTagsForProject"),
  endpoint("ListTeamMembers"),
  endpoint("ListUserProfiles"),
  endpoint("TagProject"),
  endpoint("UntagProject"),
  endpoint("UpdateProject"),
  endpoint("UpdateTeamMember"),
  endpoint("UpdateUserProfile"),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Tag map used across project operations. */
export type Tags = Record<string, string>;

/** Pagination token returned by list operations. */
export type PaginationToken = string;

/** CodeStar project identifier (`^[a-z][a-z0-9-]+$`, 2-15 chars). */
export type ProjectId = string;

/** IAM user ARN. */
export type UserArn = string;

/** Project role (`Owner`, `Viewer` or `Contributor`). */
export type ProjectRole = "Owner" | "Viewer" | "Contributor";

/** Metadata for one project. */
export interface ProjectSummary {
  readonly projectId?: ProjectId;
  readonly projectArn?: string;
}

/** One resource attached to a project. */
export interface Resource {
  readonly id: string;
}

/** One team member of a project. */
export interface TeamMember {
  readonly userArn: UserArn;
  readonly projectRole: ProjectRole;
  readonly remoteAccessAllowed?: boolean;
}

/** Summary of a CodeStar user profile. */
export interface UserProfileSummary {
  readonly userArn?: UserArn;
  readonly displayName?: string;
  readonly emailAddress?: string;
  readonly sshPublicKey?: string;
}

/** Creation or deletion status of a project. */
export interface ProjectStatus {
  readonly state: string;
  readonly reason?: string;
}

/** Amazon S3 object location. */
export interface S3Location {
  readonly bucketName?: string;
  readonly bucketKey?: string;
}

/** Source location of the code uploaded during project creation. */
export interface CodeSource {
  readonly s3: S3Location;
}

/** AWS CodeCommit repository destination. */
export interface CodeCommitCodeDestination {
  readonly name: string;
}

/** GitHub repository destination. */
export interface GitHubCodeDestination {
  readonly name: string;
  readonly type: string;
  readonly owner: string;
  readonly privateRepository: boolean;
  readonly issuesEnabled: boolean;
  readonly token: string;
  readonly description?: string;
}

/** Repository destination created for the project. */
export interface CodeDestination {
  readonly codeCommit?: CodeCommitCodeDestination;
  readonly gitHub?: GitHubCodeDestination;
}

/** One source/destination pair for project code. */
export interface Code {
  readonly source: CodeSource;
  readonly destination: CodeDestination;
}

/** Amazon S3 location of the toolchain template. */
export interface ToolchainSource {
  readonly s3: S3Location;
}

/** Toolchain template submitted with a project request. */
export interface Toolchain {
  readonly source: ToolchainSource;
  readonly roleArn?: string;
  readonly stackParameters?: Record<string, string>;
}

/** Request body of `AssociateTeamMember`. */
export interface AssociateTeamMemberRequest {
  readonly projectId: ProjectId;
  readonly userArn: UserArn;
  readonly projectRole: ProjectRole;
  readonly clientRequestToken?: string;
  readonly remoteAccessAllowed?: boolean;
}

/** Response of `AssociateTeamMember`. */
export interface AssociateTeamMemberResult {
  readonly clientRequestToken?: string;
}

/** Request body of `CreateProject`. */
export interface CreateProjectRequest {
  readonly name: string;
  readonly id: ProjectId;
  readonly description?: string;
  readonly clientRequestToken?: string;
  readonly sourceCode?: readonly Code[];
  readonly toolchain?: Toolchain;
  readonly tags?: Tags;
}

/** Response of `CreateProject`. */
export interface CreateProjectResult {
  readonly id: ProjectId;
  readonly arn: string;
  readonly clientRequestToken?: string;
  readonly projectTemplateId?: string;
}

/** Request body of `CreateUserProfile`. */
export interface CreateUserProfileRequest {
  readonly userArn: UserArn;
  readonly displayName: string;
  readonly emailAddress: string;
  readonly sshPublicKey?: string;
}

/** Response of `CreateUserProfile`. */
export interface CreateUserProfileResult {
  readonly userArn: UserArn;
  readonly displayName?: string;
  readonly emailAddress?: string;
  readonly sshPublicKey?: string;
  readonly createdTimestamp?: string;
  readonly lastModifiedTimestamp?: string;
}

/** Request body of `DeleteProject`. */
export interface DeleteProjectRequest {
  readonly id: ProjectId;
  readonly clientRequestToken?: string;
  readonly deleteStack?: boolean;
}

/** Response of `DeleteProject`. */
export interface DeleteProjectResult {
  readonly stackId?: string;
  readonly projectArn?: string;
}

/** Request body of `DeleteUserProfile`. */
export interface DeleteUserProfileRequest {
  readonly userArn: UserArn;
}

/** Response of `DeleteUserProfile`. */
export interface DeleteUserProfileResult {
  readonly userArn: UserArn;
}

/** Request body of `DescribeProject`. */
export interface DescribeProjectRequest {
  readonly id: ProjectId;
}

/** Response of `DescribeProject`. */
export interface DescribeProjectResult {
  readonly name?: string;
  readonly id?: ProjectId;
  readonly arn?: string;
  readonly description?: string;
  readonly clientRequestToken?: string;
  readonly createdTimeStamp?: string;
  readonly stackId?: string;
  readonly projectTemplateId?: string;
  readonly status?: ProjectStatus;
}

/** Request body of `DescribeUserProfile`. */
export interface DescribeUserProfileRequest {
  readonly userArn: UserArn;
}

/** Response of `DescribeUserProfile`. */
export interface DescribeUserProfileResult {
  readonly userArn: UserArn;
  readonly createdTimestamp: string;
  readonly lastModifiedTimestamp: string;
  readonly displayName?: string;
  readonly emailAddress?: string;
  readonly sshPublicKey?: string;
}

/** Request body of `DisassociateTeamMember`. */
export interface DisassociateTeamMemberRequest {
  readonly projectId: ProjectId;
  readonly userArn: UserArn;
}

/** Response of `DisassociateTeamMember` (empty object). */
export type DisassociateTeamMemberResult = Record<string, never>;

/** Request body of `ListProjects`. */
export interface ListProjectsRequest {
  readonly nextToken?: PaginationToken;
  readonly maxResults?: number;
}

/** Response of `ListProjects`. */
export interface ListProjectsResult {
  readonly projects: readonly ProjectSummary[];
  readonly nextToken?: PaginationToken;
}

/** Request body of `ListResources`. */
export interface ListResourcesRequest {
  readonly projectId: ProjectId;
  readonly nextToken?: PaginationToken;
  readonly maxResults?: number;
}

/** Response of `ListResources`. */
export interface ListResourcesResult {
  readonly resources?: readonly Resource[];
  readonly nextToken?: PaginationToken;
}

/** Request body of `ListTagsForProject`. */
export interface ListTagsForProjectRequest {
  readonly id: ProjectId;
  readonly nextToken?: PaginationToken;
  readonly maxResults?: number;
}

/** Response of `ListTagsForProject`. */
export interface ListTagsForProjectResult {
  readonly tags?: Tags;
  readonly nextToken?: PaginationToken;
}

/** Request body of `ListTeamMembers`. */
export interface ListTeamMembersRequest {
  readonly projectId: ProjectId;
  readonly nextToken?: PaginationToken;
  readonly maxResults?: number;
}

/** Response of `ListTeamMembers`. */
export interface ListTeamMembersResult {
  readonly teamMembers: readonly TeamMember[];
  readonly nextToken?: PaginationToken;
}

/** Request body of `ListUserProfiles`. */
export interface ListUserProfilesRequest {
  readonly nextToken?: PaginationToken;
  readonly maxResults?: number;
}

/** Response of `ListUserProfiles`. */
export interface ListUserProfilesResult {
  readonly userProfiles: readonly UserProfileSummary[];
  readonly nextToken?: PaginationToken;
}

/** Request body of `TagProject`. */
export interface TagProjectRequest {
  readonly id: ProjectId;
  readonly tags: Tags;
}

/** Response of `TagProject`. */
export interface TagProjectResult {
  readonly tags?: Tags;
}

/** Request body of `UntagProject`. */
export interface UntagProjectRequest {
  readonly id: ProjectId;
  readonly tags: readonly string[];
}

/** Response of `UntagProject` (empty object). */
export type UntagProjectResult = Record<string, never>;

/** Request body of `UpdateProject`. */
export interface UpdateProjectRequest {
  readonly id: ProjectId;
  readonly name?: string;
  readonly description?: string;
}

/** Response of `UpdateProject` (empty object). */
export type UpdateProjectResult = Record<string, never>;

/** Request body of `UpdateTeamMember`. */
export interface UpdateTeamMemberRequest {
  readonly projectId: ProjectId;
  readonly userArn: UserArn;
  readonly projectRole?: ProjectRole;
  readonly remoteAccessAllowed?: boolean;
}

/** Response of `UpdateTeamMember`. */
export interface UpdateTeamMemberResult {
  readonly userArn?: UserArn;
  readonly projectRole?: ProjectRole;
  readonly remoteAccessAllowed?: boolean;
}

/** Request body of `UpdateUserProfile`. */
export interface UpdateUserProfileRequest {
  readonly userArn: UserArn;
  readonly displayName?: string;
  readonly emailAddress?: string;
  readonly sshPublicKey?: string;
}

/** Response of `UpdateUserProfile`. */
export interface UpdateUserProfileResult {
  readonly userArn: UserArn;
  readonly displayName?: string;
  readonly emailAddress?: string;
  readonly sshPublicKey?: string;
  readonly createdTimestamp?: string;
  readonly lastModifiedTimestamp?: string;
}

/** Per-call options shared by every operation. */
export interface RequestOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}

/** Alias kept for symmetry with generated SDKs. */
export type CallOptions = RequestOptions;

/** Constructor options for {@link CodeStarClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://codestar.{region}.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

interface RequestInit_2 {
  readonly pathParams?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_RESULTS_LIMIT = 100;

function defaultBaseUrl(region: string): string {
  return `https://codestar.${region}.amazonaws.com`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: PathParam): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

function requireString(value: string | undefined, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError(`${field} is required`);
  }
  return value;
}

function assertProjectId(projectId: string): void {
  if (projectId.length < 2 || projectId.length > 15) {
    throw new RangeError("projectId must be 2-15 characters");
  }
  if (!/^[a-z][a-z0-9-]+$/.test(projectId)) {
    throw new TypeError("projectId must match ^[a-z][a-z0-9-]+$");
  }
}

function assertUserArn(userArn: string): void {
  if (userArn.length < 32 || userArn.length > 95) {
    throw new RangeError("userArn must be 32-95 characters");
  }
  if (!userArn.startsWith("arn:aws:iam::") || !userArn.includes(":user")) {
    throw new TypeError("userArn must be an IAM user ARN");
  }
}

function assertMaxResults(maxResults: number | undefined): void {
  if (maxResults === undefined) {
    return;
  }
  if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > MAX_RESULTS_LIMIT) {
    throw new RangeError(`maxResults must be an integer between 1 and ${MAX_RESULTS_LIMIT}`);
  }
}

function assertRole(role: string | undefined): void {
  if (role === undefined) {
    return;
  }
  if (role !== "Owner" && role !== "Viewer" && role !== "Contributor") {
    throw new TypeError("projectRole must be Owner, Viewer or Contributor");
  }
}

/**
 * Typed client for AWS CodeStar (AWS JSON 1.1 protocol).
 *
 * @example
 * const client = new CodeStarClient({ region: "eu-west-1" });
 * const page = await client.listProjects({ maxResults: 10 });
 */
export class CodeStarClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * AWS JSON protocol paths look like `/#X-Amz-Target=<target>`; everything
   * after `#` documents the `X-Amz-Target` header, so the request URL itself
   * is the API root.
   */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    if (/[\r\n]/.test(pathTemplate)) {
      throw new Error("Invalid CRLF sequence in path template");
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const hashIndex = pathTemplate.indexOf("#");
    const plainPath = hashIndex >= 0 ? pathTemplate.slice(0, hashIndex) : pathTemplate;
    const fragment = hashIndex >= 0 ? pathTemplate.slice(hashIndex) : "";
    const resolved = plainPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.length === 0 ? "/" : resolved;
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}${fragment}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.AssociateTeamMember`. */
  async associateTeamMember(
    request: AssociateTeamMemberRequest,
    options: RequestOptions = {}
  ): Promise<AssociateTeamMemberResult> {
    assertProjectId(request.projectId);
    assertUserArn(request.userArn);
    requireString(request.projectRole, "projectRole");
    assertRole(request.projectRole);
    return this.call<AssociateTeamMemberResult>("AssociateTeamMember", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.CreateProject`. */
  async createProject(
    request: CreateProjectRequest,
    options: RequestOptions = {}
  ): Promise<CreateProjectResult> {
    requireString(request.name, "name");
    assertProjectId(request.id);
    return this.call<CreateProjectResult>("CreateProject", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.CreateUserProfile`. */
  async createUserProfile(
    request: CreateUserProfileRequest,
    options: RequestOptions = {}
  ): Promise<CreateUserProfileResult> {
    assertUserArn(request.userArn);
    requireString(request.displayName, "displayName");
    requireString(request.emailAddress, "emailAddress");
    return this.call<CreateUserProfileResult>("CreateUserProfile", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.DeleteProject`. */
  async deleteProject(
    request: DeleteProjectRequest,
    options: RequestOptions = {}
  ): Promise<DeleteProjectResult> {
    assertProjectId(request.id);
    return this.call<DeleteProjectResult>("DeleteProject", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.DeleteUserProfile`. */
  async deleteUserProfile(
    request: DeleteUserProfileRequest,
    options: RequestOptions = {}
  ): Promise<DeleteUserProfileResult> {
    assertUserArn(request.userArn);
    return this.call<DeleteUserProfileResult>("DeleteUserProfile", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.DescribeProject`. */
  async describeProject(
    request: DescribeProjectRequest,
    options: RequestOptions = {}
  ): Promise<DescribeProjectResult> {
    assertProjectId(request.id);
    return this.call<DescribeProjectResult>("DescribeProject", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.DescribeUserProfile`. */
  async describeUserProfile(
    request: DescribeUserProfileRequest,
    options: RequestOptions = {}
  ): Promise<DescribeUserProfileResult> {
    assertUserArn(request.userArn);
    return this.call<DescribeUserProfileResult>("DescribeUserProfile", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.DisassociateTeamMember`. */
  async disassociateTeamMember(
    request: DisassociateTeamMemberRequest,
    options: RequestOptions = {}
  ): Promise<DisassociateTeamMemberResult> {
    assertProjectId(request.projectId);
    assertUserArn(request.userArn);
    return this.call<DisassociateTeamMemberResult>("DisassociateTeamMember", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.ListProjects`. */
  async listProjects(
    request: ListProjectsRequest = {},
    options: RequestOptions = {}
  ): Promise<ListProjectsResult> {
    assertMaxResults(request.maxResults);
    return this.call<ListProjectsResult>("ListProjects", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.ListResources`. */
  async listResources(
    request: ListResourcesRequest,
    options: RequestOptions = {}
  ): Promise<ListResourcesResult> {
    assertProjectId(request.projectId);
    assertMaxResults(request.maxResults);
    return this.call<ListResourcesResult>("ListResources", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.ListTagsForProject`. */
  async listTagsForProject(
    request: ListTagsForProjectRequest,
    options: RequestOptions = {}
  ): Promise<ListTagsForProjectResult> {
    assertProjectId(request.id);
    assertMaxResults(request.maxResults);
    return this.call<ListTagsForProjectResult>("ListTagsForProject", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.ListTeamMembers`. */
  async listTeamMembers(
    request: ListTeamMembersRequest,
    options: RequestOptions = {}
  ): Promise<ListTeamMembersResult> {
    assertProjectId(request.projectId);
    assertMaxResults(request.maxResults);
    return this.call<ListTeamMembersResult>("ListTeamMembers", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.ListUserProfiles`. */
  async listUserProfiles(
    request: ListUserProfilesRequest = {},
    options: RequestOptions = {}
  ): Promise<ListUserProfilesResult> {
    assertMaxResults(request.maxResults);
    return this.call<ListUserProfilesResult>("ListUserProfiles", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.TagProject`. */
  async tagProject(
    request: TagProjectRequest,
    options: RequestOptions = {}
  ): Promise<TagProjectResult> {
    assertProjectId(request.id);
    if (Object.keys(request.tags ?? {}).length === 0) {
      throw new TypeError("tags must contain at least one entry");
    }
    return this.call<TagProjectResult>("TagProject", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.UntagProject`. */
  async untagProject(
    request: UntagProjectRequest,
    options: RequestOptions = {}
  ): Promise<UntagProjectResult> {
    assertProjectId(request.id);
    if (request.tags.length === 0) {
      throw new TypeError("tags must contain at least one key");
    }
    return this.call<UntagProjectResult>("UntagProject", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.UpdateProject`. */
  async updateProject(
    request: UpdateProjectRequest,
    options: RequestOptions = {}
  ): Promise<UpdateProjectResult> {
    assertProjectId(request.id);
    return this.call<UpdateProjectResult>("UpdateProject", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.UpdateTeamMember`. */
  async updateTeamMember(
    request: UpdateTeamMemberRequest,
    options: RequestOptions = {}
  ): Promise<UpdateTeamMemberResult> {
    assertProjectId(request.projectId);
    assertUserArn(request.userArn);
    assertRole(request.projectRole);
    return this.call<UpdateTeamMemberResult>("UpdateTeamMember", request, options);
  }

  /** `POST /#X-Amz-Target=CodeStar_20170419.UpdateUserProfile`. */
  async updateUserProfile(
    request: UpdateUserProfileRequest,
    options: RequestOptions = {}
  ): Promise<UpdateUserProfileResult> {
    assertUserArn(request.userArn);
    return this.call<UpdateUserProfileResult>("UpdateUserProfile", request, options);
  }

  private call<T>(operationId: string, body: unknown, options: RequestOptions): Promise<T> {
    return this.request<T>(operationId, `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`, {
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  private async request<T>(operationId: string, path: string, init: RequestInit_2 = {}): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(init.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: "POST",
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
        throw new ApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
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
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CodeStarClient(options)`. */
export function createClient(options: ClientOptions = {}): CodeStarClient {
  return new CodeStarClient(options);
}
