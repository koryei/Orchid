/**
 * Zero-dependency TypeScript SDK for the Amazon Managed Grafana API
 * (grafana, 2020-08-18).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-grafana-2020-08-18-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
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

/** Configuration for {@link GrafanaClient}. */
export interface GrafanaClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class GrafanaApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GrafanaApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://grafana.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A map of tag keys to tag values. */
export type TagMap = Record<string, string>;
/** The unique ID of a workspace, of the form g-0123456789. */
export type WorkspaceId = string;
/** The name of a Grafana API key. */
export type ApiKeyName = string;
/** An enum of license types. */
export type LicenseType = "ENTERPRISE" | "ENTERPRISE_FREE_TRIAL";
/** An enum of Grafana roles. */
export type Role = "ADMIN" | "EDITOR" | "VIEWER";
/** The status of a workspace. */
export type WorkspaceStatus =
  | "ACTIVE"
  | "CREATING"
  | "DELETING"
  | "FAILED"
  | "UPDATING"
  | "UPGRADING"
  | "DELETION_FAILED"
  | "CREATION_FAILED"
  | "UPDATE_FAILED"
  | "UPGRADE_FAILED"
  | "LICENSE_REMOVAL_FAILED"
  | "VERSION_UPDATING"
  | "VERSION_UPDATE_FAILED";
/** An enum of update actions. */
export type UpdateAction = "ADD" | "REVOKE";
/** An enum of user types. */
export type UserType = "SSO_USER" | "SSO_GROUP";

/** A structure that specifies one user or group in the workspace. */
export interface User {
  id: string;
  type: UserType;
}

/** One role permission update instruction. */
export interface UpdateInstruction {
  action: UpdateAction;
  role: Role;
  users: User[];
}

/** A structure containing the identity of one user or group and their role. */
export interface PermissionEntry {
  role: Role;
  user: User;
}

/** A structure containing information about one error from UpdatePermissions. */
export interface UpdateError {
  causedBy: UpdateInstruction;
  code: number;
  message: string;
}

/** A structure containing information about an Amazon Managed Grafana workspace. */
export interface WorkspaceDescription extends JsonObject {
  id: WorkspaceId;
  status: WorkspaceStatus;
  endpoint: string;
  grafanaVersion: string;
  created: string;
  modified: string;
  authentication: JsonObject;
  dataSources: string[];
  name?: string;
  description?: string;
  tags?: TagMap;
}

/** A structure that contains some information about one workspace. */
export interface WorkspaceSummary extends JsonObject {
  id: WorkspaceId;
  status: WorkspaceStatus;
  endpoint: string;
  grafanaVersion: string;
  created: string;
  modified: string;
  authentication: JsonObject;
  name?: string;
  description?: string;
  tags?: TagMap;
}

/** Body of CreateWorkspace. */
export interface CreateWorkspaceRequest extends JsonObject {
  accountAccessType: "CURRENT_ACCOUNT" | "ORGANIZATION";
  authenticationProviders: Array<"AWS_SSO" | "SAML">;
  permissionType: "CUSTOMER_MANAGED" | "SERVICE_MANAGED";
}

/** Body of UpdateWorkspace. */
export interface UpdateWorkspaceRequest extends JsonObject {
  accountAccessType?: "CURRENT_ACCOUNT" | "ORGANIZATION";
  permissionType?: "CUSTOMER_MANAGED" | "SERVICE_MANAGED";
}

/** Body of CreateWorkspaceApiKey. */
export interface CreateWorkspaceApiKeyRequest extends JsonObject {
  keyName: ApiKeyName;
  keyRole: string;
  secondsToLive: number;
}

/** Body of UpdateWorkspaceAuthentication. */
export interface UpdateWorkspaceAuthenticationRequest extends JsonObject {
  authenticationProviders: Array<"AWS_SSO" | "SAML">;
}

/** Body of UpdateWorkspaceConfiguration. */
export interface UpdateWorkspaceConfigurationRequest extends JsonObject {
  configuration: string;
  grafanaVersion?: string;
}

/** Body of UpdatePermissions. */
export interface UpdatePermissionsRequest extends JsonObject {
  updateInstructionBatch: UpdateInstruction[];
}

/** Body of TagResource. */
export interface TagResourceRequest extends JsonObject {
  tags: TagMap;
}

/** Query parameters of ListWorkspaces. */
export interface ListWorkspacesQuery {
  maxResults?: number;
  nextToken?: string;
}

/** Query parameters of ListVersions. */
export interface ListVersionsQuery {
  maxResults?: number;
  nextToken?: string;
  workspaceId?: string;
}

/** Query parameters of ListPermissions. */
export interface ListPermissionsQuery {
  groupId?: string;
  maxResults?: number;
  nextToken?: string;
  userId?: string;
  userType?: "SSO_USER" | "SSO_GROUP";
}

/** Query parameters of UntagResource. */
export interface UntagResourceQuery {
  tagKeys: readonly string[];
}

/** Response of the license operations. */
export interface AssociateLicenseResponse extends JsonObject {
  workspace: WorkspaceDescription;
}

/** Response of DeleteWorkspace. */
export interface DeleteWorkspaceResponse extends JsonObject {
  workspace: WorkspaceDescription;
}

/** Response of DescribeWorkspace. */
export interface DescribeWorkspaceResponse extends JsonObject {
  workspace: WorkspaceDescription;
}

/** Response of CreateWorkspace. */
export interface CreateWorkspaceResponse extends JsonObject {
  workspace: WorkspaceDescription;
}

/** Response of UpdateWorkspace. */
export interface UpdateWorkspaceResponse extends JsonObject {
  workspace: WorkspaceDescription;
}

/** Response of CreateWorkspaceApiKey. */
export interface CreateWorkspaceApiKeyResponse extends JsonObject {
  key: string;
  keyName: ApiKeyName;
  workspaceId: WorkspaceId;
}

/** Response of DeleteWorkspaceApiKey. */
export interface DeleteWorkspaceApiKeyResponse extends JsonObject {
  keyName: ApiKeyName;
  workspaceId: WorkspaceId;
}

/** Response of ListWorkspaces. */
export interface ListWorkspacesResponse extends JsonObject {
  workspaces: WorkspaceSummary[];
  nextToken?: string;
}

/** Response of ListVersions. */
export interface ListVersionsResponse extends JsonObject {
  grafanaVersions?: string[];
  nextToken?: string;
}

/** Response of ListPermissions. */
export interface ListPermissionsResponse extends JsonObject {
  permissions: PermissionEntry[];
  nextToken?: string;
}

/** Response of UpdatePermissions. */
export interface UpdatePermissionsResponse extends JsonObject {
  errors: UpdateError[];
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

/** Response of the tag write operations, which have an empty body. */
export type EmptyResponse = JsonObject | undefined;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/workspaces/{workspaceId}/licenses/{licenseType}",
    operationId: "AssociateLicense",
  },
  {
    method: "DELETE",
    path: "/workspaces/{workspaceId}/licenses/{licenseType}",
    operationId: "DisassociateLicense",
  },
  { method: "POST", path: "/workspaces", operationId: "CreateWorkspace" },
  { method: "GET", path: "/workspaces", operationId: "ListWorkspaces" },
  {
    method: "POST",
    path: "/workspaces/{workspaceId}/apikeys",
    operationId: "CreateWorkspaceApiKey",
  },
  { method: "DELETE", path: "/workspaces/{workspaceId}", operationId: "DeleteWorkspace" },
  { method: "GET", path: "/workspaces/{workspaceId}", operationId: "DescribeWorkspace" },
  { method: "PUT", path: "/workspaces/{workspaceId}", operationId: "UpdateWorkspace" },
  {
    method: "DELETE",
    path: "/workspaces/{workspaceId}/apikeys/{keyName}",
    operationId: "DeleteWorkspaceApiKey",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceId}/authentication",
    operationId: "DescribeWorkspaceAuthentication",
  },
  {
    method: "POST",
    path: "/workspaces/{workspaceId}/authentication",
    operationId: "UpdateWorkspaceAuthentication",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceId}/configuration",
    operationId: "DescribeWorkspaceConfiguration",
  },
  {
    method: "PUT",
    path: "/workspaces/{workspaceId}/configuration",
    operationId: "UpdateWorkspaceConfiguration",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceId}/permissions",
    operationId: "ListPermissions",
  },
  {
    method: "PATCH",
    path: "/workspaces/{workspaceId}/permissions",
    operationId: "UpdatePermissions",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "GET", path: "/versions", operationId: "ListVersions" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Encodes a single path segment so it can never escape its slot. */
function segment(value: string): string {
  return encodeURIComponent(value);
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
 * Client for the Amazon Managed Grafana API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class GrafanaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GrafanaClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://grafana.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `AMG.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new GrafanaApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof GrafanaApiError) {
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

  /** Assigns a Grafana Enterprise license to a workspace. */
  associateLicense(
    workspaceId: WorkspaceId,
    licenseType: LicenseType,
    options?: RequestOptions
  ): Promise<AssociateLicenseResponse> {
    return this.request<AssociateLicenseResponse>(
      "AssociateLicense",
      "POST",
      `/workspaces/${segment(workspaceId)}/licenses/${segment(licenseType)}`,
      undefined,
      options
    );
  }

  /** Removes the Grafana Enterprise license from a workspace. */
  disassociateLicense(
    workspaceId: WorkspaceId,
    licenseType: LicenseType,
    options?: RequestOptions
  ): Promise<AssociateLicenseResponse> {
    return this.request<AssociateLicenseResponse>(
      "DisassociateLicense",
      "DELETE",
      `/workspaces/${segment(workspaceId)}/licenses/${segment(licenseType)}`,
      undefined,
      options
    );
  }

  /** Creates a workspace. */
  createWorkspace(
    body: CreateWorkspaceRequest,
    options?: RequestOptions
  ): Promise<CreateWorkspaceResponse> {
    return this.request<CreateWorkspaceResponse>("CreateWorkspace", "POST", "/workspaces", body, options);
  }

  /** Lists the workspaces in the account. */
  listWorkspaces(
    query: ListWorkspacesQuery = {},
    options?: RequestOptions
  ): Promise<ListWorkspacesResponse> {
    const path = appendQuery("/workspaces", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<ListWorkspacesResponse>("ListWorkspaces", "GET", path, undefined, options);
  }

  /** Creates a Grafana API key for the workspace. */
  createWorkspaceApiKey(
    workspaceId: WorkspaceId,
    body: CreateWorkspaceApiKeyRequest,
    options?: RequestOptions
  ): Promise<CreateWorkspaceApiKeyResponse> {
    return this.request<CreateWorkspaceApiKeyResponse>(
      "CreateWorkspaceApiKey",
      "POST",
      `/workspaces/${segment(workspaceId)}/apikeys`,
      body,
      options
    );
  }

  /** Deletes a workspace. */
  deleteWorkspace(
    workspaceId: WorkspaceId,
    options?: RequestOptions
  ): Promise<DeleteWorkspaceResponse> {
    return this.request<DeleteWorkspaceResponse>(
      "DeleteWorkspace",
      "DELETE",
      `/workspaces/${segment(workspaceId)}`,
      undefined,
      options
    );
  }

  /** Displays information about one workspace. */
  describeWorkspace(
    workspaceId: WorkspaceId,
    options?: RequestOptions
  ): Promise<DescribeWorkspaceResponse> {
    return this.request<DescribeWorkspaceResponse>(
      "DescribeWorkspace",
      "GET",
      `/workspaces/${segment(workspaceId)}`,
      undefined,
      options
    );
  }

  /** Modifies an existing workspace. */
  updateWorkspace(
    workspaceId: WorkspaceId,
    body: UpdateWorkspaceRequest,
    options?: RequestOptions
  ): Promise<UpdateWorkspaceResponse> {
    return this.request<UpdateWorkspaceResponse>(
      "UpdateWorkspace",
      "PUT",
      `/workspaces/${segment(workspaceId)}`,
      body,
      options
    );
  }

  /** Deletes a Grafana API key for the workspace. */
  deleteWorkspaceApiKey(
    workspaceId: WorkspaceId,
    keyName: ApiKeyName,
    options?: RequestOptions
  ): Promise<DeleteWorkspaceApiKeyResponse> {
    return this.request<DeleteWorkspaceApiKeyResponse>(
      "DeleteWorkspaceApiKey",
      "DELETE",
      `/workspaces/${segment(workspaceId)}/apikeys/${segment(keyName)}`,
      undefined,
      options
    );
  }

  /** Displays the authentication methods used in one workspace. */
  describeWorkspaceAuthentication(
    workspaceId: WorkspaceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeWorkspaceAuthentication",
      "GET",
      `/workspaces/${segment(workspaceId)}/authentication`,
      undefined,
      options
    );
  }

  /** Defines the identity provider that this workspace authenticates users from. */
  updateWorkspaceAuthentication(
    workspaceId: WorkspaceId,
    body: UpdateWorkspaceAuthenticationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateWorkspaceAuthentication",
      "POST",
      `/workspaces/${segment(workspaceId)}/authentication`,
      body,
      options
    );
  }

  /** Gets the current configuration string for the given workspace. */
  describeWorkspaceConfiguration(
    workspaceId: WorkspaceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeWorkspaceConfiguration",
      "GET",
      `/workspaces/${segment(workspaceId)}/configuration`,
      undefined,
      options
    );
  }

  /** Updates the configuration string for the given workspace. */
  updateWorkspaceConfiguration(
    workspaceId: WorkspaceId,
    body: UpdateWorkspaceConfigurationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateWorkspaceConfiguration",
      "PUT",
      `/workspaces/${segment(workspaceId)}/configuration`,
      body,
      options
    );
  }

  /** Lists the users and groups who have the Admin and Editor roles in this workspace. */
  listPermissions(
    workspaceId: WorkspaceId,
    query: ListPermissionsQuery = {},
    options?: RequestOptions
  ): Promise<ListPermissionsResponse> {
    const path = appendQuery(`/workspaces/${segment(workspaceId)}/permissions`, {
      groupId: query.groupId,
      maxResults: query.maxResults,
      nextToken: query.nextToken,
      userId: query.userId,
      userType: query.userType,
    });
    return this.request<ListPermissionsResponse>(
      "ListPermissions",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Updates which users in a workspace have the Admin or Editor roles. */
  updatePermissions(
    workspaceId: WorkspaceId,
    body: UpdatePermissionsRequest,
    options?: RequestOptions
  ): Promise<UpdatePermissionsResponse> {
    return this.request<UpdatePermissionsResponse>(
      "UpdatePermissions",
      "PATCH",
      `/workspaces/${segment(workspaceId)}/permissions`,
      body,
      options
    );
  }

  /** Returns the tags associated with the resource. */
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      `/tags/${segment(resourceArn)}`,
      undefined,
      options
    );
  }

  /** Associates tags with an Amazon Managed Grafana resource. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "TagResource",
      "POST",
      `/tags/${segment(resourceArn)}`,
      body,
      options
    );
  }

  /** Lists available versions of Grafana. */
  listVersions(
    query: ListVersionsQuery = {},
    options?: RequestOptions
  ): Promise<ListVersionsResponse> {
    const path = appendQuery("/versions", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
      "workspace-id": query.workspaceId,
    });
    return this.request<ListVersionsResponse>("ListVersions", "GET", path, undefined, options);
  }

  /** Removes the association of the tag with the resource. */
  untagResource(
    resourceArn: string,
    query: UntagResourceQuery,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const path = appendQuery(`/tags/${segment(resourceArn)}`, { tagKeys: query.tagKeys });
    return this.request<EmptyResponse>("UntagResource", "DELETE", path, undefined, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: GrafanaClientConfig = {}): GrafanaClient {
  return new GrafanaClient(config);
}
