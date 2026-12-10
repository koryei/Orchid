/**
 * Zero-dependency TypeScript SDK for the Amazon Data Lifecycle Manager API
 * (2018-01-12).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation in
 * `specs/valid/apisguru-apis-amazonaws.com-dlm-2018-01-12-openapi.json` is
 * exposed as a typed method and declared in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, encodeSegment, resolveSameOrigin, type QueryValue } from "./url";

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

/** Configuration for {@link DlmClient}. */
export interface DlmClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DlmApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DlmApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://dlm.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "dlm";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of a lifecycle policy, e.g. `policy-0123456789abcdef0`. */
export type PolicyId = string;
/** Amazon Resource Name identifying a lifecycle policy. */
export type PolicyArn = string;
/** Amazon Resource Name of an IAM role. */
export type ExecutionRoleArn = string;
/** A resource tag filter in `key=value` form. */
export type TagFilter = string;
/** Key of a resource tag. */
export type TagKey = string;
/** Value of a resource tag. */
export type TagValue = string;
/** Map of tag keys to tag values. */
export type TagMap = Record<string, TagValue>;

/** Type of lifecycle policy. */
export type PolicyTypeValues = "EBS_SNAPSHOT_MANAGEMENT" | "IMAGE_MANAGEMENT" | "EVENT_BASED_POLICY";
/** Settable activation state of a policy. */
export type SettablePolicyStateValues = "ENABLED" | "DISABLED";
/** Readable activation state of a policy. */
export type GettablePolicyStateValues = "ENABLED" | "DISABLED" | "ERROR";
/** Target resource type for snapshot and AMI policies. */
export type ResourceTypeValues = "VOLUME" | "INSTANCE";
/** Location of the backed-up resources. */
export type ResourceLocationValues = "CLOUD" | "OUTPOST";
/** Unit of a retention interval. */
export type RetentionIntervalUnitValues = "DAYS" | "WEEKS" | "MONTHS" | "YEARS";
/** Type of event that can activate an event-based policy. */
export type EventTypeValues = "shareSnapshot";
/** Source of an event-based policy event. */
export type EventSourceValues = "MANAGED_CWE";

/** A tag applied to a resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** One schedule of a snapshot or AMI policy. */
export interface Schedule extends JsonObject {
  Name?: string;
  CopyTags?: boolean;
  TagsToAdd?: Tag[];
  VariableTags?: Tag[];
  CreateRule?: JsonObject;
  RetainRule?: JsonObject;
  FastRestoreRule?: JsonObject;
  CrossRegionCopyRules?: JsonObject[];
  ShareRules?: JsonObject[];
  DeprecateRule?: JsonObject;
  ArchiveRule?: JsonObject;
}

/** Configuration of a lifecycle policy. */
export interface PolicyDetails extends JsonObject {
  PolicyType?: PolicyTypeValues;
  ResourceTypes?: ResourceTypeValues[];
  ResourceLocations?: ResourceLocationValues[];
  TargetTags?: Tag[];
  Schedules?: Schedule[];
  Parameters?: JsonObject;
  EventSource?: JsonObject;
  Actions?: JsonObject[];
}

/** Detailed information about a lifecycle policy. */
export interface LifecyclePolicy extends JsonObject {
  PolicyId?: PolicyId;
  Description?: string;
  State?: GettablePolicyStateValues;
  StatusMessage?: string;
  ExecutionRoleArn?: ExecutionRoleArn;
  DateCreated?: string;
  DateModified?: string;
  PolicyDetails?: PolicyDetails;
  Tags?: TagMap;
  PolicyArn?: PolicyArn;
}

/** Summary information about a lifecycle policy. */
export interface LifecyclePolicySummary extends JsonObject {
  PolicyId?: PolicyId;
  Description?: string;
  State?: GettablePolicyStateValues;
  Tags?: TagMap;
  PolicyType?: PolicyTypeValues;
}

export interface CreateLifecyclePolicyRequest extends JsonObject {
  ExecutionRoleArn: ExecutionRoleArn;
  Description: string;
  State: SettablePolicyStateValues;
  PolicyDetails: PolicyDetails;
  Tags?: TagMap;
}

export interface CreateLifecyclePolicyResponse extends JsonObject {
  PolicyId?: PolicyId;
}

export interface GetLifecyclePoliciesRequest extends JsonObject {
  policyIds?: PolicyId[];
  state?: GettablePolicyStateValues;
  resourceTypes?: ResourceTypeValues[];
  targetTags?: TagFilter[];
  tagsToAdd?: TagFilter[];
}

export interface GetLifecyclePoliciesResponse extends JsonObject {
  Policies?: LifecyclePolicySummary[];
}

export interface GetLifecyclePolicyRequest extends JsonObject {
  policyId: PolicyId;
}

export interface GetLifecyclePolicyResponse extends JsonObject {
  Policy?: LifecyclePolicy;
}

export interface UpdateLifecyclePolicyRequest extends JsonObject {
  policyId: PolicyId;
  ExecutionRoleArn?: ExecutionRoleArn;
  State?: SettablePolicyStateValues;
  Description?: string;
  PolicyDetails?: PolicyDetails;
}

export type UpdateLifecyclePolicyResponse = JsonObject;

export interface DeleteLifecyclePolicyRequest extends JsonObject {
  policyId: PolicyId;
}

export type DeleteLifecyclePolicyResponse = JsonObject;

export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: string;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: TagMap;
}

export interface TagResourceRequest extends JsonObject {
  resourceArn: string;
  Tags: TagMap;
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  resourceArn: string;
  tagKeys: TagKey[];
}

export type UntagResourceResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/policies", operationId: "CreateLifecyclePolicy" },
  { method: "GET", path: "/policies", operationId: "GetLifecyclePolicies" },
  { method: "DELETE", path: "/policies/{policyId}/", operationId: "DeleteLifecyclePolicy" },
  { method: "GET", path: "/policies/{policyId}/", operationId: "GetLifecyclePolicy" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PATCH", path: "/policies/{policyId}", operationId: "UpdateLifecyclePolicy" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Substitutes `{name}` placeholders in a path template with encoded values. */
export function fillPath(
  template: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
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
 * Client for the Amazon Data Lifecycle Manager API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class DlmClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DlmClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://dlm.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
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
    body: unknown,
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new DlmApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof DlmApiError) {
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

  /** Creates a policy to manage the lifecycle of the specified resources. */
  createLifecyclePolicy(
    body: CreateLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<CreateLifecyclePolicyResponse> {
    return this.request<CreateLifecyclePolicyResponse>(
      "CreateLifecyclePolicy",
      "POST",
      "/policies",
      body,
      options
    );
  }

  /** Gets summary information about all or the specified lifecycle policies. */
  getLifecyclePolicies(
    query: GetLifecyclePoliciesRequest = {},
    options?: RequestOptions
  ): Promise<GetLifecyclePoliciesResponse> {
    const path = appendQuery("/policies", {
      policyIds: query.policyIds as QueryValue,
      state: query.state,
      resourceTypes: query.resourceTypes as QueryValue,
      targetTags: query.targetTags as QueryValue,
      tagsToAdd: query.tagsToAdd as QueryValue,
    });
    return this.request<GetLifecyclePoliciesResponse>(
      "GetLifecyclePolicies",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Deletes the specified lifecycle policy. */
  deleteLifecyclePolicy(
    body: DeleteLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<DeleteLifecyclePolicyResponse> {
    const path = fillPath("/policies/{policyId}/", { policyId: body.policyId });
    return this.request<DeleteLifecyclePolicyResponse>(
      "DeleteLifecyclePolicy",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Gets detailed information about the specified lifecycle policy. */
  getLifecyclePolicy(
    body: GetLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<GetLifecyclePolicyResponse> {
    const path = fillPath("/policies/{policyId}/", { policyId: body.policyId });
    return this.request<GetLifecyclePolicyResponse>(
      "GetLifecyclePolicy",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Updates the specified lifecycle policy. */
  updateLifecyclePolicy(
    body: UpdateLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<UpdateLifecyclePolicyResponse> {
    const { policyId, ...rest } = body;
    const path = fillPath("/policies/{policyId}", { policyId });
    return this.request<UpdateLifecyclePolicyResponse>(
      "UpdateLifecyclePolicy",
      "PATCH",
      path,
      rest,
      options
    );
  }

  /** Lists the tags for the specified resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    const path = fillPath("/tags/{resourceArn}", { resourceArn: body.resourceArn });
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Adds the specified tags to the specified resource. */
  tagResource(
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    const path = fillPath("/tags/{resourceArn}", { resourceArn: body.resourceArn });
    return this.request<TagResourceResponse>("TagResource", "POST", path, { Tags: body.Tags }, options);
  }

  /** Removes the specified tags from the specified resource. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    const path = appendQuery(fillPath("/tags/{resourceArn}#tagKeys", {
      resourceArn: body.resourceArn,
    }), { tagKeys: body.tagKeys as QueryValue });
    return this.request<UntagResourceResponse>(
      "UntagResource",
      "DELETE",
      path,
      undefined,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DlmClientConfig = {}): DlmClient {
  return new DlmClient(config);
}
