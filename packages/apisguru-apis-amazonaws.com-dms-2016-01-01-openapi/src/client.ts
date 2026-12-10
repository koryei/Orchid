/**
 * Zero-dependency TypeScript SDK for AWS Database Migration Service (2016-01-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";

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

/** Options accepted by every SDK call. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link DmsClient}. */
export interface DmsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DmsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "DmsApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Default Amazon Web Services region of the SDK. */
export const DEFAULT_REGION = "us-east-1";
/** Prefix of the `X-Amz-Target` selector for this service. */
export const SERVICE_TARGET_PREFIX = "AmazonDMSv20160101";
/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://dms.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATIONS = [
  "AddTagsToResource",
  "ApplyPendingMaintenanceAction",
  "BatchStartRecommendations",
  "CancelReplicationTaskAssessmentRun",
  "CreateDataProvider",
  "CreateEndpoint",
  "CreateEventSubscription",
  "CreateFleetAdvisorCollector",
  "CreateInstanceProfile",
  "CreateMigrationProject",
  "CreateReplicationConfig",
  "CreateReplicationInstance",
  "CreateReplicationSubnetGroup",
  "CreateReplicationTask",
  "DeleteCertificate",
  "DeleteConnection",
  "DeleteDataProvider",
  "DeleteEndpoint",
  "DeleteEventSubscription",
  "DeleteFleetAdvisorCollector",
  "DeleteFleetAdvisorDatabases",
  "DeleteInstanceProfile",
  "DeleteMigrationProject",
  "DeleteReplicationConfig",
  "DeleteReplicationInstance",
  "DeleteReplicationSubnetGroup",
  "DeleteReplicationTask",
  "DeleteReplicationTaskAssessmentRun",
  "DescribeAccountAttributes",
  "DescribeApplicableIndividualAssessments",
  "DescribeCertificates",
  "DescribeConnections",
  "DescribeConversionConfiguration",
  "DescribeDataProviders",
  "DescribeEndpointSettings",
  "DescribeEndpointTypes",
  "DescribeEndpoints",
  "DescribeEngineVersions",
  "DescribeEventCategories",
  "DescribeEventSubscriptions",
  "DescribeEvents",
  "DescribeExtensionPackAssociations",
  "DescribeFleetAdvisorCollectors",
  "DescribeFleetAdvisorDatabases",
  "DescribeFleetAdvisorLsaAnalysis",
  "DescribeFleetAdvisorSchemaObjectSummary",
  "DescribeFleetAdvisorSchemas",
  "DescribeInstanceProfiles",
  "DescribeMetadataModelAssessments",
  "DescribeMetadataModelConversions",
  "DescribeMetadataModelExportsAsScript",
  "DescribeMetadataModelExportsToTarget",
  "DescribeMetadataModelImports",
  "DescribeMigrationProjects",
  "DescribeOrderableReplicationInstances",
  "DescribePendingMaintenanceActions",
  "DescribeRecommendationLimitations",
  "DescribeRecommendations",
  "DescribeRefreshSchemasStatus",
  "DescribeReplicationConfigs",
  "DescribeReplicationInstanceTaskLogs",
  "DescribeReplicationInstances",
  "DescribeReplicationSubnetGroups",
  "DescribeReplicationTableStatistics",
  "DescribeReplicationTaskAssessmentResults",
  "DescribeReplicationTaskAssessmentRuns",
  "DescribeReplicationTaskIndividualAssessments",
  "DescribeReplicationTasks",
  "DescribeReplications",
  "DescribeSchemas",
  "DescribeTableStatistics",
  "ExportMetadataModelAssessment",
  "ImportCertificate",
  "ListTagsForResource",
  "ModifyConversionConfiguration",
  "ModifyDataProvider",
  "ModifyEndpoint",
  "ModifyEventSubscription",
  "ModifyInstanceProfile",
  "ModifyMigrationProject",
  "ModifyReplicationConfig",
  "ModifyReplicationInstance",
  "ModifyReplicationSubnetGroup",
  "ModifyReplicationTask",
  "MoveReplicationTask",
  "RebootReplicationInstance",
  "RefreshSchemas",
  "ReloadReplicationTables",
  "ReloadTables",
  "RemoveTagsFromResource",
  "RunFleetAdvisorLsaAnalysis",
  "StartExtensionPackAssociation",
  "StartMetadataModelAssessment",
  "StartMetadataModelConversion",
  "StartMetadataModelExportAsScript",
  "StartMetadataModelExportToTarget",
  "StartMetadataModelImport",
  "StartRecommendations",
  "StartReplication",
  "StartReplicationTask",
  "StartReplicationTaskAssessment",
  "StartReplicationTaskAssessmentRun",
  "StopReplication",
  "StopReplicationTask",
  "TestConnection",
  "UpdateSubscriptionsToEventBridge",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATIONS)[number];

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/** One callable operation bound to a client. */
export type OperationFn = (body?: JsonObject, options?: RequestOptions) => Promise<JsonObject>;

/** Map of every operation id to its callable method. */
export type DmsApi = { readonly [K in OperationId]: OperationFn };

/** Body members that AWS exposes as query-string parameters instead. */
const QUERY_MEMBERS = ["MaxRecords", "Marker", "NextToken"] as const;

function splitQuery(body: JsonObject | undefined): {
  payload: JsonObject | undefined;
  query: Record<string, string | number | undefined>;
} {
  if (body === undefined) {
    return { payload: undefined, query: {} };
  }
  const query: Record<string, string | number | undefined> = {};
  const payload: JsonObject = { ...body };
  for (const key of QUERY_MEMBERS) {
    const value = payload[key];
    if (typeof value === "string" || typeof value === "number") {
      query[key] = value;
      delete payload[key];
    }
  }
  return { payload, query };
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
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
 * Client for AWS Database Migration Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every operation stays a thin, typed wrapper exposed on {@link api}.
 */
export class DmsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  /** Every operation of the service as a callable, typed method. */
  readonly api: DmsApi;

  constructor(config: DmsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://dms.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    const api = {} as { [K in OperationId]: OperationFn };
    for (const operationId of OPERATIONS) {
      api[operationId] = (body, options) => this.call(operationId, body, options);
    }
    this.api = api;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Invokes one operation, returning its parsed JSON response. */
  async call<T = JsonObject>(
    operationId: OperationId,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const { payload, query } = splitQuery(body);
    const url = this.buildUrl(appendQuery(operationPath(operationId), query));
    const serialized = payload === undefined ? undefined : JSON.stringify(payload);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: serialized,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new DmsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DmsApiError || external?.aborted === true) {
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
}

/** Creates a client with the given configuration. */
export function createClient(config: DmsClientConfig = {}): DmsClient {
  return new DmsClient(config);
}
