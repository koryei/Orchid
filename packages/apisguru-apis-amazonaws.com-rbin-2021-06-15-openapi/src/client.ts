/**
 * Zero-dependency TypeScript SDK for the Amazon Recycle Bin API (2021-06-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps to one entry of {@link SDK_ENDPOINTS},
 * mirroring the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-rbin-2021-06-15-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link RecycleBinClient}. */
export interface RecycleBinClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RecycleBinApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RecycleBinApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://rbin.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Retention rule identifier, 11 alphanumeric characters. */
export type RuleIdentifier = string;
/** Amazon Resource Name of a retention rule. */
export type RuleArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Resource type retained by a rule. */
export type ResourceType = "EBS_SNAPSHOT" | "EC2_IMAGE";
/** Lock state of a retention rule. */
export type LockState = "locked" | "pending_unlock" | "unlocked";
/** Lifecycle status of a retention rule. */
export type RuleStatus = "pending" | "available";
/** Time unit for the retention period. */
export type RetentionPeriodUnit = "DAYS";
/** Time unit for the unlock delay. */
export type UnlockDelayUnit = "DAYS";
/** ISO-8601 timestamp. */
export type TimeStamp = string;

/** A tag key/value pair. */
export interface Tag {
  Key: string;
  Value: string;
}

/** A resource tag key/value pair used to select resources. */
export interface ResourceTag {
  ResourceTagKey: string;
  ResourceTagValue?: string;
}

/** How long a retention rule retains resources. */
export interface RetentionPeriod {
  RetentionPeriodValue: number;
  RetentionPeriodUnit: RetentionPeriodUnit;
}

/** Delay before a retention rule can be modified after unlocking. */
export interface UnlockDelay {
  UnlockDelayValue: number;
  UnlockDelayUnit: UnlockDelayUnit;
}

/** Lock configuration of a retention rule. */
export interface LockConfiguration {
  UnlockDelay: UnlockDelay;
}

/** Summary of a retention rule returned by {@link RecycleBinClient.listRules}. */
export interface RuleSummary {
  Identifier?: RuleIdentifier;
  Description?: string;
  RetentionPeriod?: RetentionPeriod;
  LockState?: LockState;
}

export interface CreateRuleRequest extends JsonObject {
  RetentionPeriod: RetentionPeriod;
  ResourceType: ResourceType;
  Description?: string;
  Tags?: Tag[];
  ResourceTags?: ResourceTag[];
  LockConfiguration?: LockConfiguration;
}

export interface CreateRuleResponse extends JsonObject {
  Identifier?: RuleIdentifier;
  RetentionPeriod?: RetentionPeriod;
  Description?: string;
  Tags?: Tag[];
  ResourceType?: ResourceType;
  ResourceTags?: ResourceTag[];
  Status?: RuleStatus;
  LockConfiguration?: LockConfiguration;
  LockState?: LockState;
}

export type DeleteRuleResponse = JsonObject;

export interface GetRuleResponse extends JsonObject {
  Identifier?: RuleIdentifier;
  Description?: string;
  ResourceType?: ResourceType;
  RetentionPeriod?: RetentionPeriod;
  ResourceTags?: ResourceTag[];
  Status?: RuleStatus;
  LockConfiguration?: LockConfiguration;
  LockState?: LockState;
  LockEndTime?: TimeStamp;
}

export interface UpdateRuleRequest extends JsonObject {
  RetentionPeriod?: RetentionPeriod;
  Description?: string;
  ResourceType?: ResourceType;
  ResourceTags?: ResourceTag[];
}

export interface UpdateRuleResponse extends JsonObject {
  Identifier?: RuleIdentifier;
  RetentionPeriod?: RetentionPeriod;
  Description?: string;
  ResourceType?: ResourceType;
  ResourceTags?: ResourceTag[];
  Status?: RuleStatus;
  LockState?: LockState;
  LockEndTime?: TimeStamp;
}

export interface ListRulesRequest extends JsonObject {
  ResourceType: ResourceType;
  MaxResults?: number;
  NextToken?: NextToken;
  ResourceTags?: ResourceTag[];
  LockState?: LockState;
}

export interface ListRulesResponse extends JsonObject {
  Rules?: RuleSummary[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

export interface TagResourceRequest extends JsonObject {
  Tags: Tag[];
}

export type TagResourceResponse = JsonObject;

export interface LockRuleRequest extends JsonObject {
  LockConfiguration: LockConfiguration;
}

export interface LockRuleResponse extends JsonObject {
  Identifier?: RuleIdentifier;
  Description?: string;
  ResourceType?: ResourceType;
  RetentionPeriod?: RetentionPeriod;
  ResourceTags?: ResourceTag[];
  Status?: RuleStatus;
  LockConfiguration?: LockConfiguration;
  LockState?: LockState;
}

export interface UnlockRuleResponse extends JsonObject {
  Identifier?: RuleIdentifier;
  Description?: string;
  ResourceType?: ResourceType;
  RetentionPeriod?: RetentionPeriod;
  ResourceTags?: ResourceTag[];
  Status?: RuleStatus;
  LockConfiguration?: LockConfiguration;
  LockState?: LockState;
  LockEndTime?: TimeStamp;
}

export type UntagResourceResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK, exactly as the OpenAPI spec declares them. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/rules", operationId: "CreateRule" },
  { method: "DELETE", path: "/rules/{identifier}", operationId: "DeleteRule" },
  { method: "GET", path: "/rules/{identifier}", operationId: "GetRule" },
  { method: "PATCH", path: "/rules/{identifier}", operationId: "UpdateRule" },
  { method: "POST", path: "/list-rules", operationId: "ListRules" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "PATCH", path: "/rules/{identifier}/lock", operationId: "LockRule" },
  { method: "PATCH", path: "/rules/{identifier}/unlock", operationId: "UnlockRule" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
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

interface RequestInit_ {
  method: string;
  path: string;
  body?: JsonObject;
}

/**
 * Client for the Amazon Recycle Bin API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class RecycleBinClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RecycleBinClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://rbin.${region}.amazonaws.com`).replace(/\/+$/, "");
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
    const hashAt = path.indexOf("#");
    const requestPath = hashAt < 0 ? path : path.slice(0, hashAt);
    return resolveSameOrigin(this.baseUrl, requestPath);
  }

  private async request<T>(init: RequestInit_, options?: RequestOptions): Promise<T> {
    const url = this.buildUrl(init.path);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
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
        const fetchInit: RequestInit = {
          method: init.method,
          headers,
          signal: controller.signal,
        };
        if (payload !== undefined) {
          fetchInit.body = payload;
        }
        const response = await this.fetchImpl(url, fetchInit);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RecycleBinApiError(
          `HTTP ${response.status} for ${init.method} ${init.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RecycleBinApiError) {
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

  /** Creates a Recycle Bin retention rule. */
  createRule(body: CreateRuleRequest, options?: RequestOptions): Promise<CreateRuleResponse> {
    return this.request<CreateRuleResponse>({ method: "POST", path: "/rules", body }, options);
  }

  /** Deletes a Recycle Bin retention rule. */
  deleteRule(identifier: RuleIdentifier, options?: RequestOptions): Promise<DeleteRuleResponse> {
    return this.request<DeleteRuleResponse>(
      { method: "DELETE", path: fillPath("/rules/{identifier}", { identifier }) },
      options
    );
  }

  /** Gets information about a Recycle Bin retention rule. */
  getRule(identifier: RuleIdentifier, options?: RequestOptions): Promise<GetRuleResponse> {
    return this.request<GetRuleResponse>(
      { method: "GET", path: fillPath("/rules/{identifier}", { identifier }) },
      options
    );
  }

  /** Updates an existing Recycle Bin retention rule. */
  updateRule(
    identifier: RuleIdentifier,
    body: UpdateRuleRequest,
    options?: RequestOptions
  ): Promise<UpdateRuleResponse> {
    return this.request<UpdateRuleResponse>(
      { method: "PATCH", path: fillPath("/rules/{identifier}", { identifier }), body },
      options
    );
  }

  /** Lists the Recycle Bin retention rules in the region. */
  listRules(body: ListRulesRequest, options?: RequestOptions): Promise<ListRulesResponse> {
    const path = appendQuery("/list-rules", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListRulesResponse>({ method: "POST", path, body }, options);
  }

  /** Lists the tags assigned to a retention rule. */
  listTagsForResource(
    resourceArn: RuleArn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      { method: "GET", path: fillPath("/tags/{resourceArn}", { resourceArn }) },
      options
    );
  }

  /** Assigns tags to the specified retention rule. */
  tagResource(
    resourceArn: RuleArn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      { method: "POST", path: fillPath("/tags/{resourceArn}", { resourceArn }), body },
      options
    );
  }

  /** Locks a retention rule so it can't be modified or deleted. */
  lockRule(
    identifier: RuleIdentifier,
    body: LockRuleRequest,
    options?: RequestOptions
  ): Promise<LockRuleResponse> {
    return this.request<LockRuleResponse>(
      { method: "PATCH", path: fillPath("/rules/{identifier}/lock", { identifier }), body },
      options
    );
  }

  /** Unlocks a retention rule. */
  unlockRule(identifier: RuleIdentifier, options?: RequestOptions): Promise<UnlockRuleResponse> {
    return this.request<UnlockRuleResponse>(
      { method: "PATCH", path: fillPath("/rules/{identifier}/unlock", { identifier }) },
      options
    );
  }

  /** Unassigns tags from a retention rule. */
  untagResource(
    resourceArn: RuleArn,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    const path = appendQuery(fillPath("/tags/{resourceArn}", { resourceArn }), { tagKeys });
    return this.request<UntagResourceResponse>({ method: "DELETE", path }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RecycleBinClientConfig = {}): RecycleBinClient {
  return new RecycleBinClient(config);
}
