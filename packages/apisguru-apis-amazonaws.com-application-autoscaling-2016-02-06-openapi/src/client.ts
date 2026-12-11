/**
 * Zero-dependency TypeScript SDK for AWS Application Auto Scaling.
 *
 * Every operation is a `POST /#X-Amz-Target=AnyScaleFrontendService.<Op>` with
 * an `X-Amz-Target` header and a JSON body (AWS JSON 1.1). Requests are
 * hardened: origin-pinned URLs, traversal-free paths, CRLF-free headers,
 * bounded payload inspection and credential redaction.
 *
 * All public types live in `./types` and are re-exported here.
 */

import { describeHttpError } from "./error-message";
import {
  MAX_PAYLOAD_LENGTH,
  assertHeaderName,
  assertSameOrigin,
  assertSafePayload,
  encodePath,
  encodeQueryValue,
  safeJsonParse,
  sanitizeHeaderValue,
} from "./hardening";
import { retryDelayMs } from "./retry-policy";
import type {
  CallOptions,
  ClientOptions,
  DeleteScalingPolicyParams,
  DeleteScheduledActionParams,
  DeregisterScalableTargetParams,
  DescribeScalableTargetsParams,
  DescribeScalableTargetsResponse,
  DescribeScalingActivitiesParams,
  DescribeScalingActivitiesResponse,
  DescribeScalingPoliciesParams,
  DescribeScalingPoliciesResponse,
  DescribeScheduledActionsParams,
  DescribeScheduledActionsResponse,
  EndpointSpec,
  FetchLike,
  JsonObject,
  ListTagsForResourceParams,
  ListTagsForResourceResponse,
  PutScalingPolicyParams,
  PutScalingPolicyResponse,
  PutScheduledActionParams,
  QueryValue,
  RegisterScalableTargetParams,
  RegisterScalableTargetResponse,
  TagResourceParams,
  UntagResourceParams,
} from "./types";

export * from "./types";
export * from "./hardening";
export * from "./error-message";
export * from "./retry-policy";

/** Prefix of the `X-Amz-Target` header used by every operation. */
export const TARGET_PREFIX = "AnyScaleFrontendService";

/** Content type of the AWS JSON 1.1 wire protocol. */
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";

/** Path template for an operation: the whole API is one JSON-RPC style endpoint. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Operation ids of every OpenAPI operation, in document order. */
const OPS: readonly string[] = [
  "DeleteScalingPolicy",
  "DeleteScheduledAction",
  "DeregisterScalableTarget",
  "DescribeScalableTargets",
  "DescribeScalingActivities",
  "DescribeScalingPolicies",
  "DescribeScheduledActions",
  "ListTagsForResource",
  "PutScalingPolicy",
  "PutScheduledAction",
  "RegisterScalableTarget",
  "TagResource",
  "UntagResource",
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Validation directives per operation (see {@link CHECKS}). */
const VALIDATION: Readonly<Record<string, string>> = {
  DeleteScalingPolicy: "pr",
  DeleteScheduledAction: "sr",
  DeregisterScalableTarget: "r",
  DescribeScalableTargets: "m",
  DescribeScalingActivities: "mi",
  DescribeScalingPolicies: "mi",
  DescribeScheduledActions: "mi",
  ListTagsForResource: "a",
  PutScalingPolicy: "pr",
  PutScheduledAction: "sr",
  RegisterScalableTarget: "rc",
  TagResource: "at",
  UntagResource: "ak",
};

interface RequestOptions {
  readonly body?: JsonObject;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_RESULTS_LIMIT = 50;
const MAX_NAME = 256;
const MAX_RESOURCE_ID = 1600;
const MAX_TAG_KEY = 128;
const MAX_TAG_VALUE = 256;
const MAX_QUERY_VALUE_LENGTH = 4096;
const ARN_PATTERN = /^arn:.+:application-autoscaling:.+:[0-9]+:scalable-target\/[a-zA-Z0-9-]+$/;
const SECRET_HEADER_PATTERN = /token|secret|password|credential|authorization|signature|key|session/i;

function assertText(value: unknown, field: string, max: number): void {
  if (typeof value !== "string" || value.length < 1) {
    throw new RangeError(`${field} is required`);
  }
  if (value.length > max) {
    throw new RangeError(`${field} must be at most ${max} characters`);
  }
}

function assertArn(value: unknown): void {
  if (typeof value !== "string" || !ARN_PATTERN.test(value)) {
    throw new TypeError(
      "ResourceARN must match ^arn:.+:application-autoscaling:.+:[0-9]+:scalable-target/[a-zA-Z0-9-]+$"
    );
  }
}

function assertMaxResults(value: unknown): void {
  if (value === undefined) {
    return;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > MAX_RESULTS_LIMIT) {
    throw new RangeError(`MaxResults must be an integer between 1 and ${MAX_RESULTS_LIMIT}`);
  }
}

function assertTags(value: unknown): void {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Tags must be a map of tag keys to tag values");
  }
  for (const [key, tagValue] of Object.entries(value)) {
    assertText(key, "tag key", MAX_TAG_KEY);
    if (typeof tagValue !== "string" || tagValue.length > MAX_TAG_VALUE) {
      throw new RangeError(`tag value must be at most ${MAX_TAG_VALUE} characters`);
    }
  }
}

function assertTagKeys(value: unknown): void {
  if (!Array.isArray(value) || value.length === 0) {
    throw new RangeError("TagKeys must contain at least one tag key");
  }
  for (const key of value) {
    assertText(key, "tag key", MAX_TAG_KEY);
  }
}

function assertCapacity(value: unknown, field: string): void {
  if (value === undefined) {
    return;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new RangeError(`${field} must be a non-negative integer`);
  }
}

/** Per-directive parameter checks referenced by {@link VALIDATION}. */
const CHECKS: Readonly<Record<string, (params: JsonObject) => void>> = {
  p: (p) => assertText(p.PolicyName, "PolicyName", MAX_NAME),
  s: (p) => assertText(p.ScheduledActionName, "ScheduledActionName", MAX_NAME),
  r: (p) => assertText(p.ResourceId, "ResourceId", MAX_RESOURCE_ID),
  a: (p) => assertArn(p.ResourceARN),
  t: (p) => assertTags(p.Tags),
  k: (p) => assertTagKeys(p.TagKeys),
  m: (p) => assertMaxResults(p.MaxResults),
  i: (p) => {
    if (p.ResourceId !== undefined) {
      assertText(p.ResourceId, "ResourceId", MAX_RESOURCE_ID);
    }
  },
  c: (p) => {
    assertCapacity(p.MinCapacity, "MinCapacity");
    assertCapacity(p.MaxCapacity, "MaxCapacity");
  },
};

function validate(operationId: string, params: JsonObject): void {
  for (const code of VALIDATION[operationId] ?? "") {
    CHECKS[code]?.(params);
  }
}

function defaultBaseUrl(region: string): string {
  return `https://application-autoscaling.${region}.amazonaws.com`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortError(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  return reason instanceof Error ? reason : new Error("Request aborted");
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return safeJsonParse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Values of credential-bearing headers, used to scrub error messages. */
function collectSecrets(headers: Readonly<Record<string, string>>): readonly string[] {
  return Object.entries(headers)
    .filter(([key, value]) => SECRET_HEADER_PATTERN.test(key) && value.length >= 4)
    .map(([, value]) => value);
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

/**
 * Typed client for AWS Application Auto Scaling.
 *
 * @example
 * const client = new ApplicationAutoScalingClient({ region: "eu-west-1" });
 * const targets = await client.describeScalableTargets({ ServiceNamespace: "ecs" });
 */
export class ApplicationAutoScalingClient {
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const relative = encodePath(pathTemplate.startsWith("/") ? pathTemplate : `/${pathTemplate}`);
    const url = new URL(`${base}${relative}`);
    assertSameOrigin(origin, url);
    for (const [key, raw] of Object.entries(query)) {
      if (raw === undefined || raw === null || raw === "") {
        continue;
      }
      const value = encodeQueryValue(key, String(raw));
      if (value.length > MAX_QUERY_VALUE_LENGTH) {
        throw new RangeError(`Query parameter ${key} must be at most ${MAX_QUERY_VALUE_LENGTH} characters`);
      }
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Invoke any operation by its OpenAPI operation id. */
  async call<T>(operationId: string, body: JsonObject = {}, options: CallOptions = {}): Promise<T> {
    if (!SDK_ENDPOINTS.some((entry) => entry.operationId === operationId)) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(operationId, { body, headers: options.headers, signal: options.signal });
  }

  /** `DeleteScalingPolicy` - deletes a scaling policy for a scalable target. */
  async deleteScalingPolicy(params: DeleteScalingPolicyParams): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteScalingPolicy", params);
  }

  /** `DeleteScheduledAction` - deletes a scheduled action for a scalable target. */
  async deleteScheduledAction(params: DeleteScheduledActionParams): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteScheduledAction", params);
  }

  /** `DeregisterScalableTarget` - deregisters a scalable target. */
  async deregisterScalableTarget(params: DeregisterScalableTargetParams): Promise<JsonObject> {
    return this.send<JsonObject>("DeregisterScalableTarget", params);
  }

  /** `DescribeScalableTargets` - lists scalable targets in a namespace. */
  async describeScalableTargets(
    params: DescribeScalableTargetsParams
  ): Promise<DescribeScalableTargetsResponse> {
    return this.send<DescribeScalableTargetsResponse>("DescribeScalableTargets", params);
  }

  /** `DescribeScalingActivities` - lists scaling activities in a namespace. */
  async describeScalingActivities(
    params: DescribeScalingActivitiesParams
  ): Promise<DescribeScalingActivitiesResponse> {
    return this.send<DescribeScalingActivitiesResponse>("DescribeScalingActivities", params);
  }

  /** `DescribeScalingPolicies` - lists scaling policies in a namespace. */
  async describeScalingPolicies(
    params: DescribeScalingPoliciesParams
  ): Promise<DescribeScalingPoliciesResponse> {
    return this.send<DescribeScalingPoliciesResponse>("DescribeScalingPolicies", params);
  }

  /** `DescribeScheduledActions` - lists scheduled actions in a namespace. */
  async describeScheduledActions(
    params: DescribeScheduledActionsParams
  ): Promise<DescribeScheduledActionsResponse> {
    return this.send<DescribeScheduledActionsResponse>("DescribeScheduledActions", params);
  }

  /** `ListTagsForResource` - returns the tags of a scalable target. */
  async listTagsForResource(params: ListTagsForResourceParams): Promise<ListTagsForResourceResponse> {
    return this.send<ListTagsForResourceResponse>("ListTagsForResource", params);
  }

  /** `PutScalingPolicy` - creates or updates a scaling policy. */
  async putScalingPolicy(params: PutScalingPolicyParams): Promise<PutScalingPolicyResponse> {
    return this.send<PutScalingPolicyResponse>("PutScalingPolicy", params);
  }

  /** `PutScheduledAction` - creates or updates a scheduled action. */
  async putScheduledAction(params: PutScheduledActionParams): Promise<JsonObject> {
    return this.send<JsonObject>("PutScheduledAction", params);
  }

  /** `RegisterScalableTarget` - registers or updates a scalable target. */
  async registerScalableTarget(
    params: RegisterScalableTargetParams
  ): Promise<RegisterScalableTargetResponse> {
    return this.send<RegisterScalableTargetResponse>("RegisterScalableTarget", params);
  }

  /** `TagResource` - tags a scalable target. */
  async tagResource(params: TagResourceParams): Promise<JsonObject> {
    return this.send<JsonObject>("TagResource", params);
  }

  /** `UntagResource` - removes tags from a scalable target. */
  async untagResource(params: UntagResourceParams): Promise<JsonObject> {
    return this.send<JsonObject>("UntagResource", params);
  }

  /** Validate, split and send one operation's parameters. */
  private async send<T>(operationId: string, params: object): Promise<T> {
    const values = params as unknown as JsonObject;
    validate(operationId, values);
    const body: JsonObject = {};
    for (const [key, value] of Object.entries(values)) {
      if (key !== "headers" && key !== "signal" && value !== undefined) {
        body[key] = value;
      }
    }
    return this.request<T>(operationId, {
      body,
      query: {
        MaxResults: body.MaxResults as QueryValue,
        NextToken: body.NextToken as QueryValue,
      },
      headers: values.headers as Record<string, string> | undefined,
      signal: values.signal as AbortSignal | undefined,
    });
  }

  private async request<T>(operationId: string, init: RequestOptions = {}): Promise<T> {
    const path = targetPath(operationId);
    const body = init.body ?? {};
    assertSafePayload(body);
    const payload = JSON.stringify(body);
    if (payload.length > MAX_PAYLOAD_LENGTH) {
      throw new RangeError(`Request payload must be at most ${MAX_PAYLOAD_LENGTH} characters`);
    }
    const url = this.buildUrl(path, init.query);
    const merged: Record<string, string> = { ...this.headers, ...(init.headers ?? {}) };
    for (const [name, value] of Object.entries(merged)) {
      assertHeaderName(name);
      sanitizeHeaderValue(value);
    }
    const secrets = collectSecrets(merged);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (init.signal?.aborted) {
        throw abortError(init.signal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(merged);
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return (parsed === undefined ? {} : parsed) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(response.headers.get("Retry-After"), attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          describeHttpError(parsed, `HTTP ${response.status} for POST ${operationId}`, secrets),
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: POST ${path}`);
  }
}

/** Convenience factory mirroring `new ApplicationAutoScalingClient(options)`. */
export function createClient(options: ClientOptions = {}): ApplicationAutoScalingClient {
  return new ApplicationAutoScalingClient(options);
}
