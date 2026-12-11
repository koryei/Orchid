/**
 * Zero-dependency TypeScript SDK for the Amazon CloudWatch API
 * (`apisguru-apis-amazonaws.com-monitoring-2010-08-01-openapi`).
 *
 * CloudWatch speaks the AWS Query protocol: every request goes to the service
 * root carrying `Action` and `Version` parameters. The OpenAPI document
 * declares each operation with both `GET` and `POST`, which this SDK mirrors.
 *
 * Pure Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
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

/** HTTP methods declared for every CloudWatch operation. */
export type HttpMethod = "GET" | "POST";

/** The CloudWatch API version targeted by this SDK. */
export const API_VERSION = "2010-08-01";

/** Every CloudWatch operation defined by the OpenAPI document. */
export const OPERATION_IDS = [
  "DeleteAlarms",
  "DeleteAnomalyDetector",
  "DeleteDashboards",
  "DeleteInsightRules",
  "DeleteMetricStream",
  "DescribeAlarmHistory",
  "DescribeAlarms",
  "DescribeAlarmsForMetric",
  "DescribeAnomalyDetectors",
  "DescribeInsightRules",
  "DisableAlarmActions",
  "DisableInsightRules",
  "EnableAlarmActions",
  "EnableInsightRules",
  "GetDashboard",
  "GetInsightRuleReport",
  "GetMetricData",
  "GetMetricStatistics",
  "GetMetricStream",
  "GetMetricWidgetImage",
  "ListDashboards",
  "ListManagedInsightRules",
  "ListMetricStreams",
  "ListMetrics",
  "ListTagsForResource",
  "PutAnomalyDetector",
  "PutCompositeAlarm",
  "PutDashboard",
  "PutInsightRule",
  "PutManagedInsightRules",
  "PutMetricAlarm",
  "PutMetricData",
  "PutMetricStream",
  "SetAlarmState",
  "StartMetricStreams",
  "StopMetricStreams",
  "TagResource",
  "UntagResource",
] as const;

/** Union of all CloudWatch operation IDs. */
export type CloudWatchOperationId = (typeof OPERATION_IDS)[number];

/** The OpenAPI path of an operation (`/#Action=<Operation>`). */
export function actionPath(operationId: CloudWatchOperationId): string {
  return `/#Action=${operationId}`;
}

/** 100% of the `(METHOD, path)` pairs defined by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.flatMap((operationId) => [
  { method: "GET", path: actionPath(operationId), operationId: `GET_${operationId}` },
  { method: "POST", path: actionPath(operationId), operationId: `POST_${operationId}` },
]);

/** A value that can be sent as a Query-protocol parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[]
  | OperationInput
  | readonly OperationInput[];

/** A free-form Query-protocol parameter bag. */
export interface OperationInput {
  readonly [parameter: string]: QueryValue;
}

/** A metric dimension (name/value pair). */
export interface Dimension {
  readonly Name: string;
  readonly Value: string;
}

/** A resource tag. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** Identifies a CloudWatch metric. */
export interface MetricRef {
  readonly Namespace?: string;
  readonly MetricName?: string;
  readonly Dimensions?: readonly Dimension[];
}

/** A metric with the period, statistic and unit used to retrieve it. */
export interface MetricStat {
  readonly Metric: MetricRef;
  readonly Period: number;
  readonly Stat: string;
  readonly Unit?: string;
}

/** One entry of a `GetMetricData` or `PutMetricAlarm` metrics array. */
export interface MetricDataQuery {
  readonly Id: string;
  readonly MetricStat?: MetricStat;
  readonly Expression?: string;
  readonly Label?: string;
  readonly ReturnData?: boolean;
  readonly Period?: number;
  readonly AccountId?: string;
}

/** One metric data point returned by `GetMetricStatistics`. */
export interface Datapoint {
  readonly Timestamp?: string;
  readonly SampleCount?: string;
  readonly Average?: string;
  readonly Sum?: string;
  readonly Minimum?: string;
  readonly Maximum?: string;
  readonly Unit?: string;
}

/** A metric to publish through `PutMetricData`. */
export interface MetricDatum {
  readonly MetricName: string;
  readonly Dimensions?: readonly Dimension[];
  readonly Timestamp?: string;
  readonly Value?: number;
  readonly StatisticValues?: {
    readonly SampleCount: number;
    readonly Sum: number;
    readonly Minimum: number;
    readonly Maximum: number;
  };
  readonly Values?: readonly number[];
  readonly Counts?: readonly number[];
  readonly Unit?: string;
  readonly StorageResolution?: number;
}

/** Standard CloudWatch statistic. */
export type Statistic = "SampleCount" | "Average" | "Sum" | "Minimum" | "Maximum";

/** Alarm classification accepted by the `AlarmTypes` parameters. */
export type AlarmType = "CompositeAlarm" | "MetricAlarm";

/** Alarm state value. */
export type StateValue = "OK" | "ALARM" | "INSUFFICIENT_DATA";

/** Typed input payloads for every CloudWatch operation. */
export interface CloudWatchInputMap {
  DeleteAlarms: OperationInput & { AlarmNames: readonly string[] };
  DeleteAnomalyDetector: OperationInput & {
    Namespace?: string;
    MetricName?: string;
    Dimensions?: readonly Dimension[];
    Stat?: string;
  };
  DeleteDashboards: OperationInput & { DashboardNames: readonly string[] };
  DeleteInsightRules: OperationInput & { RuleNames: readonly string[] };
  DeleteMetricStream: OperationInput & { Name: string };
  DescribeAlarmHistory: OperationInput & {
    AlarmName?: string;
    AlarmTypes?: readonly AlarmType[];
    HistoryItemType?: "ConfigurationUpdate" | "StateUpdate" | "Action";
    StartDate?: string;
    EndDate?: string;
    MaxRecords?: number;
    NextToken?: string;
    ScanBy?: "TimestampDescending" | "TimestampAscending";
  };
  DescribeAlarms: OperationInput & {
    AlarmNames?: readonly string[];
    AlarmNamePrefix?: string;
    AlarmTypes?: readonly AlarmType[];
    ChildrenOfAlarmName?: string;
    ParentsOfAlarmName?: string;
    StateValue?: StateValue;
    ActionPrefix?: string;
    MaxRecords?: number;
    NextToken?: string;
  };
  DescribeAlarmsForMetric: OperationInput & {
    MetricName: string;
    Namespace: string;
    Statistic?: Statistic;
    ExtendedStatistic?: string;
    Dimensions?: readonly Dimension[];
    Period?: number;
    Unit?: string;
  };
  DescribeAnomalyDetectors: OperationInput & {
    NextToken?: string;
    MaxResults?: number;
    Namespace?: string;
    MetricName?: string;
    Dimensions?: readonly Dimension[];
    AnomalyDetectorTypes?: readonly ("SINGLE_METRIC" | "METRIC_MATH")[];
  };
  DescribeInsightRules: OperationInput & { NextToken?: string; MaxResults?: number };
  DisableAlarmActions: OperationInput & { AlarmNames: readonly string[] };
  DisableInsightRules: OperationInput & { RuleNames: readonly string[] };
  EnableAlarmActions: OperationInput & { AlarmNames: readonly string[] };
  EnableInsightRules: OperationInput & { RuleNames: readonly string[] };
  GetDashboard: OperationInput & { DashboardName: string };
  GetInsightRuleReport: OperationInput & {
    RuleName: string;
    StartTime: string;
    EndTime: string;
    Period: number;
    MaxContributorCount?: number;
    Metrics?: readonly string[];
    OrderBy?: string;
  };
  GetMetricData: OperationInput & {
    MetricDataQueries: readonly MetricDataQuery[];
    StartTime: string;
    EndTime: string;
    NextToken?: string;
    ScanBy?: "TimestampDescending" | "TimestampAscending";
    MaxDatapoints?: number;
    LabelOptions?: { readonly Timezone?: string };
  };
  GetMetricStatistics: OperationInput & {
    Namespace: string;
    MetricName: string;
    StartTime: string;
    EndTime: string;
    Period: number;
    Dimensions?: readonly Dimension[];
    Statistics?: readonly Statistic[];
    ExtendedStatistics?: readonly string[];
    Unit?: string;
  };
  GetMetricStream: OperationInput & { Name: string };
  GetMetricWidgetImage: OperationInput & { MetricWidget: string; OutputFormat?: string };
  ListDashboards: OperationInput & { DashboardNamePrefix?: string; NextToken?: string };
  ListManagedInsightRules: OperationInput & {
    ResourceARN: string;
    NextToken?: string;
    MaxResults?: number;
  };
  ListMetricStreams: OperationInput & { NextToken?: string; MaxResults?: number };
  ListMetrics: OperationInput & {
    Namespace?: string;
    MetricName?: string;
    Dimensions?: readonly { readonly Name?: string; readonly Value?: string }[];
    NextToken?: string;
    RecentlyActive?: "PT3H";
    IncludeLinkedAccounts?: boolean;
    OwningAccount?: string;
  };
  ListTagsForResource: OperationInput & { ResourceARN: string };
  PutAnomalyDetector: OperationInput & {
    Namespace?: string;
    MetricName?: string;
    Dimensions?: readonly Dimension[];
    Stat?: string;
    Configuration?: {
      readonly ExcludedTimeRanges?: readonly {
        readonly StartTime: string;
        readonly EndTime: string;
      }[];
      readonly MetricTimezone?: string;
    };
  };
  PutCompositeAlarm: OperationInput & {
    AlarmName: string;
    AlarmRule: string;
    ActionsEnabled?: boolean;
    AlarmActions?: readonly string[];
    AlarmDescription?: string;
    InsufficientDataActions?: readonly string[];
    OKActions?: readonly string[];
    Tags?: readonly Tag[];
    ActionsSuppressor?: string;
    ActionsSuppressorWaitPeriod?: number;
    ActionsSuppressorExtensionPeriod?: number;
  };
  PutDashboard: OperationInput & { DashboardName: string; DashboardBody: string };
  PutInsightRule: OperationInput & {
    RuleName: string;
    RuleDefinition: string;
    RuleState?: string;
    Tags?: readonly Tag[];
  };
  PutManagedInsightRules: OperationInput & {
    ManagedRules: readonly {
      readonly TemplateName: string;
      readonly ResourceARN: string;
      readonly Tags?: readonly Tag[];
    }[];
  };
  PutMetricAlarm: OperationInput & {
    AlarmName: string;
    EvaluationPeriods: number;
    ComparisonOperator: string;
    AlarmDescription?: string;
    ActionsEnabled?: boolean;
    OKActions?: readonly string[];
    AlarmActions?: readonly string[];
    InsufficientDataActions?: readonly string[];
    MetricName?: string;
    Namespace?: string;
    Statistic?: Statistic;
    ExtendedStatistic?: string;
    Dimensions?: readonly Dimension[];
    Period?: number;
    Unit?: string;
    DatapointsToAlarm?: number;
    Threshold?: number;
    TreatMissingData?: string;
    EvaluateLowSampleCountPercentile?: string;
    Metrics?: readonly MetricDataQuery[];
    Tags?: readonly Tag[];
    ThresholdMetricId?: string;
  };
  PutMetricData: OperationInput & { Namespace: string; MetricData: readonly MetricDatum[] };
  PutMetricStream: OperationInput & {
    Name: string;
    FirehoseArn: string;
    RoleArn: string;
    OutputFormat: "json" | "opentelemetry0.7";
    IncludeFilters?: readonly { readonly Namespace: string }[];
    ExcludeFilters?: readonly { readonly Namespace: string }[];
    Tags?: readonly Tag[];
    IncludeLinkedAccountsMetrics?: boolean;
  };
  SetAlarmState: OperationInput & {
    AlarmName: string;
    StateValue: StateValue;
    StateReason: string;
    StateReasonData?: string;
  };
  StartMetricStreams: OperationInput & { Names: readonly string[] };
  StopMetricStreams: OperationInput & { Names: readonly string[] };
  TagResource: OperationInput & { ResourceARN: string; Tags: readonly Tag[] };
  UntagResource: OperationInput & { ResourceARN: string; TagKeys: readonly string[] };
}

/** Constructor options for {@link CloudWatchClient}. */
export interface ClientOptions {
  /** API root; defaults to the regional CloudWatch endpoint. */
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
  /** HTTP method to use; defaults to `POST`. */
  readonly method?: HttpMethod;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown, code = "") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://monitoring.${region}.amazonaws.com`;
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

/** Flatten one Query-protocol parameter into `prefix` key/value pairs. */
function flatten(prefix: string, value: QueryValue, out: Map<string, string>, depth: number): void {
  if (value === null || value === undefined || depth > 12) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      flatten(`${prefix}.member.${index + 1}`, item as QueryValue, out, depth + 1);
    });
    return;
  }
  if (typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      flatten(`${prefix}.${key}`, nested as QueryValue, out, depth + 1);
    }
    return;
  }
  out.set(prefix, String(value));
}

/** Serialize an operation input to Query-protocol parameters. */
export function serializeQuery(
  operationId: CloudWatchOperationId,
  input: OperationInput = {}
): URLSearchParams {
  const out = new Map<string, string>();
  out.set("Action", operationId);
  out.set("Version", API_VERSION);
  for (const [key, value] of Object.entries(input)) {
    if (key === "Action" || key === "Version") continue;
    flatten(key, value, out, 0);
  }
  return new URLSearchParams([...out.entries()]);
}

interface XmlNode {
  readonly name: string;
  readonly children: XmlNode[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith("#")) {
      return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    return ENTITIES[entity] ?? match;
  });
}

/** Parse an XML document into a lightweight node tree. */
function parseXml(xml: string): XmlNode {
  const root: XmlNode = { name: "#document", children: [], text: "" };
  const stack: XmlNode[] = [root];
  const tagRe =
    /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*"[^"]*")*)\s*(\/?)>|<\?[^>]*\?>|<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(xml)) !== null) {
    const [, closing, name, , selfClosing, cdata, text] = match;
    const current = stack[stack.length - 1];
    if (!current) break;
    if (cdata !== undefined) {
      current.text += cdata;
    } else if (text !== undefined) {
      current.text += decodeEntities(text);
    } else if (name) {
      if (closing) {
        if (stack.length > 1) stack.pop();
      } else {
        const node: XmlNode = { name, children: [], text: "" };
        current.children.push(node);
        if (!selfClosing) stack.push(node);
      }
    }
  }
  return root;
}

function nodeToValue(node: XmlNode): JsonValue {
  if (node.children.length === 0) {
    return node.text.trim();
  }
  const members = node.children.filter((child) => child.name === "member");
  if (members.length === node.children.length && members.length > 0) {
    return members.map(nodeToValue);
  }
  const grouped = new Map<string, XmlNode[]>();
  const order: string[] = [];
  for (const child of node.children) {
    const bucket = grouped.get(child.name);
    if (bucket) {
      bucket.push(child);
    } else {
      grouped.set(child.name, [child]);
      order.push(child.name);
    }
  }
  const result: Record<string, JsonValue> = {};
  for (const key of order) {
    const bucket = grouped.get(key) ?? [];
    result[key] = bucket.length === 1 ? nodeToValue(bucket[0] as XmlNode) : bucket.map(nodeToValue);
  }
  return result;
}

/** Parse an AWS Query-protocol XML response body into JSON. */
export function parseXmlResponse(xml: string): JsonObject {
  const document = parseXml(xml);
  const rootNode = document.children[0];
  if (!rootNode) return {};
  const parsed = nodeToValue(rootNode);
  return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as JsonObject)
    : { value: parsed };
}

function extractErrorCode(body: JsonObject): string {
  const error = body.Error;
  if (error !== null && typeof error === "object" && !Array.isArray(error)) {
    const code = error.Code;
    if (typeof code === "string") return code;
  }
  const code = body.Code;
  return typeof code === "string" ? code : "";
}

function extractErrorMessage(body: JsonObject, fallback: string): string {
  const error = body.Error;
  if (error !== null && typeof error === "object" && !Array.isArray(error)) {
    const message = error.Message;
    if (typeof message === "string") return message;
  }
  const message = body.Message;
  return typeof message === "string" ? message : fallback;
}

/**
 * Typed client for the AWS CloudWatch API.
 *
 * @example
 * const client = new CloudWatchClient({ region: "eu-west-1" });
 * const alarms = await client.call("DescribeAlarms", { StateValue: "ALARM" });
 */
export class CloudWatchClient {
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
   * The OpenAPI path carries a `#Action=...` fragment; it is dropped from the
   * request target because the action travels in the query parameters.
   */
  buildUrl(path: string, query?: Readonly<Record<string, string>> | URLSearchParams): URL {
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
    const params = query instanceof URLSearchParams ? query : new URLSearchParams(query ?? {});
    for (const [key, value] of params) {
      url.searchParams.append(key, value);
    }
    return url;
  }

  /** Typed entry point: invoke an operation with its documented input shape. */
  call<K extends CloudWatchOperationId>(
    operationId: K,
    input: CloudWatchInputMap[K],
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(operationId, input, options);
  }

  /** Typed entry point using the `GET` form of an operation. */
  get<K extends CloudWatchOperationId>(
    operationId: K,
    input: CloudWatchInputMap[K],
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(operationId, input, { ...options, method: "GET" });
  }

  /** Typed entry point using the `POST` form of an operation. */
  post<K extends CloudWatchOperationId>(
    operationId: K,
    input: CloudWatchInputMap[K],
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(operationId, input, { ...options, method: "POST" });
  }

  /** Invoke an operation, retrying transient failures with backoff. */
  async request<K extends CloudWatchOperationId>(
    operationId: K,
    input: CloudWatchInputMap[K],
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const method: HttpMethod = options.method ?? "POST";
    const params = serializeQuery(operationId, input);
    const url =
      method === "GET"
        ? this.buildUrl(actionPath(operationId), params)
        : this.buildUrl(actionPath(operationId));
    const body = method === "GET" ? null : params.toString();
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
        headers.set("Accept", "text/xml, application/json");
        if (body !== null) {
          headers.set("Content-Type", "application/x-www-form-urlencoded; charset=utf-8");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseXmlResponse(text);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const code = extractErrorCode(parsed);
        throw new ApiError(
          extractErrorMessage(parsed, `HTTP ${response.status} for ${method} ${operationId}`),
          response.status,
          parsed,
          code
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
    throw new Error(`Request failed: ${method} ${operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CloudWatchClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudWatchClient {
  return new CloudWatchClient(options);
}
