/**
 * Zero-dependency TypeScript SDK for the AWS CloudTrail API
 * (`apisguru-apis-amazonaws.com-cloudtrail-2013-11-01-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * CloudTrail speaks the AWS JSON 1.1 protocol: every operation is a `POST` to
 * the service root with the operation selected by the `X-Amz-Target` header.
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
const TARGET_PREFIX = "com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.";

/** Build the OpenAPI path (an `X-Amz-Target` URI fragment) for an operation. */
function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
}

/** Every operation ID defined by the CloudTrail OpenAPI document. */
export const OPERATION_IDS = [
  "AddTags",
  "CancelQuery",
  "CreateChannel",
  "CreateEventDataStore",
  "CreateTrail",
  "DeleteChannel",
  "DeleteEventDataStore",
  "DeleteResourcePolicy",
  "DeleteTrail",
  "DeregisterOrganizationDelegatedAdmin",
  "DescribeQuery",
  "DescribeTrails",
  "GetChannel",
  "GetEventDataStore",
  "GetEventSelectors",
  "GetImport",
  "GetInsightSelectors",
  "GetQueryResults",
  "GetResourcePolicy",
  "GetTrail",
  "GetTrailStatus",
  "ListChannels",
  "ListEventDataStores",
  "ListImportFailures",
  "ListImports",
  "ListPublicKeys",
  "ListQueries",
  "ListTags",
  "ListTrails",
  "LookupEvents",
  "PutEventSelectors",
  "PutInsightSelectors",
  "PutResourcePolicy",
  "RegisterOrganizationDelegatedAdmin",
  "RemoveTags",
  "RestoreEventDataStore",
  "StartEventDataStoreIngestion",
  "StartImport",
  "StartLogging",
  "StartQuery",
  "StopEventDataStoreIngestion",
  "StopImport",
  "StopLogging",
  "UpdateChannel",
  "UpdateEventDataStore",
  "UpdateTrail",
] as const;

/** Union of all CloudTrail operation IDs. */
export type CloudTrailOperationId = (typeof OPERATION_IDS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A key/value tag applied to a trail, event data store or channel. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** A single statement of an advanced event selector. */
export interface AdvancedFieldSelector {
  readonly Field: string;
  readonly Equals?: readonly string[];
  readonly StartsWith?: readonly string[];
  readonly EndsWith?: readonly string[];
  readonly NotEquals?: readonly string[];
  readonly NotStartsWith?: readonly string[];
  readonly NotEndsWith?: readonly string[];
}

/** A fine-grained CloudTrail selector. */
export interface AdvancedEventSelector {
  readonly Name?: string;
  readonly FieldSelectors: readonly AdvancedFieldSelector[];
}

/** A resource on which data events are logged by a basic event selector. */
export interface DataResource {
  readonly Type: string;
  readonly Values?: readonly string[];
}

/** A basic event selector. */
export interface EventSelector {
  readonly ReadWriteType?: "read-only" | "write-only" | "all";
  readonly IncludeManagementEvents?: boolean;
  readonly DataResources?: readonly DataResource[];
  readonly ExcludeManagementEventSources?: readonly string[];
}

/** An Insights selector. */
export interface InsightSelector {
  readonly InsightType?: string;
}

/** A lookup attribute used by `LookupEvents`. */
export interface LookupAttribute {
  readonly AttributeKey: string;
  readonly AttributeValue: string;
}

/** Source S3 location of an import. */
export interface ImportSource {
  readonly S3: {
    readonly Bucket: string;
    readonly KeyPrefix?: string;
  };
}

/** Lifecycle status of an import. */
export type ImportStatus = "INITIALIZING" | "IN_PROGRESS" | "FAILED" | "STOPPED" | "COMPLETED";

/** Lifecycle status of a CloudTrail Lake query. */
export type QueryStatus = "QUEUED" | "RUNNING" | "FINISHED" | "FAILED" | "CANCELLED" | "TIMED_OUT";

/** Input payloads of every operation, keyed by operation ID. */
export interface CloudTrailInputMap {
  AddTags: { readonly ResourceId: string; readonly TagsList: readonly Tag[] };
  CancelQuery: { readonly QueryId: string; readonly EventDataStore?: string };
  CreateChannel: {
    readonly Name: string;
    readonly Source: string;
    readonly Destinations: readonly string[];
    readonly TagsList?: readonly Tag[];
  };
  CreateEventDataStore: {
    readonly Name: string;
    readonly AdvancedEventSelectors?: readonly AdvancedEventSelector[];
    readonly MultiRegionEnabled?: boolean;
    readonly OrganizationEnabled?: boolean;
    readonly RetentionPeriod?: number;
    readonly TerminationProtectionEnabled?: boolean;
    readonly TagsList?: readonly Tag[];
    readonly KmsKeyId?: string;
    readonly StartIngestion?: boolean;
  };
  CreateTrail: {
    readonly Name: string;
    readonly S3BucketName: string;
    readonly S3KeyPrefix?: string;
    readonly SnsTopicName?: string;
    readonly IncludeGlobalServiceEvents?: boolean;
    readonly IsMultiRegionTrail?: boolean;
    readonly EnableLogFileValidation?: boolean;
    readonly CloudWatchLogsLogGroupArn?: string;
    readonly CloudWatchLogsRoleArn?: string;
    readonly KmsKeyId?: string;
    readonly IsOrganizationTrail?: boolean;
    readonly TagsList?: readonly Tag[];
  };
  DeleteChannel: { readonly Channel: string };
  DeleteEventDataStore: { readonly EventDataStore: string };
  DeleteResourcePolicy: { readonly ResourceArn: string };
  DeleteTrail: { readonly Name: string };
  DeregisterOrganizationDelegatedAdmin: { readonly DelegatedAdminAccountId: string };
  DescribeQuery: {
    readonly EventDataStore?: string;
    readonly QueryId?: string;
    readonly QueryAlias?: string;
  };
  DescribeTrails: {
    readonly trailNameList?: readonly string[];
    readonly includeShadowTrails?: boolean;
  };
  GetChannel: { readonly Channel: string };
  GetEventDataStore: { readonly EventDataStore: string };
  GetEventSelectors: { readonly TrailName: string };
  GetImport: { readonly ImportId: string };
  GetInsightSelectors: { readonly TrailName: string };
  GetQueryResults: {
    readonly QueryId: string;
    readonly EventDataStore?: string;
    readonly NextToken?: string;
    readonly MaxQueryResults?: number;
  };
  GetResourcePolicy: { readonly ResourceArn: string };
  GetTrail: { readonly Name: string };
  GetTrailStatus: { readonly Name: string };
  ListChannels: { readonly MaxResults?: number; readonly NextToken?: string };
  ListEventDataStores: { readonly NextToken?: string; readonly MaxResults?: number };
  ListImportFailures: {
    readonly ImportId: string;
    readonly MaxResults?: number;
    readonly NextToken?: string;
  };
  ListImports: {
    readonly MaxResults?: number;
    readonly Destination?: string;
    readonly ImportStatus?: ImportStatus;
    readonly NextToken?: string;
  };
  ListPublicKeys: {
    readonly StartTime?: string;
    readonly EndTime?: string;
    readonly NextToken?: string;
  };
  ListQueries: {
    readonly EventDataStore: string;
    readonly NextToken?: string;
    readonly MaxResults?: number;
    readonly StartTime?: string;
    readonly EndTime?: string;
    readonly QueryStatus?: QueryStatus;
  };
  ListTags: { readonly ResourceIdList: readonly string[]; readonly NextToken?: string };
  ListTrails: { readonly NextToken?: string };
  LookupEvents: {
    readonly LookupAttributes?: readonly LookupAttribute[];
    readonly StartTime?: string;
    readonly EndTime?: string;
    readonly EventCategory?: string;
    readonly MaxResults?: number;
    readonly NextToken?: string;
  };
  PutEventSelectors: {
    readonly TrailName: string;
    readonly EventSelectors?: readonly EventSelector[];
    readonly AdvancedEventSelectors?: readonly AdvancedEventSelector[];
  };
  PutInsightSelectors: {
    readonly TrailName: string;
    readonly InsightSelectors: readonly InsightSelector[];
  };
  PutResourcePolicy: { readonly ResourceArn: string; readonly ResourcePolicy: string };
  RegisterOrganizationDelegatedAdmin: { readonly MemberAccountId: string };
  RemoveTags: { readonly ResourceId: string; readonly TagsList: readonly Tag[] };
  RestoreEventDataStore: { readonly EventDataStore: string };
  StartEventDataStoreIngestion: { readonly EventDataStore: string };
  StartImport: {
    readonly Destinations?: readonly string[];
    readonly ImportSource?: ImportSource;
    readonly StartEventTime?: string;
    readonly EndEventTime?: string;
    readonly ImportId?: string;
  };
  StartLogging: { readonly Name: string };
  StartQuery: {
    readonly QueryStatement?: string;
    readonly DeliveryS3Uri?: string;
    readonly QueryAlias?: string;
    readonly QueryParameters?: readonly string[];
  };
  StopEventDataStoreIngestion: { readonly EventDataStore: string };
  StopImport: { readonly ImportId: string };
  StopLogging: { readonly Name: string };
  UpdateChannel: {
    readonly Channel: string;
    readonly Destinations?: readonly string[];
    readonly Name?: string;
  };
  UpdateEventDataStore: {
    readonly EventDataStore: string;
    readonly Name?: string;
    readonly AdvancedEventSelectors?: readonly AdvancedEventSelector[];
    readonly MultiRegionEnabled?: boolean;
    readonly OrganizationEnabled?: boolean;
    readonly RetentionPeriod?: number;
    readonly TerminationProtectionEnabled?: boolean;
    readonly KmsKeyId?: string;
  };
  UpdateTrail: {
    readonly Name: string;
    readonly S3BucketName?: string;
    readonly S3KeyPrefix?: string;
    readonly SnsTopicName?: string;
    readonly IncludeGlobalServiceEvents?: boolean;
    readonly IsMultiRegionTrail?: boolean;
    readonly EnableLogFileValidation?: boolean;
    readonly CloudWatchLogsLogGroupArn?: string;
    readonly CloudWatchLogsRoleArn?: string;
    readonly KmsKeyId?: string;
    readonly IsOrganizationTrail?: boolean;
  };
}

/** Constructor options for {@link CloudTrailClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional CloudTrail endpoint. */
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
  return `https://cloudtrail.${region}.amazonaws.com`;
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
 * Typed client for the AWS CloudTrail API.
 *
 * @example
 * const client = new CloudTrailClient({ region: "eu-west-1" });
 * const trails = await client.call("DescribeTrails", {});
 */
export class CloudTrailClient {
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
  call<K extends CloudTrailOperationId>(
    operationId: K,
    input: CloudTrailInputMap[K],
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke(operationId, input, options);
  }

  /** Invoke an operation with a raw JSON payload. */
  async invoke(
    operationId: CloudTrailOperationId,
    body: unknown = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const path = targetPath(operationId);
    const url = this.buildUrl(path);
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

  addTags(input: CloudTrailInputMap["AddTags"]): Promise<JsonObject> {
    return this.call("AddTags", input);
  }

  cancelQuery(input: CloudTrailInputMap["CancelQuery"]): Promise<JsonObject> {
    return this.call("CancelQuery", input);
  }

  createChannel(input: CloudTrailInputMap["CreateChannel"]): Promise<JsonObject> {
    return this.call("CreateChannel", input);
  }

  createEventDataStore(input: CloudTrailInputMap["CreateEventDataStore"]): Promise<JsonObject> {
    return this.call("CreateEventDataStore", input);
  }

  createTrail(input: CloudTrailInputMap["CreateTrail"]): Promise<JsonObject> {
    return this.call("CreateTrail", input);
  }

  deleteChannel(input: CloudTrailInputMap["DeleteChannel"]): Promise<JsonObject> {
    return this.call("DeleteChannel", input);
  }

  deleteEventDataStore(input: CloudTrailInputMap["DeleteEventDataStore"]): Promise<JsonObject> {
    return this.call("DeleteEventDataStore", input);
  }

  deleteResourcePolicy(input: CloudTrailInputMap["DeleteResourcePolicy"]): Promise<JsonObject> {
    return this.call("DeleteResourcePolicy", input);
  }

  deleteTrail(input: CloudTrailInputMap["DeleteTrail"]): Promise<JsonObject> {
    return this.call("DeleteTrail", input);
  }

  deregisterOrganizationDelegatedAdmin(
    input: CloudTrailInputMap["DeregisterOrganizationDelegatedAdmin"]
  ): Promise<JsonObject> {
    return this.call("DeregisterOrganizationDelegatedAdmin", input);
  }

  describeQuery(input: CloudTrailInputMap["DescribeQuery"]): Promise<JsonObject> {
    return this.call("DescribeQuery", input);
  }

  describeTrails(input: CloudTrailInputMap["DescribeTrails"] = {}): Promise<JsonObject> {
    return this.call("DescribeTrails", input);
  }

  getChannel(input: CloudTrailInputMap["GetChannel"]): Promise<JsonObject> {
    return this.call("GetChannel", input);
  }

  getEventDataStore(input: CloudTrailInputMap["GetEventDataStore"]): Promise<JsonObject> {
    return this.call("GetEventDataStore", input);
  }

  getEventSelectors(input: CloudTrailInputMap["GetEventSelectors"]): Promise<JsonObject> {
    return this.call("GetEventSelectors", input);
  }

  getImport(input: CloudTrailInputMap["GetImport"]): Promise<JsonObject> {
    return this.call("GetImport", input);
  }

  getInsightSelectors(input: CloudTrailInputMap["GetInsightSelectors"]): Promise<JsonObject> {
    return this.call("GetInsightSelectors", input);
  }

  getQueryResults(input: CloudTrailInputMap["GetQueryResults"]): Promise<JsonObject> {
    return this.call("GetQueryResults", input);
  }

  getResourcePolicy(input: CloudTrailInputMap["GetResourcePolicy"]): Promise<JsonObject> {
    return this.call("GetResourcePolicy", input);
  }

  getTrail(input: CloudTrailInputMap["GetTrail"]): Promise<JsonObject> {
    return this.call("GetTrail", input);
  }

  getTrailStatus(input: CloudTrailInputMap["GetTrailStatus"]): Promise<JsonObject> {
    return this.call("GetTrailStatus", input);
  }

  listChannels(input: CloudTrailInputMap["ListChannels"] = {}): Promise<JsonObject> {
    return this.call("ListChannels", input);
  }

  listEventDataStores(input: CloudTrailInputMap["ListEventDataStores"] = {}): Promise<JsonObject> {
    return this.call("ListEventDataStores", input);
  }

  listImportFailures(input: CloudTrailInputMap["ListImportFailures"]): Promise<JsonObject> {
    return this.call("ListImportFailures", input);
  }

  listImports(input: CloudTrailInputMap["ListImports"] = {}): Promise<JsonObject> {
    return this.call("ListImports", input);
  }

  listPublicKeys(input: CloudTrailInputMap["ListPublicKeys"] = {}): Promise<JsonObject> {
    return this.call("ListPublicKeys", input);
  }

  listQueries(input: CloudTrailInputMap["ListQueries"]): Promise<JsonObject> {
    return this.call("ListQueries", input);
  }

  listTags(input: CloudTrailInputMap["ListTags"]): Promise<JsonObject> {
    return this.call("ListTags", input);
  }

  listTrails(input: CloudTrailInputMap["ListTrails"] = {}): Promise<JsonObject> {
    return this.call("ListTrails", input);
  }

  lookupEvents(input: CloudTrailInputMap["LookupEvents"] = {}): Promise<JsonObject> {
    return this.call("LookupEvents", input);
  }

  putEventSelectors(input: CloudTrailInputMap["PutEventSelectors"]): Promise<JsonObject> {
    return this.call("PutEventSelectors", input);
  }

  putInsightSelectors(input: CloudTrailInputMap["PutInsightSelectors"]): Promise<JsonObject> {
    return this.call("PutInsightSelectors", input);
  }

  putResourcePolicy(input: CloudTrailInputMap["PutResourcePolicy"]): Promise<JsonObject> {
    return this.call("PutResourcePolicy", input);
  }

  registerOrganizationDelegatedAdmin(
    input: CloudTrailInputMap["RegisterOrganizationDelegatedAdmin"]
  ): Promise<JsonObject> {
    return this.call("RegisterOrganizationDelegatedAdmin", input);
  }

  removeTags(input: CloudTrailInputMap["RemoveTags"]): Promise<JsonObject> {
    return this.call("RemoveTags", input);
  }

  restoreEventDataStore(input: CloudTrailInputMap["RestoreEventDataStore"]): Promise<JsonObject> {
    return this.call("RestoreEventDataStore", input);
  }

  startEventDataStoreIngestion(
    input: CloudTrailInputMap["StartEventDataStoreIngestion"]
  ): Promise<JsonObject> {
    return this.call("StartEventDataStoreIngestion", input);
  }

  startImport(input: CloudTrailInputMap["StartImport"] = {}): Promise<JsonObject> {
    return this.call("StartImport", input);
  }

  startLogging(input: CloudTrailInputMap["StartLogging"]): Promise<JsonObject> {
    return this.call("StartLogging", input);
  }

  startQuery(input: CloudTrailInputMap["StartQuery"] = {}): Promise<JsonObject> {
    return this.call("StartQuery", input);
  }

  stopEventDataStoreIngestion(
    input: CloudTrailInputMap["StopEventDataStoreIngestion"]
  ): Promise<JsonObject> {
    return this.call("StopEventDataStoreIngestion", input);
  }

  stopImport(input: CloudTrailInputMap["StopImport"]): Promise<JsonObject> {
    return this.call("StopImport", input);
  }

  stopLogging(input: CloudTrailInputMap["StopLogging"]): Promise<JsonObject> {
    return this.call("StopLogging", input);
  }

  updateChannel(input: CloudTrailInputMap["UpdateChannel"]): Promise<JsonObject> {
    return this.call("UpdateChannel", input);
  }

  updateEventDataStore(input: CloudTrailInputMap["UpdateEventDataStore"]): Promise<JsonObject> {
    return this.call("UpdateEventDataStore", input);
  }

  updateTrail(input: CloudTrailInputMap["UpdateTrail"]): Promise<JsonObject> {
    return this.call("UpdateTrail", input);
  }
}

/** Convenience factory mirroring `new CloudTrailClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudTrailClient {
  return new CloudTrailClient(options);
}
