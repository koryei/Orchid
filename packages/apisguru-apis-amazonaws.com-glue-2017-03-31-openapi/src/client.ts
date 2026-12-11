/**
 * Zero-dependency TypeScript SDK for AWS Glue
 * (`apisguru-apis-amazonaws.com-glue-2017-03-31-openapi`).
 *
 * The AWS Glue OpenAPI document describes the AWS JSON 1.1 protocol: every
 * operation is `POST /#X-Amz-Target=AWSGlue.<Operation>`. The documented path is
 * preserved verbatim in {@link SDK_ENDPOINTS} for 100% parity, while real
 * requests are sent to the service root with the `X-Amz-Target` header, exactly
 * as the AWS service expects.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** Value of the `X-Amz-Target` header sent for this operation. */
  readonly target: string;
}

/** JSON primitives and containers accepted/returned by the Glue API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object payload. */
export interface JsonObject {
  [key: string]: JsonValue;
}

const OPERATIONS = [
  "BatchCreatePartition",
  "BatchDeleteConnection",
  "BatchDeletePartition",
  "BatchDeleteTable",
  "BatchDeleteTableVersion",
  "BatchGetBlueprints",
  "BatchGetCrawlers",
  "BatchGetCustomEntityTypes",
  "BatchGetDataQualityResult",
  "BatchGetDevEndpoints",
  "BatchGetJobs",
  "BatchGetPartition",
  "BatchGetTriggers",
  "BatchGetWorkflows",
  "BatchStopJobRun",
  "BatchUpdatePartition",
  "CancelDataQualityRuleRecommendationRun",
  "CancelDataQualityRulesetEvaluationRun",
  "CancelMLTaskRun",
  "CancelStatement",
  "CheckSchemaVersionValidity",
  "CreateBlueprint",
  "CreateClassifier",
  "CreateConnection",
  "CreateCrawler",
  "CreateCustomEntityType",
  "CreateDataQualityRuleset",
  "CreateDatabase",
  "CreateDevEndpoint",
  "CreateJob",
  "CreateMLTransform",
  "CreatePartition",
  "CreatePartitionIndex",
  "CreateRegistry",
  "CreateSchema",
  "CreateScript",
  "CreateSecurityConfiguration",
  "CreateSession",
  "CreateTable",
  "CreateTrigger",
  "CreateUserDefinedFunction",
  "CreateWorkflow",
  "DeleteBlueprint",
  "DeleteClassifier",
  "DeleteColumnStatisticsForPartition",
  "DeleteColumnStatisticsForTable",
  "DeleteConnection",
  "DeleteCrawler",
  "DeleteCustomEntityType",
  "DeleteDataQualityRuleset",
  "DeleteDatabase",
  "DeleteDevEndpoint",
  "DeleteJob",
  "DeleteMLTransform",
  "DeletePartition",
  "DeletePartitionIndex",
  "DeleteRegistry",
  "DeleteResourcePolicy",
  "DeleteSchema",
  "DeleteSchemaVersions",
  "DeleteSecurityConfiguration",
  "DeleteSession",
  "DeleteTable",
  "DeleteTableVersion",
  "DeleteTrigger",
  "DeleteUserDefinedFunction",
  "DeleteWorkflow",
  "GetBlueprint",
  "GetBlueprintRun",
  "GetBlueprintRuns",
  "GetCatalogImportStatus",
  "GetClassifier",
  "GetClassifiers",
  "GetColumnStatisticsForPartition",
  "GetColumnStatisticsForTable",
  "GetConnection",
  "GetConnections",
  "GetCrawler",
  "GetCrawlerMetrics",
  "GetCrawlers",
  "GetCustomEntityType",
  "GetDataCatalogEncryptionSettings",
  "GetDataQualityResult",
  "GetDataQualityRuleRecommendationRun",
  "GetDataQualityRuleset",
  "GetDataQualityRulesetEvaluationRun",
  "GetDatabase",
  "GetDatabases",
  "GetDataflowGraph",
  "GetDevEndpoint",
  "GetDevEndpoints",
  "GetJob",
  "GetJobBookmark",
  "GetJobRun",
  "GetJobRuns",
  "GetJobs",
  "GetMLTaskRun",
  "GetMLTaskRuns",
  "GetMLTransform",
  "GetMLTransforms",
  "GetMapping",
  "GetPartition",
  "GetPartitionIndexes",
  "GetPartitions",
  "GetPlan",
  "GetRegistry",
  "GetResourcePolicies",
  "GetResourcePolicy",
  "GetSchema",
  "GetSchemaByDefinition",
  "GetSchemaVersion",
  "GetSchemaVersionsDiff",
  "GetSecurityConfiguration",
  "GetSecurityConfigurations",
  "GetSession",
  "GetStatement",
  "GetTable",
  "GetTableVersion",
  "GetTableVersions",
  "GetTables",
  "GetTags",
  "GetTrigger",
  "GetTriggers",
  "GetUnfilteredPartitionMetadata",
  "GetUnfilteredPartitionsMetadata",
  "GetUnfilteredTableMetadata",
  "GetUserDefinedFunction",
  "GetUserDefinedFunctions",
  "GetWorkflow",
  "GetWorkflowRun",
  "GetWorkflowRunProperties",
  "GetWorkflowRuns",
  "ImportCatalogToGlue",
  "ListBlueprints",
  "ListCrawlers",
  "ListCrawls",
  "ListCustomEntityTypes",
  "ListDataQualityResults",
  "ListDataQualityRuleRecommendationRuns",
  "ListDataQualityRulesetEvaluationRuns",
  "ListDataQualityRulesets",
  "ListDevEndpoints",
  "ListJobs",
  "ListMLTransforms",
  "ListRegistries",
  "ListSchemaVersions",
  "ListSchemas",
  "ListSessions",
  "ListStatements",
  "ListTriggers",
  "ListWorkflows",
  "PutDataCatalogEncryptionSettings",
  "PutResourcePolicy",
  "PutSchemaVersionMetadata",
  "PutWorkflowRunProperties",
  "QuerySchemaVersionMetadata",
  "RegisterSchemaVersion",
  "RemoveSchemaVersionMetadata",
  "ResetJobBookmark",
  "ResumeWorkflowRun",
  "RunStatement",
  "SearchTables",
  "StartBlueprintRun",
  "StartCrawler",
  "StartCrawlerSchedule",
  "StartDataQualityRuleRecommendationRun",
  "StartDataQualityRulesetEvaluationRun",
  "StartExportLabelsTaskRun",
  "StartImportLabelsTaskRun",
  "StartJobRun",
  "StartMLEvaluationTaskRun",
  "StartMLLabelingSetGenerationTaskRun",
  "StartTrigger",
  "StartWorkflowRun",
  "StopCrawler",
  "StopCrawlerSchedule",
  "StopSession",
  "StopTrigger",
  "StopWorkflowRun",
  "TagResource",
  "UntagResource",
  "UpdateBlueprint",
  "UpdateClassifier",
  "UpdateColumnStatisticsForPartition",
  "UpdateColumnStatisticsForTable",
  "UpdateConnection",
  "UpdateCrawler",
  "UpdateCrawlerSchedule",
  "UpdateDataQualityRuleset",
  "UpdateDatabase",
  "UpdateDevEndpoint",
  "UpdateJob",
  "UpdateJobFromSourceControl",
  "UpdateMLTransform",
  "UpdatePartition",
  "UpdateRegistry",
  "UpdateSchema",
  "UpdateSourceControlFromJob",
  "UpdateTable",
  "UpdateTrigger",
  "UpdateUserDefinedFunction",
  "UpdateWorkflow",
] as const;

/** Every operation name described by the OpenAPI document. */
export type OperationId = (typeof OPERATIONS)[number];

const PATH_PREFIX = "/#X-Amz-Target=AWSGlue.";
const TARGET_PREFIX = "AWSGlue.";

function toEndpoint(operationId: OperationId): EndpointSpec {
  return {
    method: "POST",
    path: `${PATH_PREFIX}${operationId}`,
    operationId,
    target: `${TARGET_PREFIX}${operationId}`,
  };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(toEndpoint);

const ENDPOINTS_BY_ID = new Map<string, EndpointSpec>(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Query-string parameters, e.g. pagination `MaxResults` / `NextToken`. */
  query?: Record<string, string | number | undefined>;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Service endpoint, defaults to `https://glue.us-east-1.amazonaws.com`. */
  endpoint?: string;
  /** Extra headers merged into every request (e.g. `Authorization`). */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_ENDPOINT = "https://glue.us-east-1.amazonaws.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for AWS Glue.
 *
 * @example
 * const client = new OrchidClient({ endpoint: "https://glue.us-east-1.amazonaws.com" });
 * const out = await client.getTable({ DatabaseName: "db", Name: "tbl" });
 */
export class OrchidClient {
  readonly endpoint: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.endpoint = options.endpoint ?? DEFAULT_ENDPOINT;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve an operation descriptor, throwing for unknown operation ids. */
  operation(operationId: OperationId): EndpointSpec {
    const found = ENDPOINTS_BY_ID.get(operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Build the request URL for the service (optionally with query parameters). */
  buildUrl(query: Record<string, string | number | undefined> = {}): URL {
    const url = new URL(this.endpoint);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any Glue operation by id with a JSON request body. */
  async call<T = JsonObject>(
    operationId: OperationId,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = this.operation(operationId);
    const url = this.buildUrl(options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/json");
        headers.set("X-Amz-Target", sanitizeHeaderValue(endpoint.target));
        for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        const response = await this.fetchFn(url, {
          method: endpoint.method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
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
    throw new Error(`Request failed: ${operationId}`);
  }

  /** `BatchCreatePartition` */
  batchCreatePartition(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchCreatePartition", body, options);
  }

  /** `CreateTable` */
  createTable(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateTable", body, options);
  }

  /** `DeleteJob` */
  deleteJob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteJob", body, options);
  }

  /** `GetDatabase` */
  getDatabase(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetDatabase", body, options);
  }

  /** `GetJobs` */
  getJobs(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetJobs", body, options);
  }

  /** `GetTable` */
  getTable(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetTable", body, options);
  }

  /** `GetTables` */
  getTables(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("GetTables", body, options);
  }

  /** `StartJobRun` */
  startJobRun(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("StartJobRun", body, options);
  }

  /** `TagResource` */
  tagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", body, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
