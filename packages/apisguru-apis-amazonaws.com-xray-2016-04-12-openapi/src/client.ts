/**
 * Zero-dependency TypeScript SDK for the AWS X-Ray API
 * (`apisguru-apis-amazonaws.com-xray-2016-04-12-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * X-Ray speaks the AWS REST-JSON protocol: every operation is a `POST` to a
 * fixed URI path with a JSON body and optional query parameters.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON object value. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON-encodable value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** An empty request payload. */
export type EmptyInput = Record<string, never>;

const OP_TABLE = [
  ["BatchGetTraces", "/Traces", ["NextToken"]],
  ["CreateGroup", "/CreateGroup", []],
  ["CreateSamplingRule", "/CreateSamplingRule", []],
  ["DeleteGroup", "/DeleteGroup", []],
  ["DeleteResourcePolicy", "/DeleteResourcePolicy", []],
  ["DeleteSamplingRule", "/DeleteSamplingRule", []],
  ["GetEncryptionConfig", "/EncryptionConfig", []],
  ["GetGroup", "/GetGroup", []],
  ["GetGroups", "/Groups", ["NextToken"]],
  ["GetInsight", "/Insight", []],
  ["GetInsightEvents", "/InsightEvents", ["MaxResults", "NextToken"]],
  ["GetInsightImpactGraph", "/InsightImpactGraph", []],
  ["GetInsightSummaries", "/InsightSummaries", ["MaxResults", "NextToken"]],
  ["GetSamplingRules", "/GetSamplingRules", ["NextToken"]],
  ["GetSamplingStatisticSummaries", "/SamplingStatisticSummaries", ["NextToken"]],
  ["GetSamplingTargets", "/SamplingTargets", []],
  ["GetServiceGraph", "/ServiceGraph", ["NextToken"]],
  ["GetTimeSeriesServiceStatistics", "/TimeSeriesServiceStatistics", ["NextToken"]],
  ["GetTraceGraph", "/TraceGraph", ["NextToken"]],
  ["GetTraceSummaries", "/TraceSummaries", ["NextToken"]],
  ["ListResourcePolicies", "/ListResourcePolicies", ["NextToken"]],
  ["ListTagsForResource", "/ListTagsForResource", ["NextToken"]],
  ["PutEncryptionConfig", "/PutEncryptionConfig", []],
  ["PutResourcePolicy", "/PutResourcePolicy", []],
  ["PutTelemetryRecords", "/TelemetryRecords", []],
  ["PutTraceSegments", "/TraceSegments", []],
  ["TagResource", "/TagResource", []],
  ["UntagResource", "/UntagResource", []],
  ["UpdateGroup", "/UpdateGroup", []],
  ["UpdateSamplingRule", "/UpdateSamplingRule", []],
] as const;

/** Every operation ID defined by the X-Ray OpenAPI document. */
type OperationId = (typeof OP_TABLE)[number][0];

/** Metadata for one X-Ray operation. */
export interface OperationMetadata {
  readonly operationId: OperationId;
  readonly method: "POST";
  readonly path: string;
  /** Names of parameters that travel in the query string rather than the body. */
  readonly queryParams: readonly string[];
}

/** The full operation catalogue, in OpenAPI document order. */
export const OPERATIONS_METADATA: readonly OperationMetadata[] = OP_TABLE.map(
  ([operationId, path, queryParams]) => ({ operationId, method: "POST", path, queryParams })
);

/** Operation metadata indexed by operation ID. */
export const OPERATION_BY_ID: ReadonlyMap<string, OperationMetadata> = new Map(
  OPERATIONS_METADATA.map((operation) => [operation.operationId, operation])
);

/** Every operation ID defined by the X-Ray OpenAPI document. */
export const OPERATION_IDS: readonly OperationId[] = OPERATIONS_METADATA.map(
  (operation) => operation.operationId
);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS_METADATA.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** A tag attached to an X-Ray group or sampling rule. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** Insights configuration of a group. */
export interface InsightsConfiguration {
  readonly InsightsEnabled?: boolean;
  readonly NotificationsEnabled?: boolean;
}

/** A sampling rule definition. */
export interface SamplingRule {
  readonly RuleName?: string;
  readonly RuleARN?: string;
  readonly ResourceARN: string;
  readonly Priority: number;
  readonly FixedRate: number;
  readonly ReservoirSize: number;
  readonly ServiceName: string;
  readonly ServiceType: string;
  readonly Host: string;
  readonly HTTPMethod: string;
  readonly URLPath: string;
  readonly Version: number;
  readonly Attributes?: Readonly<Record<string, string>>;
}

/** A partial update to a sampling rule. */
export interface SamplingRuleUpdate {
  readonly RuleName?: string;
  readonly RuleARN?: string;
  readonly ResourceARN?: string;
  readonly Priority?: number;
  readonly FixedRate?: number;
  readonly ReservoirSize?: number;
  readonly ServiceName?: string;
  readonly ServiceType?: string;
  readonly Host?: string;
  readonly HTTPMethod?: string;
  readonly URLPath?: string;
  readonly Attributes?: Readonly<Record<string, string>>;
}

/** Sampling statistics reported by one service for one rule. */
export interface SamplingStatisticsDocument {
  readonly RuleName: string;
  readonly ClientID: string;
  readonly Timestamp: string;
  readonly RequestCount: number;
  readonly SampledCount: number;
  readonly BorrowCount?: number;
}

/** Telemetry uploaded by the X-Ray daemon. */
export interface TelemetryRecord {
  readonly Timestamp: string;
  readonly SegmentsReceivedCount?: number;
  readonly SegmentsSentCount?: number;
  readonly SegmentsSpilloverCount?: number;
  readonly SegmentsRejectedCount?: number;
  readonly BackendConnectionErrors?: Readonly<Record<string, number>>;
}

/** Input payloads of every operation, keyed by operation ID. */
export interface XrayInputMap {
  BatchGetTraces: { readonly TraceIds: readonly string[]; readonly NextToken?: string };
  CreateGroup: {
    readonly GroupName: string;
    readonly FilterExpression?: string;
    readonly InsightsConfiguration?: InsightsConfiguration;
    readonly Tags?: readonly Tag[];
  };
  CreateSamplingRule: { readonly SamplingRule: SamplingRule; readonly Tags?: readonly Tag[] };
  DeleteGroup: { readonly GroupName?: string; readonly GroupARN?: string };
  DeleteResourcePolicy: { readonly PolicyName: string; readonly PolicyRevisionId?: string };
  DeleteSamplingRule: { readonly RuleName?: string; readonly RuleARN?: string };
  GetEncryptionConfig: EmptyInput;
  GetGroup: { readonly GroupName?: string; readonly GroupARN?: string };
  GetGroups: { readonly NextToken?: string };
  GetInsight: { readonly InsightId: string };
  GetInsightEvents: {
    readonly InsightId: string;
    readonly MaxResults?: number;
    readonly NextToken?: string;
  };
  GetInsightImpactGraph: {
    readonly InsightId: string;
    readonly StartTime: string;
    readonly EndTime: string;
    readonly NextToken?: string;
  };
  GetInsightSummaries: {
    readonly States?: readonly ("ACTIVE" | "CLOSED")[];
    readonly GroupARN?: string;
    readonly GroupName?: string;
    readonly StartTime: string;
    readonly EndTime: string;
    readonly MaxResults?: number;
    readonly NextToken?: string;
  };
  GetSamplingRules: { readonly NextToken?: string };
  GetSamplingStatisticSummaries: { readonly NextToken?: string };
  GetSamplingTargets: { readonly SamplingStatisticsDocuments: readonly SamplingStatisticsDocument[] };
  GetServiceGraph: {
    readonly StartTime: string;
    readonly EndTime: string;
    readonly GroupName?: string;
    readonly GroupARN?: string;
    readonly NextToken?: string;
  };
  GetTimeSeriesServiceStatistics: {
    readonly StartTime: string;
    readonly EndTime: string;
    readonly GroupName?: string;
    readonly GroupARN?: string;
    readonly EntitySelectorExpression?: string;
    readonly Period?: number;
    readonly ForecastStatistics?: boolean;
    readonly NextToken?: string;
  };
  GetTraceGraph: { readonly TraceIds: readonly string[]; readonly NextToken?: string };
  GetTraceSummaries: {
    readonly StartTime: string;
    readonly EndTime: string;
    readonly TimeRangeType?: "TraceId" | "Event";
    readonly Sampling?: boolean;
    readonly SamplingStrategy?: {
      readonly Name?: "PartialScan" | "FixedRate";
      readonly Value?: number;
    };
    readonly FilterExpression?: string;
    readonly NextToken?: string;
  };
  ListResourcePolicies: { readonly NextToken?: string };
  ListTagsForResource: { readonly ResourceARN: string; readonly NextToken?: string };
  PutEncryptionConfig: { readonly KeyId?: string; readonly Type: "NONE" | "KMS" };
  PutResourcePolicy: {
    readonly PolicyName: string;
    readonly PolicyDocument: string;
    readonly PolicyRevisionId?: string;
    readonly BypassPolicyLockoutCheck?: boolean;
  };
  PutTelemetryRecords: {
    readonly TelemetryRecords: readonly TelemetryRecord[];
    readonly EC2InstanceId?: string;
    readonly Hostname?: string;
    readonly ResourceARN?: string;
  };
  PutTraceSegments: { readonly TraceSegmentDocuments: readonly string[] };
  TagResource: { readonly ResourceARN: string; readonly Tags: readonly Tag[] };
  UntagResource: { readonly ResourceARN: string; readonly TagKeys: readonly string[] };
  UpdateGroup: {
    readonly GroupName?: string;
    readonly GroupARN?: string;
    readonly FilterExpression?: string;
    readonly InsightsConfiguration?: InsightsConfiguration;
  };
  UpdateSamplingRule: { readonly SamplingRuleUpdate: SamplingRuleUpdate };
}

/** The union of every operation ID supported by this SDK. */
export type XrayOperationId = keyof XrayInputMap;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link XrayClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional X-Ray endpoint. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://xray.${region}.amazonaws.com`;
}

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

function toRecord(input: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input === null || typeof input !== "object") {
    return out;
  }
  for (const [key, value] of Object.entries(input)) {
    out[key] = value;
  }
  return out;
}

function parseBody(text: string, ok: boolean): JsonObject {
  if (text.length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === "object") {
      return parsed as JsonObject;
    }
    return { value: parsed as JsonValue };
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return { message: text };
  }
}

/**
 * Typed client for the AWS X-Ray API.
 *
 * @example
 * const client = new XrayClient({ region: "eu-west-1" });
 * const traces = await client.batchGetTraces({ TraceIds: ["1-58406520-a006649127e371903a2de979"] });
 */
export class XrayClient {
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
   * Path parameters are substituted safely and query values are appended,
   * repeating array values the way AWS REST-JSON expects.
   */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, unknown>> = {},
    query: Readonly<Record<string, unknown>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined || value === null) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      const text = String(value);
      if (/[\r\n]/.test(text)) {
        throw new Error("Invalid CRLF sequence in path parameter");
      }
      if (text.split("/").includes("..")) {
        throw new Error("Path traversal blocked");
      }
      return encodeURIComponent(text);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Typed entry point: invoke one operation with its documented input shape. */
  call<K extends XrayOperationId>(
    operationId: K,
    input: XrayInputMap[K],
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke(operationId, input, options);
  }

  /** Invoke an operation with a raw payload. */
  async invoke(
    operationId: XrayOperationId,
    input: unknown = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const operation = OPERATION_BY_ID.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const source = toRecord(input);
    const query: Record<string, unknown> = {};
    for (const name of operation.queryParams) {
      if (source[name] !== undefined) {
        query[name] = source[name];
      }
    }
    const body: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(source)) {
      if (operation.queryParams.includes(key)) continue;
      if (value === undefined) continue;
      body[key] = value;
    }

    const url = this.buildUrl(operation.path, {}, query);
    const payload = JSON.stringify(body);

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method: operation.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${operation.method} ${operation.path}`,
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${operation.method} ${operation.path}`);
  }

  batchGetTraces(input: XrayInputMap["BatchGetTraces"]): Promise<JsonObject> {
    return this.call("BatchGetTraces", input);
  }

  createGroup(input: XrayInputMap["CreateGroup"]): Promise<JsonObject> {
    return this.call("CreateGroup", input);
  }

  createSamplingRule(input: XrayInputMap["CreateSamplingRule"]): Promise<JsonObject> {
    return this.call("CreateSamplingRule", input);
  }

  deleteGroup(input: XrayInputMap["DeleteGroup"] = {}): Promise<JsonObject> {
    return this.call("DeleteGroup", input);
  }

  deleteResourcePolicy(input: XrayInputMap["DeleteResourcePolicy"]): Promise<JsonObject> {
    return this.call("DeleteResourcePolicy", input);
  }

  deleteSamplingRule(input: XrayInputMap["DeleteSamplingRule"] = {}): Promise<JsonObject> {
    return this.call("DeleteSamplingRule", input);
  }

  getEncryptionConfig(input: XrayInputMap["GetEncryptionConfig"] = {}): Promise<JsonObject> {
    return this.call("GetEncryptionConfig", input);
  }

  getGroup(input: XrayInputMap["GetGroup"] = {}): Promise<JsonObject> {
    return this.call("GetGroup", input);
  }

  getGroups(input: XrayInputMap["GetGroups"] = {}): Promise<JsonObject> {
    return this.call("GetGroups", input);
  }

  getInsight(input: XrayInputMap["GetInsight"]): Promise<JsonObject> {
    return this.call("GetInsight", input);
  }

  getInsightEvents(input: XrayInputMap["GetInsightEvents"]): Promise<JsonObject> {
    return this.call("GetInsightEvents", input);
  }

  getInsightImpactGraph(input: XrayInputMap["GetInsightImpactGraph"]): Promise<JsonObject> {
    return this.call("GetInsightImpactGraph", input);
  }

  getInsightSummaries(input: XrayInputMap["GetInsightSummaries"]): Promise<JsonObject> {
    return this.call("GetInsightSummaries", input);
  }

  getSamplingRules(input: XrayInputMap["GetSamplingRules"] = {}): Promise<JsonObject> {
    return this.call("GetSamplingRules", input);
  }

  getSamplingStatisticSummaries(
    input: XrayInputMap["GetSamplingStatisticSummaries"] = {}
  ): Promise<JsonObject> {
    return this.call("GetSamplingStatisticSummaries", input);
  }

  getSamplingTargets(input: XrayInputMap["GetSamplingTargets"]): Promise<JsonObject> {
    return this.call("GetSamplingTargets", input);
  }

  getServiceGraph(input: XrayInputMap["GetServiceGraph"]): Promise<JsonObject> {
    return this.call("GetServiceGraph", input);
  }

  getTimeSeriesServiceStatistics(
    input: XrayInputMap["GetTimeSeriesServiceStatistics"]
  ): Promise<JsonObject> {
    return this.call("GetTimeSeriesServiceStatistics", input);
  }

  getTraceGraph(input: XrayInputMap["GetTraceGraph"]): Promise<JsonObject> {
    return this.call("GetTraceGraph", input);
  }

  getTraceSummaries(input: XrayInputMap["GetTraceSummaries"]): Promise<JsonObject> {
    return this.call("GetTraceSummaries", input);
  }

  listResourcePolicies(input: XrayInputMap["ListResourcePolicies"] = {}): Promise<JsonObject> {
    return this.call("ListResourcePolicies", input);
  }

  listTagsForResource(input: XrayInputMap["ListTagsForResource"]): Promise<JsonObject> {
    return this.call("ListTagsForResource", input);
  }

  putEncryptionConfig(input: XrayInputMap["PutEncryptionConfig"]): Promise<JsonObject> {
    return this.call("PutEncryptionConfig", input);
  }

  putResourcePolicy(input: XrayInputMap["PutResourcePolicy"]): Promise<JsonObject> {
    return this.call("PutResourcePolicy", input);
  }

  putTelemetryRecords(input: XrayInputMap["PutTelemetryRecords"]): Promise<JsonObject> {
    return this.call("PutTelemetryRecords", input);
  }

  putTraceSegments(input: XrayInputMap["PutTraceSegments"]): Promise<JsonObject> {
    return this.call("PutTraceSegments", input);
  }

  tagResource(input: XrayInputMap["TagResource"]): Promise<JsonObject> {
    return this.call("TagResource", input);
  }

  untagResource(input: XrayInputMap["UntagResource"]): Promise<JsonObject> {
    return this.call("UntagResource", input);
  }

  updateGroup(input: XrayInputMap["UpdateGroup"] = {}): Promise<JsonObject> {
    return this.call("UpdateGroup", input);
  }

  updateSamplingRule(input: XrayInputMap["UpdateSamplingRule"]): Promise<JsonObject> {
    return this.call("UpdateSamplingRule", input);
  }
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Convenience factory mirroring `new XrayClient(options)`. */
export function createClient(options: ClientOptions = {}): XrayClient {
  return new XrayClient(options);
}
