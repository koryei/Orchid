/**
 * Zero-dependency TypeScript SDK for the AWS Cloud9 API (2017-09-23).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Cloud9 speaks the AWS JSON 1.1 protocol: every operation is
 * a JSON POST whose `X-Amz-Target` header selects the action, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-cloud9-2017-09-23-openapi.json`.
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

/** Configuration for {@link Cloud9Client}. */
export interface Cloud9ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class Cloud9ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "Cloud9ApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://cloud9.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "AWSCloud9WorkspaceManagementService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of a Cloud9 environment, e.g. `8d9967e2f0624182b74e7690ad69ebEX`. */
export type EnvironmentId = string;
/** Name of a Cloud9 environment. */
export type EnvironmentName = string;
/** Description of a Cloud9 environment. */
export type EnvironmentDescription = string;
/** Amazon Resource Name identifying an IAM user, role or federated user. */
export type UserArn = string;
/** Amazon Resource Name of a Cloud9 environment. */
export type EnvironmentArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum page size accepted by the paged operations. */
export type MaxResults = number;
/** Permission level granted to an environment member. */
export type MemberPermissions = "read-write" | "read-only";
/** Permission level reported for an environment member. */
export type Permissions = "owner" | "read-write" | "read-only";
/** Connection type used to reach an Amazon EC2 environment. */
export type ConnectionType = "CONNECT_SSH" | "CONNECT_SSM";
/** Status of an environment. */
export type EnvironmentStatus =
  | "error"
  | "creating"
  | "connecting"
  | "ready"
  | "stopping"
  | "stopped"
  | "deleting";
/** Type of an environment. */
export type EnvironmentType = "ssh" | "ec2";
/** Lifecycle state of an environment. */
export type EnvironmentLifecycleStatus =
  | "CREATING"
  | "CREATED"
  | "CREATE_FAILED"
  | "DELETING"
  | "DELETE_FAILED";
/** Status of AWS managed temporary credentials for an environment. */
export type ManagedCredentialsStatus =
  | "ENABLED_ON_CREATE"
  | "ENABLED_BY_OWNER"
  | "DISABLED_BY_DEFAULT"
  | "DISABLED_BY_OWNER"
  | "DISABLED_BY_COLLABORATOR"
  | "PENDING_REMOVAL_BY_COLLABORATOR"
  | "PENDING_START_REMOVAL_BY_COLLABORATOR"
  | "PENDING_REMOVAL_BY_OWNER"
  | "PENDING_START_REMOVAL_BY_OWNER"
  | "FAILED_REMOVAL_BY_COLLABORATOR"
  | "FAILED_REMOVAL_BY_OWNER";
/** Whether managed temporary credentials are turned on or off. */
export type ManagedCredentialsAction = "ENABLE" | "DISABLE";

/** Metadata attached to a Cloud9 environment. */
export interface Tag {
  Key: string;
  Value: string;
}

/** Information about an environment member. */
export interface EnvironmentMember {
  permissions: Permissions;
  userId: string;
  userArn: UserArn;
  environmentId: EnvironmentId;
  lastAccess?: string;
}

/** Lifecycle information about an environment. */
export interface EnvironmentLifecycle {
  status?: EnvironmentLifecycleStatus;
  reason?: string;
  failureResource?: string;
}

/** Information about a Cloud9 environment. */
export interface Environment {
  id?: EnvironmentId;
  name?: EnvironmentName;
  description?: EnvironmentDescription;
  type: EnvironmentType;
  connectionType?: ConnectionType;
  arn: string;
  ownerArn: string;
  lifecycle?: EnvironmentLifecycle;
  managedCredentialsStatus?: ManagedCredentialsStatus;
}

export interface CreateEnvironmentEC2Request extends JsonObject {
  name: EnvironmentName;
  description?: EnvironmentDescription;
  clientRequestToken?: string;
  instanceType: string;
  subnetId?: string;
  imageId?: string;
  automaticStopTimeMinutes?: number;
  ownerArn?: UserArn;
  tags?: Tag[];
  connectionType?: ConnectionType;
  dryRun?: boolean;
}

export interface CreateEnvironmentEC2Response extends JsonObject {
  environmentId?: EnvironmentId;
}

export interface CreateEnvironmentMembershipRequest extends JsonObject {
  environmentId: EnvironmentId;
  userArn: UserArn;
  permissions: MemberPermissions;
}

export interface CreateEnvironmentMembershipResponse extends JsonObject {
  membership?: EnvironmentMember;
}

export interface DeleteEnvironmentRequest extends JsonObject {
  environmentId: EnvironmentId;
}

export type DeleteEnvironmentResponse = JsonObject;

export interface DeleteEnvironmentMembershipRequest extends JsonObject {
  environmentId: EnvironmentId;
  userArn: UserArn;
}

export type DeleteEnvironmentMembershipResponse = JsonObject;

export interface DescribeEnvironmentMembershipsRequest extends JsonObject {
  userArn?: UserArn;
  environmentId?: EnvironmentId;
  permissions?: Permissions[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface DescribeEnvironmentMembershipsResponse extends JsonObject {
  memberships?: EnvironmentMember[];
  nextToken?: NextToken;
}

export interface DescribeEnvironmentStatusRequest extends JsonObject {
  environmentId: EnvironmentId;
}

export interface DescribeEnvironmentStatusResponse extends JsonObject {
  status?: EnvironmentStatus;
  message?: string;
}

export interface DescribeEnvironmentsRequest extends JsonObject {
  environmentIds: EnvironmentId[];
}

export interface DescribeEnvironmentsResponse extends JsonObject {
  environments?: Environment[];
}

export interface ListEnvironmentsRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface ListEnvironmentsResponse extends JsonObject {
  nextToken?: NextToken;
  environmentIds?: EnvironmentId[];
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceARN: EnvironmentArn;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

export interface TagResourceRequest extends JsonObject {
  ResourceARN: EnvironmentArn;
  Tags: Tag[];
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  ResourceARN: EnvironmentArn;
  TagKeys: string[];
}

export type UntagResourceResponse = JsonObject;

export interface UpdateEnvironmentRequest extends JsonObject {
  environmentId: EnvironmentId;
  name?: EnvironmentName;
  description?: EnvironmentDescription;
  managedCredentialsAction?: ManagedCredentialsAction;
}

export type UpdateEnvironmentResponse = JsonObject;

export interface UpdateEnvironmentMembershipRequest extends JsonObject {
  environmentId: EnvironmentId;
  userArn: UserArn;
  permissions: MemberPermissions;
}

export interface UpdateEnvironmentMembershipResponse extends JsonObject {
  membership?: EnvironmentMember;
}

const TARGET = (operationId: string): string => `${TARGET_PREFIX}.${operationId}`;
const PATH = (operationId: string): string => `/#X-Amz-Target=${TARGET(operationId)}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: PATH("CreateEnvironmentEC2"),
    operationId: "CreateEnvironmentEC2",
  },
  {
    method: "POST",
    path: PATH("CreateEnvironmentMembership"),
    operationId: "CreateEnvironmentMembership",
  },
  { method: "POST", path: PATH("DeleteEnvironment"), operationId: "DeleteEnvironment" },
  {
    method: "POST",
    path: PATH("DeleteEnvironmentMembership"),
    operationId: "DeleteEnvironmentMembership",
  },
  {
    method: "POST",
    path: PATH("DescribeEnvironmentMemberships"),
    operationId: "DescribeEnvironmentMemberships",
  },
  {
    method: "POST",
    path: PATH("DescribeEnvironmentStatus"),
    operationId: "DescribeEnvironmentStatus",
  },
  { method: "POST", path: PATH("DescribeEnvironments"), operationId: "DescribeEnvironments" },
  { method: "POST", path: PATH("ListEnvironments"), operationId: "ListEnvironments" },
  { method: "POST", path: PATH("ListTagsForResource"), operationId: "ListTagsForResource" },
  { method: "POST", path: PATH("TagResource"), operationId: "TagResource" },
  { method: "POST", path: PATH("UntagResource"), operationId: "UntagResource" },
  { method: "POST", path: PATH("UpdateEnvironment"), operationId: "UpdateEnvironment" },
  {
    method: "POST",
    path: PATH("UpdateEnvironmentMembership"),
    operationId: "UpdateEnvironmentMembership",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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
 * Client for the AWS Cloud9 API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class Cloud9Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: Cloud9ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://cloud9.${region}.amazonaws.com`).replace(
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

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", TARGET(operationId));
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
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
        throw new Cloud9ApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Cloud9ApiError) {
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

  /** Creates a Cloud9 development environment backed by an Amazon EC2 instance. */
  createEnvironmentEC2(
    body: CreateEnvironmentEC2Request,
    options?: RequestOptions
  ): Promise<CreateEnvironmentEC2Response> {
    return this.request<CreateEnvironmentEC2Response>(
      "CreateEnvironmentEC2",
      PATH("CreateEnvironmentEC2"),
      body,
      options
    );
  }

  /** Adds an environment member to a Cloud9 development environment. */
  createEnvironmentMembership(
    body: CreateEnvironmentMembershipRequest,
    options?: RequestOptions
  ): Promise<CreateEnvironmentMembershipResponse> {
    return this.request<CreateEnvironmentMembershipResponse>(
      "CreateEnvironmentMembership",
      PATH("CreateEnvironmentMembership"),
      body,
      options
    );
  }

  /** Deletes a Cloud9 development environment. */
  deleteEnvironment(
    body: DeleteEnvironmentRequest,
    options?: RequestOptions
  ): Promise<DeleteEnvironmentResponse> {
    return this.request<DeleteEnvironmentResponse>(
      "DeleteEnvironment",
      PATH("DeleteEnvironment"),
      body,
      options
    );
  }

  /** Deletes an environment member from a development environment. */
  deleteEnvironmentMembership(
    body: DeleteEnvironmentMembershipRequest,
    options?: RequestOptions
  ): Promise<DeleteEnvironmentMembershipResponse> {
    return this.request<DeleteEnvironmentMembershipResponse>(
      "DeleteEnvironmentMembership",
      PATH("DeleteEnvironmentMembership"),
      body,
      options
    );
  }

  /** Gets information about environment members for an environment. */
  describeEnvironmentMemberships(
    body: DescribeEnvironmentMembershipsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeEnvironmentMembershipsResponse> {
    const path = appendQuery(PATH("DescribeEnvironmentMemberships"), {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request<DescribeEnvironmentMembershipsResponse>(
      "DescribeEnvironmentMemberships",
      path,
      body,
      options
    );
  }

  /** Gets status information for an environment. */
  describeEnvironmentStatus(
    body: DescribeEnvironmentStatusRequest,
    options?: RequestOptions
  ): Promise<DescribeEnvironmentStatusResponse> {
    return this.request<DescribeEnvironmentStatusResponse>(
      "DescribeEnvironmentStatus",
      PATH("DescribeEnvironmentStatus"),
      body,
      options
    );
  }

  /** Gets information about Cloud9 development environments. */
  describeEnvironments(
    body: DescribeEnvironmentsRequest,
    options?: RequestOptions
  ): Promise<DescribeEnvironmentsResponse> {
    return this.request<DescribeEnvironmentsResponse>(
      "DescribeEnvironments",
      PATH("DescribeEnvironments"),
      body,
      options
    );
  }

  /** Gets a list of Cloud9 development environment identifiers. */
  listEnvironments(
    body: ListEnvironmentsRequest = {},
    options?: RequestOptions
  ): Promise<ListEnvironmentsResponse> {
    const path = appendQuery(PATH("ListEnvironments"), {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request<ListEnvironmentsResponse>("ListEnvironments", path, body, options);
  }

  /** Gets a list of the tags associated with a Cloud9 development environment. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      PATH("ListTagsForResource"),
      body,
      options
    );
  }

  /** Adds tags to a Cloud9 development environment. */
  tagResource(
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      PATH("TagResource"),
      body,
      options
    );
  }

  /** Removes tags from a Cloud9 development environment. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      PATH("UntagResource"),
      body,
      options
    );
  }

  /** Changes the settings of an existing Cloud9 development environment. */
  updateEnvironment(
    body: UpdateEnvironmentRequest,
    options?: RequestOptions
  ): Promise<UpdateEnvironmentResponse> {
    return this.request<UpdateEnvironmentResponse>(
      "UpdateEnvironment",
      PATH("UpdateEnvironment"),
      body,
      options
    );
  }

  /** Changes the settings of an existing environment member for an environment. */
  updateEnvironmentMembership(
    body: UpdateEnvironmentMembershipRequest,
    options?: RequestOptions
  ): Promise<UpdateEnvironmentMembershipResponse> {
    return this.request<UpdateEnvironmentMembershipResponse>(
      "UpdateEnvironmentMembership",
      PATH("UpdateEnvironmentMembership"),
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: Cloud9ClientConfig = {}): Cloud9Client {
  return new Cloud9Client(config);
}
