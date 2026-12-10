/**
 * Zero-dependency TypeScript SDK for AWS Shield Advanced (API version
 * 2016-06-02).
 *
 * Every operation is a JSON POST to the service root whose `X-Amz-Target`
 * header selects the Shield action, exactly as described by the OpenAPI
 * document. Only Web Standards are used: fetch, URL, URLSearchParams, Headers
 * and AbortController.
 */

/** Loose JSON object shape used for free-form request and response payloads. */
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

/** Configuration for {@link ShieldClient}. */
export interface ShieldClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ShieldApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code: string) {
    super(message);
    this.name = "ShieldApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2016-06-02";
export const TARGET_PREFIX = "AWSShield_20160616";
export const TARGET_PATH = `/#X-Amz-Target=${TARGET_PREFIX}.`;
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://shield.${DEFAULT_REGION}.amazonaws.com`;

/** Every Shield Advanced action described by the OpenAPI document. */
export const OPERATION_IDS = [
  "AssociateDRTLogBucket",
  "AssociateDRTRole",
  "AssociateHealthCheck",
  "AssociateProactiveEngagementDetails",
  "CreateProtection",
  "CreateProtectionGroup",
  "CreateSubscription",
  "DeleteProtection",
  "DeleteProtectionGroup",
  "DeleteSubscription",
  "DescribeAttack",
  "DescribeAttackStatistics",
  "DescribeDRTAccess",
  "DescribeEmergencyContactSettings",
  "DescribeProtection",
  "DescribeProtectionGroup",
  "DescribeSubscription",
  "DisableApplicationLayerAutomaticResponse",
  "DisableProactiveEngagement",
  "DisassociateDRTLogBucket",
  "DisassociateDRTRole",
  "DisassociateHealthCheck",
  "EnableApplicationLayerAutomaticResponse",
  "EnableProactiveEngagement",
  "GetSubscriptionState",
  "ListAttacks",
  "ListProtectionGroups",
  "ListProtections",
  "ListResourcesInProtectionGroup",
  "ListTagsForResource",
  "TagResource",
  "UntagResource",
  "UpdateApplicationLayerAutomaticResponse",
  "UpdateEmergencyContactSettings",
  "UpdateProtectionGroup",
  "UpdateSubscription",
] as const;

/** Name of any Shield Advanced operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PATH}${operationId}`,
  operationId,
}));

/** One resource tag: a case-sensitive key/value pair. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** Contact information used by the Shield Response Team. */
export interface EmergencyContact {
  EmailAddress: string;
  PhoneNumber?: string;
  ContactNotes?: string;
}

/** A protected resource grouping. */
export interface ProtectionGroup {
  ProtectionGroupId?: string;
  Aggregation?: string;
  Pattern?: string;
  ResourceType?: string;
  Members?: string[];
  ProtectionGroupArn?: string;
}

/** An object that represents a resource under DDoS protection. */
export interface Protection {
  Id?: string;
  Name?: string;
  ResourceArn?: string;
  HealthCheckIds?: string[];
  ProtectionArn?: string;
}

const RETRYABLE_STATUS = new Set([429, 480, 481, 482, 483, 484, 485, 486, 487, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "InternalErrorException",
  "OptimisticLockException",
  "ThrottlingException",
  "ServiceUnavailable",
  "RequestLimitExceeded",
]);

/** Query parameters documented per operation, forwarded from the request body. */
const QUERY_PARAMS: Record<string, string[]> = {
  ListAttacks: ["MaxResults", "NextToken"],
  ListProtectionGroups: ["MaxResults", "NextToken"],
  ListProtections: ["MaxResults", "NextToken"],
  ListResourcesInProtectionGroup: ["MaxResults", "NextToken"],
};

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

function errorCode(parsed: unknown, status: number): string {
  if (parsed !== null && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const raw = record["__type"] ?? record["code"] ?? record["Code"];
    if (typeof raw === "string" && raw.length > 0) {
      const parts = raw.split("#");
      return parts[parts.length - 1] ?? raw;
    }
  }
  return `HttpStatus${status}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return Math.min(25 * 2 ** attempt, 1000);
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape it (SSRF guard).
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
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

function queryValue(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function pickQuery(operationId: string, body: unknown): Record<string, string | undefined> {
  const names = QUERY_PARAMS[operationId];
  if (names === undefined) {
    return {};
  }
  const record =
    body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const out: Record<string, string | undefined> = {};
  for (const name of names) {
    out[name] = queryValue(record[name]);
  }
  return out;
}

/**
 * Client for AWS Shield Advanced (2016-06-02).
 *
 * URL origin locking, timeouts, abort signals and retry with exponential
 * backoff live in {@link ShieldClient.call} so each operation method stays a
 * thin, typed wrapper.
 */
export class ShieldClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ShieldClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://shield.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an operation path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Invokes any Shield Advanced action by its operation id. */
  async call<T = JsonObject>(
    operationId: string,
    body: unknown = {},
    options?: RequestOptions
  ): Promise<T> {
    const path = appendQuery(`${TARGET_PATH}${operationId}`, pickQuery(operationId, body));
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body ?? {});
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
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
        const code = errorCode(parsed, response.status);
        const retryable = RETRYABLE_STATUS.has(response.status) || RETRYABLE_CODES.has(code);
        if (retryable && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ShieldApiError(
          `HTTP ${response.status} ${code} for ${operationId}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ShieldApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Authorizes the Shield Response Team to read logs from an S3 bucket. */
  associateDRTLogBucket(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("AssociateDRTLogBucket", body, options);
  }

  /** Authorizes the Shield Response Team to assume an IAM role. */
  associateDRTRole(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("AssociateDRTRole", body, options);
  }

  /** Adds Route 53 health-based detection to a protection. */
  associateHealthCheck(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("AssociateHealthCheck", body, options);
  }

  /** Initializes proactive engagement and sets the SRT contact list. */
  associateProactiveEngagementDetails(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("AssociateProactiveEngagementDetails", body, options);
  }

  /** Enables Shield Advanced for a specific resource. */
  createProtection(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateProtection", body, options);
  }

  /** Creates a grouping of protected resources handled as a collective. */
  createProtectionGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateProtectionGroup", body, options);
  }

  /** Activates Shield Advanced for an account. */
  createSubscription(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateSubscription", body, options);
  }

  /** Deletes a Shield Advanced protection. */
  deleteProtection(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteProtection", body, options);
  }

  /** Removes the specified protection group. */
  deleteProtectionGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteProtectionGroup", body, options);
  }

  /** Removes Shield Advanced from an account (deprecated by AWS). */
  deleteSubscription(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteSubscription", body, options);
  }

  /** Describes the details of a DDoS attack. */
  describeAttack(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeAttack", body, options);
  }

  /** Aggregated attack counts and volume for the last year. */
  describeAttackStatistics(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeAttackStatistics", body, options);
  }

  /** Returns the SRT role and S3 log buckets used to access the account. */
  describeDRTAccess(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeDRTAccess", body, options);
  }

  /** Lists the emergency contacts used by the SRT. */
  describeEmergencyContactSettings(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeEmergencyContactSettings", body, options);
  }

  /** Lists the details of a Protection object. */
  describeProtection(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeProtection", body, options);
  }

  /** Returns the specification for a protection group. */
  describeProtectionGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeProtectionGroup", body, options);
  }

  /** Provides details about the Shield Advanced subscription. */
  describeSubscription(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeSubscription", body, options);
  }

  /** Disables automatic application layer DDoS mitigation for a resource. */
  disableApplicationLayerAutomaticResponse(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DisableApplicationLayerAutomaticResponse", body, options);
  }

  /** Removes SRT authorization for proactive engagement. */
  disableProactiveEngagement(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DisableProactiveEngagement", body, options);
  }

  /** Removes SRT access to a specified S3 bucket. */
  disassociateDRTLogBucket(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DisassociateDRTLogBucket", body, options);
  }

  /** Removes SRT access to the account. */
  disassociateDRTRole(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DisassociateDRTRole", body, options);
  }

  /** Removes health-based detection from a protection. */
  disassociateHealthCheck(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DisassociateHealthCheck", body, options);
  }

  /** Enables automatic application layer DDoS mitigation for a resource. */
  enableApplicationLayerAutomaticResponse(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("EnableApplicationLayerAutomaticResponse", body, options);
  }

  /** Authorizes the SRT to use email and phone for proactive engagement. */
  enableProactiveEngagement(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("EnableProactiveEngagement", body, options);
  }

  /** Returns the subscription state, ACTIVE or INACTIVE. */
  getSubscriptionState(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetSubscriptionState", body, options);
  }

  /** Lists ongoing or historical DDoS attacks for a time period. */
  listAttacks(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAttacks", body, options);
  }

  /** Retrieves protection groups, optionally filtered. */
  listProtectionGroups(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListProtectionGroups", body, options);
  }

  /** Retrieves protections, optionally filtered. */
  listProtections(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListProtections", body, options);
  }

  /** Retrieves the resources included in a protection group. */
  listResourcesInProtectionGroup(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ListResourcesInProtectionGroup", body, options);
  }

  /** Gets the tags for an Amazon Resource Name (ARN) in Shield. */
  listTagsForResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTagsForResource", body, options);
  }

  /** Adds or updates tags for a resource in Shield. */
  tagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", body, options);
  }

  /** Removes tags from a resource in Shield. */
  untagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", body, options);
  }

  /** Updates the automatic application layer mitigation configuration. */
  updateApplicationLayerAutomaticResponse(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateApplicationLayerAutomaticResponse", body, options);
  }

  /** Updates the list of SRT emergency contacts. */
  updateEmergencyContactSettings(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateEmergencyContactSettings", body, options);
  }

  /** Updates an existing protection group. */
  updateProtectionGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateProtectionGroup", body, options);
  }

  /** Updates the details of an existing subscription. */
  updateSubscription(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateSubscription", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ShieldClientConfig = {}): ShieldClient {
  return new ShieldClient(config);
}
