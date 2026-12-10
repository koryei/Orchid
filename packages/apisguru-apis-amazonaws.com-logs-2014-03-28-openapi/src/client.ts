/**
 * Zero-dependency TypeScript SDK for Amazon CloudWatch Logs
 * (`apisguru-apis-amazonaws.com-logs-2014-03-28-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * CloudWatch Logs speaks the AWS JSON 1.1 protocol: every operation is a
 * `POST` to the service root with the operation selected by `X-Amz-Target`.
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

/** Service target prefix used in the `X-Amz-Target` header. */
const TARGET_PREFIX = "Logs_20140328.";

/** Build the OpenAPI path (an `X-Amz-Target` URI fragment) for an operation. */
function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
}

/** Every operation ID defined by the CloudWatch Logs OpenAPI document. */
export const OPERATION_IDS = [
  "AssociateKmsKey",
  "CancelExportTask",
  "CreateExportTask",
  "CreateLogGroup",
  "CreateLogStream",
  "DeleteAccountPolicy",
  "DeleteDataProtectionPolicy",
  "DeleteDestination",
  "DeleteLogGroup",
  "DeleteLogStream",
  "DeleteMetricFilter",
  "DeleteQueryDefinition",
  "DeleteResourcePolicy",
  "DeleteRetentionPolicy",
  "DeleteSubscriptionFilter",
  "DescribeAccountPolicies",
  "DescribeDestinations",
  "DescribeExportTasks",
  "DescribeLogGroups",
  "DescribeLogStreams",
  "DescribeMetricFilters",
  "DescribeQueries",
  "DescribeQueryDefinitions",
  "DescribeResourcePolicies",
  "DescribeSubscriptionFilters",
  "DisassociateKmsKey",
  "FilterLogEvents",
  "GetDataProtectionPolicy",
  "GetLogEvents",
  "GetLogGroupFields",
  "GetLogRecord",
  "GetQueryResults",
  "ListTagsForResource",
  "ListTagsLogGroup",
  "PutAccountPolicy",
  "PutDataProtectionPolicy",
  "PutDestination",
  "PutDestinationPolicy",
  "PutLogEvents",
  "PutMetricFilter",
  "PutQueryDefinition",
  "PutResourcePolicy",
  "PutRetentionPolicy",
  "PutSubscriptionFilter",
  "StartQuery",
  "StopQuery",
  "TagLogGroup",
  "TagResource",
  "TestMetricFilter",
  "UntagLogGroup",
  "UntagResource",
] as const;

/** Union of all CloudWatch Logs operation IDs. */
export type LogsOperationId = (typeof OPERATION_IDS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A tag map, as accepted by the tagging operations. */
export type Tags = Readonly<Record<string, string>>;

/** A log event to ingest through `PutLogEvents`. */
export interface InputLogEvent {
  readonly timestamp: number;
  readonly message: string;
}

/** A metric transformation attached to a metric filter. */
export interface MetricTransformation {
  readonly metricName: string;
  readonly metricNamespace: string;
  readonly metricValue: string;
  readonly defaultValue?: number;
  readonly dimensions?: Readonly<Record<string, string>>;
  readonly unit?: string;
}

/** Input payloads of every operation, keyed by operation ID. */
export interface LogsInputMap {
  AssociateKmsKey: {
    readonly kmsKeyId: string;
    readonly logGroupName?: string;
    readonly resourceIdentifier?: string;
  };
  CancelExportTask: { readonly taskId: string };
  CreateExportTask: {
    readonly logGroupName: string;
    readonly from: number;
    readonly to: number;
    readonly destination: string;
    readonly taskName?: string;
    readonly logStreamNamePrefix?: string;
    readonly destinationPrefix?: string;
  };
  CreateLogGroup: {
    readonly logGroupName: string;
    readonly kmsKeyId?: string;
    readonly tags?: Tags;
  };
  CreateLogStream: { readonly logGroupName: string; readonly logStreamName: string };
  DeleteAccountPolicy: { readonly policyName: string; readonly policyType: string };
  DeleteDataProtectionPolicy: { readonly logGroupIdentifier: string };
  DeleteDestination: { readonly destinationName: string };
  DeleteLogGroup: { readonly logGroupName: string };
  DeleteLogStream: { readonly logGroupName: string; readonly logStreamName: string };
  DeleteMetricFilter: { readonly logGroupName: string; readonly filterName: string };
  DeleteQueryDefinition: { readonly queryDefinitionId: string };
  DeleteResourcePolicy: { readonly policyName?: string };
  DeleteRetentionPolicy: { readonly logGroupName: string };
  DeleteSubscriptionFilter: { readonly logGroupName: string; readonly filterName: string };
  DescribeAccountPolicies: {
    readonly policyType: string;
    readonly policyName?: string;
    readonly accountIdentifiers?: readonly string[];
  };
  DescribeDestinations: {
    readonly DestinationNamePrefix?: string;
    readonly nextToken?: string;
    readonly limit?: number;
  };
  DescribeExportTasks: {
    readonly taskId?: string;
    readonly statusCode?: string;
    readonly nextToken?: string;
    readonly limit?: number;
  };
  DescribeLogGroups: {
    readonly accountIdentifiers?: readonly string[];
    readonly logGroupNamePrefix?: string;
    readonly logGroupNamePattern?: string;
    readonly nextToken?: string;
    readonly limit?: number;
    readonly includeLinkedAccounts?: boolean;
  };
  DescribeLogStreams: {
    readonly logGroupName?: string;
    readonly logGroupIdentifier?: string;
    readonly logStreamNamePrefix?: string;
    readonly orderBy?: string;
    readonly descending?: boolean;
    readonly nextToken?: string;
    readonly limit?: number;
  };
  DescribeMetricFilters: {
    readonly logGroupName?: string;
    readonly filterNamePrefix?: string;
    readonly nextToken?: string;
    readonly limit?: number;
    readonly metricName?: string;
    readonly metricNamespace?: string;
  };
  DescribeQueries: {
    readonly logGroupName?: string;
    readonly status?: string;
    readonly maxResults?: number;
    readonly nextToken?: string;
  };
  DescribeQueryDefinitions: {
    readonly queryDefinitionNamePrefix?: string;
    readonly maxResults?: number;
    readonly nextToken?: string;
  };
  DescribeResourcePolicies: { readonly nextToken?: string; readonly limit?: number };
  DescribeSubscriptionFilters: {
    readonly logGroupName: string;
    readonly filterNamePrefix?: string;
    readonly nextToken?: string;
    readonly limit?: number;
  };
  DisassociateKmsKey: { readonly logGroupName?: string; readonly resourceIdentifier?: string };
  FilterLogEvents: {
    readonly logGroupName?: string;
    readonly logGroupIdentifier?: string;
    readonly logStreamNames?: readonly string[];
    readonly logStreamNamePrefix?: string;
    readonly startTime?: number;
    readonly endTime?: number;
    readonly filterPattern?: string;
    readonly nextToken?: string;
    readonly limit?: number;
    readonly interleaved?: boolean;
    readonly unmask?: boolean;
  };
  GetDataProtectionPolicy: { readonly logGroupIdentifier: string };
  GetLogEvents: {
    readonly logStreamName: string;
    readonly logGroupName?: string;
    readonly logGroupIdentifier?: string;
    readonly startTime?: number;
    readonly endTime?: number;
    readonly nextToken?: string;
    readonly limit?: number;
    readonly startFromHead?: boolean;
    readonly unmask?: boolean;
  };
  GetLogGroupFields: {
    readonly logGroupName?: string;
    readonly time?: number;
    readonly logGroupIdentifier?: string;
  };
  GetLogRecord: { readonly logRecordPointer: string; readonly unmask?: boolean };
  GetQueryResults: { readonly queryId: string };
  ListTagsForResource: { readonly resourceArn: string };
  ListTagsLogGroup: { readonly logGroupName: string };
  PutAccountPolicy: {
    readonly policyName: string;
    readonly policyDocument: string;
    readonly policyType: string;
    readonly scope?: string;
  };
  PutDataProtectionPolicy: {
    readonly logGroupIdentifier: string;
    readonly policyDocument: string;
  };
  PutDestination: {
    readonly destinationName: string;
    readonly targetArn: string;
    readonly roleArn: string;
    readonly tags?: Tags;
  };
  PutDestinationPolicy: {
    readonly destinationName: string;
    readonly accessPolicy: string;
    readonly forceUpdate?: boolean;
  };
  PutLogEvents: {
    readonly logGroupName: string;
    readonly logStreamName: string;
    readonly logEvents: readonly InputLogEvent[];
    readonly sequenceToken?: string;
  };
  PutMetricFilter: {
    readonly logGroupName: string;
    readonly filterName: string;
    readonly filterPattern: string;
    readonly metricTransformations: readonly MetricTransformation[];
  };
  PutQueryDefinition: {
    readonly name: string;
    readonly queryString: string;
    readonly queryDefinitionId?: string;
    readonly logGroupNames?: readonly string[];
  };
  PutResourcePolicy: { readonly policyName?: string; readonly policyDocument?: string };
  PutRetentionPolicy: { readonly logGroupName: string; readonly retentionInDays: number };
  PutSubscriptionFilter: {
    readonly logGroupName: string;
    readonly filterName: string;
    readonly filterPattern: string;
    readonly destinationArn: string;
    readonly roleArn?: string;
    readonly distribution?: string;
  };
  StartQuery: {
    readonly startTime: number;
    readonly endTime: number;
    readonly queryString: string;
    readonly logGroupName?: string;
    readonly logGroupNames?: readonly string[];
    readonly logGroupIdentifiers?: readonly string[];
    readonly limit?: number;
  };
  StopQuery: { readonly queryId: string };
  TagLogGroup: { readonly logGroupName: string; readonly tags: Tags };
  TagResource: { readonly resourceArn: string; readonly tags: Tags };
  TestMetricFilter: {
    readonly filterPattern: string;
    readonly logEventMessages: readonly string[];
  };
  UntagLogGroup: { readonly logGroupName: string; readonly tags: readonly string[] };
  UntagResource: { readonly resourceArn: string; readonly tagKeys: readonly string[] };
}

/** Constructor options for {@link LogsClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional CloudWatch Logs endpoint. */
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
  return `https://logs.${region}.amazonaws.com`;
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
 * Typed client for the Amazon CloudWatch Logs API.
 *
 * @example
 * const client = new LogsClient({ region: "eu-west-1" });
 * const groups = await client.describeLogGroups({ limit: 10 });
 */
export class LogsClient {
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
   * The OpenAPI path carries a `#X-Amz-Target=...` fragment; it is dropped from
   * the request target because the operation travels in the `X-Amz-Target` header.
   */
  buildUrl(path: string, query?: Readonly<Record<string, string | number | boolean>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Typed entry point: invoke one operation with its documented input shape. */
  call<K extends LogsOperationId>(
    operationId: K,
    input: LogsInputMap[K],
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke(operationId, input, options);
  }

  /** Invoke an operation with a raw JSON payload. */
  async invoke(
    operationId: LogsOperationId,
    body: unknown = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const url = this.buildUrl(targetPath(operationId));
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
        headers.set("Content-Type", "application/x-amz-json-1.1");
        headers.set("X-Amz-Target", `${TARGET_PREFIX}${operationId}`);

        const response = await this.fetchFn(url, {
          method: "POST",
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
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for POST ${operationId}`,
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
    throw new Error(`Request failed: POST ${operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  associateKmsKey(input: LogsInputMap["AssociateKmsKey"]): Promise<JsonObject> {
    return this.call("AssociateKmsKey", input);
  }

  cancelExportTask(input: LogsInputMap["CancelExportTask"]): Promise<JsonObject> {
    return this.call("CancelExportTask", input);
  }

  createExportTask(input: LogsInputMap["CreateExportTask"]): Promise<JsonObject> {
    return this.call("CreateExportTask", input);
  }

  createLogGroup(input: LogsInputMap["CreateLogGroup"]): Promise<JsonObject> {
    return this.call("CreateLogGroup", input);
  }

  createLogStream(input: LogsInputMap["CreateLogStream"]): Promise<JsonObject> {
    return this.call("CreateLogStream", input);
  }

  deleteAccountPolicy(input: LogsInputMap["DeleteAccountPolicy"]): Promise<JsonObject> {
    return this.call("DeleteAccountPolicy", input);
  }

  deleteDataProtectionPolicy(
    input: LogsInputMap["DeleteDataProtectionPolicy"]
  ): Promise<JsonObject> {
    return this.call("DeleteDataProtectionPolicy", input);
  }

  deleteDestination(input: LogsInputMap["DeleteDestination"]): Promise<JsonObject> {
    return this.call("DeleteDestination", input);
  }

  deleteLogGroup(input: LogsInputMap["DeleteLogGroup"]): Promise<JsonObject> {
    return this.call("DeleteLogGroup", input);
  }

  deleteLogStream(input: LogsInputMap["DeleteLogStream"]): Promise<JsonObject> {
    return this.call("DeleteLogStream", input);
  }

  deleteMetricFilter(input: LogsInputMap["DeleteMetricFilter"]): Promise<JsonObject> {
    return this.call("DeleteMetricFilter", input);
  }

  deleteQueryDefinition(input: LogsInputMap["DeleteQueryDefinition"]): Promise<JsonObject> {
    return this.call("DeleteQueryDefinition", input);
  }

  deleteResourcePolicy(input: LogsInputMap["DeleteResourcePolicy"] = {}): Promise<JsonObject> {
    return this.call("DeleteResourcePolicy", input);
  }

  deleteRetentionPolicy(input: LogsInputMap["DeleteRetentionPolicy"]): Promise<JsonObject> {
    return this.call("DeleteRetentionPolicy", input);
  }

  deleteSubscriptionFilter(input: LogsInputMap["DeleteSubscriptionFilter"]): Promise<JsonObject> {
    return this.call("DeleteSubscriptionFilter", input);
  }

  describeAccountPolicies(input: LogsInputMap["DescribeAccountPolicies"]): Promise<JsonObject> {
    return this.call("DescribeAccountPolicies", input);
  }

  describeDestinations(input: LogsInputMap["DescribeDestinations"] = {}): Promise<JsonObject> {
    return this.call("DescribeDestinations", input);
  }

  describeExportTasks(input: LogsInputMap["DescribeExportTasks"] = {}): Promise<JsonObject> {
    return this.call("DescribeExportTasks", input);
  }

  describeLogGroups(input: LogsInputMap["DescribeLogGroups"] = {}): Promise<JsonObject> {
    return this.call("DescribeLogGroups", input);
  }

  describeLogStreams(input: LogsInputMap["DescribeLogStreams"] = {}): Promise<JsonObject> {
    return this.call("DescribeLogStreams", input);
  }

  describeMetricFilters(input: LogsInputMap["DescribeMetricFilters"] = {}): Promise<JsonObject> {
    return this.call("DescribeMetricFilters", input);
  }

  describeQueries(input: LogsInputMap["DescribeQueries"] = {}): Promise<JsonObject> {
    return this.call("DescribeQueries", input);
  }

  describeQueryDefinitions(
    input: LogsInputMap["DescribeQueryDefinitions"] = {}
  ): Promise<JsonObject> {
    return this.call("DescribeQueryDefinitions", input);
  }

  describeResourcePolicies(
    input: LogsInputMap["DescribeResourcePolicies"] = {}
  ): Promise<JsonObject> {
    return this.call("DescribeResourcePolicies", input);
  }

  describeSubscriptionFilters(
    input: LogsInputMap["DescribeSubscriptionFilters"]
  ): Promise<JsonObject> {
    return this.call("DescribeSubscriptionFilters", input);
  }

  disassociateKmsKey(input: LogsInputMap["DisassociateKmsKey"] = {}): Promise<JsonObject> {
    return this.call("DisassociateKmsKey", input);
  }

  filterLogEvents(input: LogsInputMap["FilterLogEvents"] = {}): Promise<JsonObject> {
    return this.call("FilterLogEvents", input);
  }

  getDataProtectionPolicy(
    input: LogsInputMap["GetDataProtectionPolicy"]
  ): Promise<JsonObject> {
    return this.call("GetDataProtectionPolicy", input);
  }

  getLogEvents(input: LogsInputMap["GetLogEvents"]): Promise<JsonObject> {
    return this.call("GetLogEvents", input);
  }

  getLogGroupFields(input: LogsInputMap["GetLogGroupFields"] = {}): Promise<JsonObject> {
    return this.call("GetLogGroupFields", input);
  }

  getLogRecord(input: LogsInputMap["GetLogRecord"]): Promise<JsonObject> {
    return this.call("GetLogRecord", input);
  }

  getQueryResults(input: LogsInputMap["GetQueryResults"]): Promise<JsonObject> {
    return this.call("GetQueryResults", input);
  }

  listTagsForResource(input: LogsInputMap["ListTagsForResource"]): Promise<JsonObject> {
    return this.call("ListTagsForResource", input);
  }

  listTagsLogGroup(input: LogsInputMap["ListTagsLogGroup"]): Promise<JsonObject> {
    return this.call("ListTagsLogGroup", input);
  }

  putAccountPolicy(input: LogsInputMap["PutAccountPolicy"]): Promise<JsonObject> {
    return this.call("PutAccountPolicy", input);
  }

  putDataProtectionPolicy(
    input: LogsInputMap["PutDataProtectionPolicy"]
  ): Promise<JsonObject> {
    return this.call("PutDataProtectionPolicy", input);
  }

  putDestination(input: LogsInputMap["PutDestination"]): Promise<JsonObject> {
    return this.call("PutDestination", input);
  }

  putDestinationPolicy(input: LogsInputMap["PutDestinationPolicy"]): Promise<JsonObject> {
    return this.call("PutDestinationPolicy", input);
  }

  putLogEvents(input: LogsInputMap["PutLogEvents"]): Promise<JsonObject> {
    return this.call("PutLogEvents", input);
  }

  putMetricFilter(input: LogsInputMap["PutMetricFilter"]): Promise<JsonObject> {
    return this.call("PutMetricFilter", input);
  }

  putQueryDefinition(input: LogsInputMap["PutQueryDefinition"]): Promise<JsonObject> {
    return this.call("PutQueryDefinition", input);
  }

  putResourcePolicy(input: LogsInputMap["PutResourcePolicy"] = {}): Promise<JsonObject> {
    return this.call("PutResourcePolicy", input);
  }

  putRetentionPolicy(input: LogsInputMap["PutRetentionPolicy"]): Promise<JsonObject> {
    return this.call("PutRetentionPolicy", input);
  }

  putSubscriptionFilter(input: LogsInputMap["PutSubscriptionFilter"]): Promise<JsonObject> {
    return this.call("PutSubscriptionFilter", input);
  }

  startQuery(input: LogsInputMap["StartQuery"]): Promise<JsonObject> {
    return this.call("StartQuery", input);
  }

  stopQuery(input: LogsInputMap["StopQuery"]): Promise<JsonObject> {
    return this.call("StopQuery", input);
  }

  tagLogGroup(input: LogsInputMap["TagLogGroup"]): Promise<JsonObject> {
    return this.call("TagLogGroup", input);
  }

  tagResource(input: LogsInputMap["TagResource"]): Promise<JsonObject> {
    return this.call("TagResource", input);
  }

  testMetricFilter(input: LogsInputMap["TestMetricFilter"]): Promise<JsonObject> {
    return this.call("TestMetricFilter", input);
  }

  untagLogGroup(input: LogsInputMap["UntagLogGroup"]): Promise<JsonObject> {
    return this.call("UntagLogGroup", input);
  }

  untagResource(input: LogsInputMap["UntagResource"]): Promise<JsonObject> {
    return this.call("UntagResource", input);
  }
}

/** Convenience factory mirroring `new LogsClient(options)`. */
export function createClient(options: ClientOptions = {}): LogsClient {
  return new LogsClient(options);
}
