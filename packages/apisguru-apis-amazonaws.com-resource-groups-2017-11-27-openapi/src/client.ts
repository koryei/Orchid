/**
 * Zero-dependency TypeScript SDK for AWS Resource Groups (2017-11-27).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors one (method, path) pair of the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-resource-groups-2017-11-27-openapi.json`.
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

/** A path template plus the values for its `{...}` placeholders. */
export interface PathTemplate {
  path: string;
  [param: string]: string;
}

/** Extra per-request options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ResourceGroupsClient}. */
export interface ResourceGroupsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ResourceGroupsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ResourceGroupsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

/** Builds the service endpoint for one AWS region. */
export function serviceUrl(region: string = DEFAULT_REGION): string {
  return `https://resource-groups.${region}.amazonaws.com`;
}

/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = serviceUrl();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Resource group name, unique per account and region. */
export type GroupName = string;

/** Resource group description. */
export type Description = string;

/** Group name or group ARN accepted by most operations. */
export type GroupString = string;

/** Full ARN of a resource group. */
export type GroupArn = string;

/** ARN of any AWS resource that can be a group member. */
export type ResourceArn = string;

/** Opaque pagination token. */
export type NextToken = string;

/** Page size between 1 and 50. */
export type MaxResults = number;

/** Query flavour used to define a group or a search. */
export type QueryType = "TAG_FILTERS_1_0" | "CLOUDFORMATION_STACK_1_0";

/** Desired state of the group lifecycle events feature. */
export type GroupLifecycleEventsDesiredStatus = "ACTIVE" | "INACTIVE";

/** Observed state of the group lifecycle events feature. */
export type GroupLifecycleEventsStatus = "ACTIVE" | "INACTIVE" | "IN_PROGRESS" | "ERROR";

/** Error codes reported for a CloudFormation stack based query. */
export type QueryErrorCode =
  | "CLOUDFORMATION_STACK_INACTIVE"
  | "CLOUDFORMATION_STACK_NOT_EXISTING"
  | "CLOUDFORMATION_STACK_UNASSUMABLE_ROLE";

/** Tag map: tag key to tag value. */
export interface Tags {
  [key: string]: string;
}

/** The query that defines a group or a resource search. */
export interface ResourceQuery {
  Type?: QueryType;
  Query?: string;
}

/** One parameter of a service configuration item. */
export interface GroupConfigurationParameter {
  Name: string;
  Values?: string[];
}

/** One item of a group service configuration. */
export interface GroupConfigurationItem {
  Type: string;
  Parameters?: GroupConfigurationParameter[];
}

/** A resource group with its metadata. */
export interface Group {
  GroupArn: GroupArn;
  Name: GroupName;
  Description?: Description;
}

/** Service configuration attached to a group. */
export interface GroupConfiguration {
  Configuration?: GroupConfigurationItem[];
  ProposedConfiguration?: GroupConfigurationItem[];
  Status?: "UPDATING" | "UPDATE_COMPLETE" | "UPDATE_FAILED";
  FailureReason?: string;
}

/** A query attached to a resource group. */
export interface GroupQuery {
  GroupName: GroupName;
  ResourceQuery: ResourceQuery;
}

/** ARN plus resource type of one resource. */
export interface ResourceIdentifier {
  ResourceArn?: ResourceArn;
  ResourceType?: string;
}

/** Name and values of a resource filter. */
export interface ResourceFilter {
  Name: "resource-type";
  Values: string[];
}

/** Name and values of a group filter. */
export interface GroupFilter {
  Name: "resource-type" | "configuration-type";
  Values: string[];
}

/** Unique identifiers of one resource group. */
export interface GroupIdentifier {
  GroupName?: GroupName;
  GroupArn?: GroupArn;
}

/** A resource that failed to be added to or removed from a group. */
export interface FailedResource {
  ResourceArn?: ResourceArn;
  ErrorMessage?: string;
  ErrorCode?: string;
}

/** A resource whose group membership change is still pending. */
export interface PendingResource {
  ResourceArn?: ResourceArn;
}

/** Group membership status of one resource. */
export interface ResourceStatus {
  Name?: "PENDING";
}

/** Identity plus membership status of one group member. */
export interface ListGroupResourcesItem {
  Identifier?: ResourceIdentifier;
  Status?: ResourceStatus;
}

/** Error raised while resolving a CloudFormation stack based query. */
export interface QueryError {
  ErrorCode?: QueryErrorCode;
  Message?: string;
}

/** Optional features settings of the account. */
export interface AccountSettings {
  GroupLifecycleEventsDesiredStatus?: GroupLifecycleEventsDesiredStatus;
  GroupLifecycleEventsStatus?: GroupLifecycleEventsStatus;
  GroupLifecycleEventsStatusMessage?: string;
}

export interface CreateGroupInput {
  Name: GroupName;
  Description?: Description;
  ResourceQuery?: ResourceQuery;
  Tags?: Tags;
  Configuration?: GroupConfigurationItem[];
}

export interface CreateGroupOutput {
  Group?: Group;
  ResourceQuery?: ResourceQuery;
  Tags?: Tags;
  GroupConfiguration?: GroupConfiguration;
}

export interface DeleteGroupInput {
  GroupName?: GroupName;
  Group?: GroupString;
}

export interface DeleteGroupOutput {
  Group?: Group;
}

export interface GetAccountSettingsOutput {
  AccountSettings?: AccountSettings;
}

export interface GetGroupInput {
  GroupName?: GroupName;
  Group?: GroupString;
}

export interface GetGroupOutput {
  Group?: Group;
}

export interface GetGroupConfigurationInput {
  Group?: GroupString;
}

export interface GetGroupConfigurationOutput {
  GroupConfiguration?: GroupConfiguration;
}

export interface GetGroupQueryInput {
  GroupName?: GroupName;
  Group?: GroupString;
}

export interface GetGroupQueryOutput {
  GroupQuery?: GroupQuery;
}

export interface GetTagsOutput {
  Arn?: GroupArn;
  Tags?: Tags;
}

export interface TagInput {
  Tags: Tags;
}

export interface TagOutput {
  Arn?: GroupArn;
  Tags?: Tags;
}

export interface UntagInput {
  Keys: string[];
}

export interface UntagOutput {
  Arn?: GroupArn;
  Keys?: string[];
}

export interface GroupResourcesInput {
  Group: GroupString;
  ResourceArns: ResourceArn[];
}

export interface GroupResourcesOutput {
  Succeeded?: ResourceArn[];
  Failed?: FailedResource[];
  Pending?: PendingResource[];
}

export interface UngroupResourcesInput {
  Group: GroupString;
  ResourceArns: ResourceArn[];
}

export interface UngroupResourcesOutput {
  Succeeded?: ResourceArn[];
  Failed?: FailedResource[];
  Pending?: PendingResource[];
}

export interface ListGroupResourcesInput {
  GroupName?: GroupName;
  Group?: GroupString;
  Filters?: ResourceFilter[];
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListGroupResourcesOutput {
  Resources?: ListGroupResourcesItem[];
  ResourceIdentifiers?: ResourceIdentifier[];
  NextToken?: NextToken;
  QueryErrors?: QueryError[];
}

export interface ListGroupsInput {
  Filters?: GroupFilter[];
  maxResults?: MaxResults;
  nextToken?: NextToken;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListGroupsOutput {
  GroupIdentifiers?: GroupIdentifier[];
  Groups?: Group[];
  NextToken?: NextToken;
}

export interface PutGroupConfigurationInput {
  Group?: GroupString;
  Configuration?: GroupConfigurationItem[];
}

export interface SearchResourcesInput {
  ResourceQuery: ResourceQuery;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface SearchResourcesOutput {
  ResourceIdentifiers?: ResourceIdentifier[];
  NextToken?: NextToken;
  QueryErrors?: QueryError[];
}

export interface UpdateAccountSettingsInput {
  GroupLifecycleEventsDesiredStatus?: GroupLifecycleEventsDesiredStatus;
}

export interface UpdateAccountSettingsOutput {
  AccountSettings?: AccountSettings;
}

export interface UpdateGroupInput {
  GroupName?: GroupName;
  Group?: GroupString;
  Description?: Description;
}

export interface UpdateGroupOutput {
  Group?: Group;
}

export interface UpdateGroupQueryInput {
  GroupName?: GroupName;
  Group?: GroupString;
  ResourceQuery: ResourceQuery;
}

export interface UpdateGroupQueryOutput {
  GroupQuery?: GroupQuery;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/groups", operationId: "CreateGroup" },
  { method: "POST", path: "/delete-group", operationId: "DeleteGroup" },
  { method: "POST", path: "/get-account-settings", operationId: "GetAccountSettings" },
  { method: "POST", path: "/get-group", operationId: "GetGroup" },
  { method: "POST", path: "/get-group-configuration", operationId: "GetGroupConfiguration" },
  { method: "POST", path: "/get-group-query", operationId: "GetGroupQuery" },
  { method: "GET", path: "/resources/{Arn}/tags", operationId: "GetTags" },
  { method: "PUT", path: "/resources/{Arn}/tags", operationId: "Tag" },
  { method: "PATCH", path: "/resources/{Arn}/tags", operationId: "Untag" },
  { method: "POST", path: "/group-resources", operationId: "GroupResources" },
  { method: "POST", path: "/list-group-resources", operationId: "ListGroupResources" },
  { method: "POST", path: "/groups-list", operationId: "ListGroups" },
  { method: "POST", path: "/put-group-configuration", operationId: "PutGroupConfiguration" },
  { method: "POST", path: "/resources/search", operationId: "SearchResources" },
  { method: "POST", path: "/ungroup-resources", operationId: "UngroupResources" },
  { method: "POST", path: "/update-account-settings", operationId: "UpdateAccountSettings" },
  { method: "POST", path: "/update-group", operationId: "UpdateGroup" },
  { method: "POST", path: "/update-group-query", operationId: "UpdateGroupQuery" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Builds the `/resources/{Arn}/tags` path for one resource group ARN. */
export function resourceTagsPath(arn: string): string {
  if (arn.length === 0) {
    throw new Error("Arn is required for /resources/{Arn}/tags");
  }
  return `/resources/${encodeURIComponent(arn)}/tags`;
}

/**
 * Fills every `{param}` placeholder of a path template from itself. Extra
 * keys of the template object are used as placeholder values.
 */
export function resolvePathTemplate(template: PathTemplate): string {
  return template.path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = template[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter "${key}" for ${template.path}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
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
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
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
 * Client for AWS Resource Groups.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ResourceGroupsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ResourceGroupsClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? serviceUrl(config.region)).replace(/\/+$/, "");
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
    method: string,
    path: string,
    payload?: unknown,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const body = payload === undefined ? undefined : JSON.stringify(payload);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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
        throw new ResourceGroupsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ResourceGroupsApiError) {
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

  private tagsPath(target: string | PathTemplate): string {
    if (typeof target === "string") {
      return resourceTagsPath(target);
    }
    return resolvePathTemplate(target);
  }

  createGroup(body: CreateGroupInput, options?: RequestOptions): Promise<CreateGroupOutput> {
    return this.request<CreateGroupOutput>("CreateGroup", "POST", "/groups", body, options);
  }

  deleteGroup(body: DeleteGroupInput = {}, options?: RequestOptions): Promise<DeleteGroupOutput> {
    return this.request<DeleteGroupOutput>("DeleteGroup", "POST", "/delete-group", body, options);
  }

  getAccountSettings(options?: RequestOptions): Promise<GetAccountSettingsOutput> {
    return this.request<GetAccountSettingsOutput>(
      "GetAccountSettings",
      "POST",
      "/get-account-settings",
      undefined,
      options
    );
  }

  getGroup(body: GetGroupInput = {}, options?: RequestOptions): Promise<GetGroupOutput> {
    return this.request<GetGroupOutput>("GetGroup", "POST", "/get-group", body, options);
  }

  getGroupConfiguration(
    body: GetGroupConfigurationInput = {},
    options?: RequestOptions
  ): Promise<GetGroupConfigurationOutput> {
    return this.request<GetGroupConfigurationOutput>(
      "GetGroupConfiguration",
      "POST",
      "/get-group-configuration",
      body,
      options
    );
  }

  getGroupQuery(
    body: GetGroupQueryInput = {},
    options?: RequestOptions
  ): Promise<GetGroupQueryOutput> {
    return this.request<GetGroupQueryOutput>(
      "GetGroupQuery",
      "POST",
      "/get-group-query",
      body,
      options
    );
  }

  getTags(target: string | PathTemplate, options?: RequestOptions): Promise<GetTagsOutput> {
    return this.request<GetTagsOutput>(
      "GetTags",
      "GET",
      this.tagsPath(target),
      undefined,
      options
    );
  }

  tag(
    target: string | PathTemplate,
    body: TagInput,
    options?: RequestOptions
  ): Promise<TagOutput> {
    return this.request<TagOutput>("Tag", "PUT", this.tagsPath(target), body, options);
  }

  untag(
    target: string | PathTemplate,
    body: UntagInput,
    options?: RequestOptions
  ): Promise<UntagOutput> {
    return this.request<UntagOutput>("Untag", "PATCH", this.tagsPath(target), body, options);
  }

  groupResources(
    body: GroupResourcesInput,
    options?: RequestOptions
  ): Promise<GroupResourcesOutput> {
    return this.request<GroupResourcesOutput>(
      "GroupResources",
      "POST",
      "/group-resources",
      body,
      options
    );
  }

  ungroupResources(
    body: UngroupResourcesInput,
    options?: RequestOptions
  ): Promise<UngroupResourcesOutput> {
    return this.request<UngroupResourcesOutput>(
      "UngroupResources",
      "POST",
      "/ungroup-resources",
      body,
      options
    );
  }

  listGroupResources(
    body: ListGroupResourcesInput = {},
    options?: RequestOptions
  ): Promise<ListGroupResourcesOutput> {
    const path = appendQuery("/list-group-resources", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListGroupResourcesOutput>(
      "ListGroupResources",
      "POST",
      path,
      body,
      options
    );
  }

  listGroups(body: ListGroupsInput = {}, options?: RequestOptions): Promise<ListGroupsOutput> {
    const path = appendQuery("/groups-list", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListGroupsOutput>("ListGroups", "POST", path, body, options);
  }

  putGroupConfiguration(
    body: PutGroupConfigurationInput = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PutGroupConfiguration",
      "POST",
      "/put-group-configuration",
      body,
      options
    );
  }

  searchResources(
    body: SearchResourcesInput,
    options?: RequestOptions
  ): Promise<SearchResourcesOutput> {
    const path = appendQuery("/resources/search", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<SearchResourcesOutput>("SearchResources", "POST", path, body, options);
  }

  updateAccountSettings(
    body: UpdateAccountSettingsInput = {},
    options?: RequestOptions
  ): Promise<UpdateAccountSettingsOutput> {
    return this.request<UpdateAccountSettingsOutput>(
      "UpdateAccountSettings",
      "POST",
      "/update-account-settings",
      body,
      options
    );
  }

  updateGroup(body: UpdateGroupInput = {}, options?: RequestOptions): Promise<UpdateGroupOutput> {
    return this.request<UpdateGroupOutput>("UpdateGroup", "POST", "/update-group", body, options);
  }

  updateGroupQuery(
    body: UpdateGroupQueryInput,
    options?: RequestOptions
  ): Promise<UpdateGroupQueryOutput> {
    return this.request<UpdateGroupQueryOutput>(
      "UpdateGroupQuery",
      "POST",
      "/update-group-query",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ResourceGroupsClientConfig = {}): ResourceGroupsClient {
  return new ResourceGroupsClient(config);
}
