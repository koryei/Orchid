/**
 * Zero-dependency TypeScript SDK for the Amazon Prometheus Service API
 * (amp, 2020-08-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-amp-2020-08-01-openapi.json` is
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

/** Configuration for {@link AmpClient}. */
export interface AmpClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AmpApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AmpApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://aps.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A workspace ID. */
export type WorkspaceId = string;
/** The namespace name that the rule group belong to. */
export type RuleGroupsNamespaceName = string;
/** An ARN identifying a rule groups namespace. */
export type RuleGroupsNamespaceArn = string;
/** An ARN identifying a Workspace. */
export type WorkspaceArn = string;
/** A user-assigned workspace alias. */
export type WorkspaceAlias = string;
/** An identifier used to ensure the idempotency of a write request. */
export type IdempotencyToken = string;
/** A token used to access the next page in a paginated result set. */
export type PaginationToken = string;
/** A user-provided tag value. */
export type TagValue = string;
/** A user-provided tag key. */
export type TagKey = string;
/** The alert manager definition data. */
export type AlertManagerDefinitionData = string;
/** The rule groups namespace data. */
export type RuleGroupsNamespaceData = string;
/** The ARN of the CW log group to which vended log data is published. */
export type LogGroupArn = string;
/** A timestamp in RFC 3339 date-time form. */
export type Timestamp = string;

/** The list of tags assigned to the resource. */
export type TagMap = Record<string, TagValue>;

/** State of an alert manager definition. */
export type AlertManagerDefinitionStatusCode =
  | "CREATING"
  | "ACTIVE"
  | "UPDATING"
  | "DELETING"
  | "CREATION_FAILED"
  | "UPDATE_FAILED";

/** State of a logging configuration. */
export type LoggingConfigurationStatusCode =
  | "CREATING"
  | "ACTIVE"
  | "UPDATING"
  | "DELETING"
  | "CREATION_FAILED"
  | "UPDATE_FAILED";

/** State of a namespace. */
export type RuleGroupsNamespaceStatusCode =
  | "CREATING"
  | "ACTIVE"
  | "UPDATING"
  | "DELETING"
  | "CREATION_FAILED"
  | "UPDATE_FAILED";

/** State of a workspace. */
export type WorkspaceStatusCode =
  | "CREATING"
  | "ACTIVE"
  | "UPDATING"
  | "DELETING"
  | "CREATION_FAILED";

/** Represents the status of a definition. */
export interface AlertManagerDefinitionStatus {
  statusCode: AlertManagerDefinitionStatusCode;
  statusReason?: string;
}

/** Represents the status of a logging configuration. */
export interface LoggingConfigurationStatus {
  statusCode: LoggingConfigurationStatusCode;
  statusReason?: string;
}

/** Represents the status of a namespace. */
export interface RuleGroupsNamespaceStatus {
  statusCode: RuleGroupsNamespaceStatusCode;
  statusReason?: string;
}

/** Represents the status of a workspace. */
export interface WorkspaceStatus {
  statusCode: WorkspaceStatusCode;
}

/** Represents the properties of an alert manager definition. */
export interface AlertManagerDefinitionDescription {
  status: AlertManagerDefinitionStatus;
  data: AlertManagerDefinitionData;
  createdAt: Timestamp;
  modifiedAt: Timestamp;
}

/** Represents the properties of a logging configuration metadata. */
export interface LoggingConfigurationMetadata {
  status: LoggingConfigurationStatus;
  workspace: WorkspaceId;
  logGroupArn: LogGroupArn;
  createdAt: Timestamp;
  modifiedAt: Timestamp;
}

/** Represents a description of the rule groups namespace. */
export interface RuleGroupsNamespaceDescription {
  arn: RuleGroupsNamespaceArn;
  name: RuleGroupsNamespaceName;
  status: RuleGroupsNamespaceStatus;
  data: RuleGroupsNamespaceData;
  createdAt: Timestamp;
  modifiedAt: Timestamp;
  tags?: TagMap;
}

/** Represents a summary of the rule groups namespace. */
export interface RuleGroupsNamespaceSummary {
  arn: RuleGroupsNamespaceArn;
  name: RuleGroupsNamespaceName;
  status: RuleGroupsNamespaceStatus;
  createdAt: Timestamp;
  modifiedAt: Timestamp;
  tags?: TagMap;
}

/** Represents the properties of a workspace. */
export interface WorkspaceDescription {
  workspaceId: WorkspaceId;
  alias?: WorkspaceAlias;
  arn: WorkspaceArn;
  status: WorkspaceStatus;
  prometheusEndpoint?: string;
  createdAt: Timestamp;
  tags?: TagMap;
}

/** Represents a summary of the properties of a workspace. */
export interface WorkspaceSummary {
  workspaceId: WorkspaceId;
  alias?: WorkspaceAlias;
  arn: WorkspaceArn;
  status: WorkspaceStatus;
  createdAt: Timestamp;
  tags?: TagMap;
}

/** Body of a create/put alert manager definition request. */
export interface AlertManagerDefinitionRequest extends JsonObject {
  data: AlertManagerDefinitionData;
  clientToken?: IdempotencyToken;
}

/** Body of a create/update logging configuration request. */
export interface LoggingConfigurationRequest extends JsonObject {
  logGroupArn: LogGroupArn;
  clientToken?: IdempotencyToken;
}

/** Body of a create rule groups namespace request. */
export interface CreateRuleGroupsNamespaceRequest extends JsonObject {
  name: RuleGroupsNamespaceName;
  data: RuleGroupsNamespaceData;
  clientToken?: IdempotencyToken;
  tags?: TagMap;
}

/** Body of a put rule groups namespace request. */
export interface PutRuleGroupsNamespaceRequest extends JsonObject {
  data: RuleGroupsNamespaceData;
  clientToken?: IdempotencyToken;
}

/** Body of a create workspace request. */
export interface CreateWorkspaceRequest extends JsonObject {
  alias?: WorkspaceAlias;
  clientToken?: IdempotencyToken;
  tags?: TagMap;
}

/** Body of an update workspace alias request. */
export interface UpdateWorkspaceAliasRequest extends JsonObject {
  alias?: WorkspaceAlias;
  clientToken?: IdempotencyToken;
}

/** Body of a tag resource request. */
export interface TagResourceRequest extends JsonObject {
  tags: TagMap;
}

/** Query parameters shared by delete operations. */
export interface ClientTokenQuery {
  clientToken?: IdempotencyToken;
}

/** Query parameters of ListRuleGroupsNamespaces. */
export interface ListRuleGroupsNamespacesQuery {
  name?: RuleGroupsNamespaceName;
  nextToken?: PaginationToken;
  maxResults?: number;
}

/** Query parameters of ListWorkspaces. */
export interface ListWorkspacesQuery {
  nextToken?: PaginationToken;
  alias?: WorkspaceAlias;
  maxResults?: number;
}

/** Query parameters of UntagResource. */
export interface UntagResourceQuery {
  tagKeys: readonly TagKey[];
}

/** Response of CreateAlertManagerDefinition. */
export interface CreateAlertManagerDefinitionResponse extends JsonObject {
  status: AlertManagerDefinitionStatus;
}

/** Response of PutAlertManagerDefinition. */
export interface PutAlertManagerDefinitionResponse extends JsonObject {
  status: AlertManagerDefinitionStatus;
}

/** Response of DescribeAlertManagerDefinition. */
export interface DescribeAlertManagerDefinitionResponse extends JsonObject {
  alertManagerDefinition: AlertManagerDefinitionDescription;
}

/** Response of CreateLoggingConfiguration. */
export interface CreateLoggingConfigurationResponse extends JsonObject {
  status: LoggingConfigurationStatus;
}

/** Response of UpdateLoggingConfiguration. */
export interface UpdateLoggingConfigurationResponse extends JsonObject {
  status: LoggingConfigurationStatus;
}

/** Response of DescribeLoggingConfiguration. */
export interface DescribeLoggingConfigurationResponse extends JsonObject {
  loggingConfiguration: LoggingConfigurationMetadata;
}

/** Response of CreateRuleGroupsNamespace. */
export interface CreateRuleGroupsNamespaceResponse extends JsonObject {
  name: RuleGroupsNamespaceName;
  arn: RuleGroupsNamespaceArn;
  status: RuleGroupsNamespaceStatus;
  tags?: TagMap;
}

/** Response of PutRuleGroupsNamespace. */
export interface PutRuleGroupsNamespaceResponse extends JsonObject {
  name: RuleGroupsNamespaceName;
  arn: RuleGroupsNamespaceArn;
  status: RuleGroupsNamespaceStatus;
  tags?: TagMap;
}

/** Response of DescribeRuleGroupsNamespace. */
export interface DescribeRuleGroupsNamespaceResponse extends JsonObject {
  ruleGroupsNamespace: RuleGroupsNamespaceDescription;
}

/** Response of ListRuleGroupsNamespaces. */
export interface ListRuleGroupsNamespacesResponse extends JsonObject {
  ruleGroupsNamespaces: RuleGroupsNamespaceSummary[];
  nextToken?: PaginationToken;
}

/** Response of CreateWorkspace. */
export interface CreateWorkspaceResponse extends JsonObject {
  workspaceId: WorkspaceId;
  arn: WorkspaceArn;
  status: WorkspaceStatus;
  tags?: TagMap;
}

/** Response of DescribeWorkspace. */
export interface DescribeWorkspaceResponse extends JsonObject {
  workspace: WorkspaceDescription;
}

/** Response of ListWorkspaces. */
export interface ListWorkspacesResponse extends JsonObject {
  workspaces: WorkspaceSummary[];
  nextToken?: PaginationToken;
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

/** Response of TagResource. */
export type TagResourceResponse = JsonObject;

/** Response of UntagResource. */
export type UntagResourceResponse = JsonObject;

/** Response of the delete operations, which return an empty 202 body. */
export type EmptyResponse = undefined;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/workspaces/{workspaceId}/alertmanager/definition",
    operationId: "CreateAlertManagerDefinition",
  },
  {
    method: "DELETE",
    path: "/workspaces/{workspaceId}/alertmanager/definition",
    operationId: "DeleteAlertManagerDefinition",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceId}/alertmanager/definition",
    operationId: "DescribeAlertManagerDefinition",
  },
  {
    method: "PUT",
    path: "/workspaces/{workspaceId}/alertmanager/definition",
    operationId: "PutAlertManagerDefinition",
  },
  {
    method: "POST",
    path: "/workspaces/{workspaceId}/logging",
    operationId: "CreateLoggingConfiguration",
  },
  {
    method: "DELETE",
    path: "/workspaces/{workspaceId}/logging",
    operationId: "DeleteLoggingConfiguration",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceId}/logging",
    operationId: "DescribeLoggingConfiguration",
  },
  {
    method: "PUT",
    path: "/workspaces/{workspaceId}/logging",
    operationId: "UpdateLoggingConfiguration",
  },
  {
    method: "POST",
    path: "/workspaces/{workspaceId}/rulegroupsnamespaces",
    operationId: "CreateRuleGroupsNamespace",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceId}/rulegroupsnamespaces",
    operationId: "ListRuleGroupsNamespaces",
  },
  { method: "POST", path: "/workspaces", operationId: "CreateWorkspace" },
  { method: "GET", path: "/workspaces", operationId: "ListWorkspaces" },
  {
    method: "DELETE",
    path: "/workspaces/{workspaceId}/rulegroupsnamespaces/{name}",
    operationId: "DeleteRuleGroupsNamespace",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceId}/rulegroupsnamespaces/{name}",
    operationId: "DescribeRuleGroupsNamespace",
  },
  {
    method: "PUT",
    path: "/workspaces/{workspaceId}/rulegroupsnamespaces/{name}",
    operationId: "PutRuleGroupsNamespace",
  },
  { method: "DELETE", path: "/workspaces/{workspaceId}", operationId: "DeleteWorkspace" },
  { method: "GET", path: "/workspaces/{workspaceId}", operationId: "DescribeWorkspace" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/workspaces/{workspaceId}/alias", operationId: "UpdateWorkspaceAlias" },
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
 * Client for the Amazon Prometheus Service API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AmpClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AmpClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://aps.${region}.amazonaws.com`).replace(/\/+$/, "");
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
        headers.set("X-Amz-Target", `AmazonPrometheusService.${operationId}`);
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
        throw new AmpApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof AmpApiError) {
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

  /** Create an alert manager definition. */
  createAlertManagerDefinition(
    workspaceId: WorkspaceId,
    body: AlertManagerDefinitionRequest,
    options?: RequestOptions
  ): Promise<CreateAlertManagerDefinitionResponse> {
    return this.request<CreateAlertManagerDefinitionResponse>(
      "CreateAlertManagerDefinition",
      "POST",
      `/workspaces/${segment(workspaceId)}/alertmanager/definition`,
      body,
      options
    );
  }

  /** Deletes an alert manager definition. */
  deleteAlertManagerDefinition(
    workspaceId: WorkspaceId,
    query: ClientTokenQuery = {},
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const path = appendQuery(
      `/workspaces/${segment(workspaceId)}/alertmanager/definition`,
      { clientToken: query.clientToken }
    );
    return this.request<EmptyResponse>(
      "DeleteAlertManagerDefinition",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Describes an alert manager definition. */
  describeAlertManagerDefinition(
    workspaceId: WorkspaceId,
    options?: RequestOptions
  ): Promise<DescribeAlertManagerDefinitionResponse> {
    return this.request<DescribeAlertManagerDefinitionResponse>(
      "DescribeAlertManagerDefinition",
      "GET",
      `/workspaces/${segment(workspaceId)}/alertmanager/definition`,
      undefined,
      options
    );
  }

  /** Update an alert manager definition. */
  putAlertManagerDefinition(
    workspaceId: WorkspaceId,
    body: AlertManagerDefinitionRequest,
    options?: RequestOptions
  ): Promise<PutAlertManagerDefinitionResponse> {
    return this.request<PutAlertManagerDefinitionResponse>(
      "PutAlertManagerDefinition",
      "PUT",
      `/workspaces/${segment(workspaceId)}/alertmanager/definition`,
      body,
      options
    );
  }

  /** Create logging configuration. */
  createLoggingConfiguration(
    workspaceId: WorkspaceId,
    body: LoggingConfigurationRequest,
    options?: RequestOptions
  ): Promise<CreateLoggingConfigurationResponse> {
    return this.request<CreateLoggingConfigurationResponse>(
      "CreateLoggingConfiguration",
      "POST",
      `/workspaces/${segment(workspaceId)}/logging`,
      body,
      options
    );
  }

  /** Delete logging configuration. */
  deleteLoggingConfiguration(
    workspaceId: WorkspaceId,
    query: ClientTokenQuery = {},
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const path = appendQuery(`/workspaces/${segment(workspaceId)}/logging`, {
      clientToken: query.clientToken,
    });
    return this.request<EmptyResponse>(
      "DeleteLoggingConfiguration",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Describes logging configuration. */
  describeLoggingConfiguration(
    workspaceId: WorkspaceId,
    options?: RequestOptions
  ): Promise<DescribeLoggingConfigurationResponse> {
    return this.request<DescribeLoggingConfigurationResponse>(
      "DescribeLoggingConfiguration",
      "GET",
      `/workspaces/${segment(workspaceId)}/logging`,
      undefined,
      options
    );
  }

  /** Update logging configuration. */
  updateLoggingConfiguration(
    workspaceId: WorkspaceId,
    body: LoggingConfigurationRequest,
    options?: RequestOptions
  ): Promise<UpdateLoggingConfigurationResponse> {
    return this.request<UpdateLoggingConfigurationResponse>(
      "UpdateLoggingConfiguration",
      "PUT",
      `/workspaces/${segment(workspaceId)}/logging`,
      body,
      options
    );
  }

  /** Create a rule group namespace. */
  createRuleGroupsNamespace(
    workspaceId: WorkspaceId,
    body: CreateRuleGroupsNamespaceRequest,
    options?: RequestOptions
  ): Promise<CreateRuleGroupsNamespaceResponse> {
    return this.request<CreateRuleGroupsNamespaceResponse>(
      "CreateRuleGroupsNamespace",
      "POST",
      `/workspaces/${segment(workspaceId)}/rulegroupsnamespaces`,
      body,
      options
    );
  }

  /** Lists rule groups namespaces. */
  listRuleGroupsNamespaces(
    workspaceId: WorkspaceId,
    query: ListRuleGroupsNamespacesQuery = {},
    options?: RequestOptions
  ): Promise<ListRuleGroupsNamespacesResponse> {
    const path = appendQuery(`/workspaces/${segment(workspaceId)}/rulegroupsnamespaces`, {
      name: query.name,
      nextToken: query.nextToken,
      maxResults: query.maxResults,
    });
    return this.request<ListRuleGroupsNamespacesResponse>(
      "ListRuleGroupsNamespaces",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Creates a new AMP workspace. */
  createWorkspace(
    body: CreateWorkspaceRequest = {},
    options?: RequestOptions
  ): Promise<CreateWorkspaceResponse> {
    return this.request<CreateWorkspaceResponse>("CreateWorkspace", "POST", "/workspaces", body, options);
  }

  /** Lists all AMP workspaces, including workspaces being created or deleted. */
  listWorkspaces(
    query: ListWorkspacesQuery = {},
    options?: RequestOptions
  ): Promise<ListWorkspacesResponse> {
    const path = appendQuery("/workspaces", {
      nextToken: query.nextToken,
      alias: query.alias,
      maxResults: query.maxResults,
    });
    return this.request<ListWorkspacesResponse>("ListWorkspaces", "GET", path, undefined, options);
  }

  /** Delete a rule groups namespace. */
  deleteRuleGroupsNamespace(
    workspaceId: WorkspaceId,
    name: RuleGroupsNamespaceName,
    query: ClientTokenQuery = {},
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const path = appendQuery(
      `/workspaces/${segment(workspaceId)}/rulegroupsnamespaces/${segment(name)}`,
      { clientToken: query.clientToken }
    );
    return this.request<EmptyResponse>(
      "DeleteRuleGroupsNamespace",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Describe a rule groups namespace. */
  describeRuleGroupsNamespace(
    workspaceId: WorkspaceId,
    name: RuleGroupsNamespaceName,
    options?: RequestOptions
  ): Promise<DescribeRuleGroupsNamespaceResponse> {
    return this.request<DescribeRuleGroupsNamespaceResponse>(
      "DescribeRuleGroupsNamespace",
      "GET",
      `/workspaces/${segment(workspaceId)}/rulegroupsnamespaces/${segment(name)}`,
      undefined,
      options
    );
  }

  /** Update a rule groups namespace. */
  putRuleGroupsNamespace(
    workspaceId: WorkspaceId,
    name: RuleGroupsNamespaceName,
    body: PutRuleGroupsNamespaceRequest,
    options?: RequestOptions
  ): Promise<PutRuleGroupsNamespaceResponse> {
    return this.request<PutRuleGroupsNamespaceResponse>(
      "PutRuleGroupsNamespace",
      "PUT",
      `/workspaces/${segment(workspaceId)}/rulegroupsnamespaces/${segment(name)}`,
      body,
      options
    );
  }

  /** Deletes an AMP workspace. */
  deleteWorkspace(
    workspaceId: WorkspaceId,
    query: ClientTokenQuery = {},
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const path = appendQuery(`/workspaces/${segment(workspaceId)}`, {
      clientToken: query.clientToken,
    });
    return this.request<EmptyResponse>("DeleteWorkspace", "DELETE", path, undefined, options);
  }

  /** Describes an existing AMP workspace. */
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

  /** Lists the tags you have assigned to the resource. */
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

  /** Creates tags for the specified resource. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      "POST",
      `/tags/${segment(resourceArn)}`,
      body,
      options
    );
  }

  /** Deletes tags from the specified resource. */
  untagResource(
    resourceArn: string,
    query: UntagResourceQuery,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    const path = appendQuery(`/tags/${segment(resourceArn)}`, { tagKeys: query.tagKeys });
    return this.request<UntagResourceResponse>(
      "UntagResource",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Updates an AMP workspace alias. */
  updateWorkspaceAlias(
    workspaceId: WorkspaceId,
    body: UpdateWorkspaceAliasRequest = {},
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "UpdateWorkspaceAlias",
      "POST",
      `/workspaces/${segment(workspaceId)}/alias`,
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AmpClientConfig = {}): AmpClient {
  return new AmpClient(config);
}
