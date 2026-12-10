/**
 * Zero-dependency TypeScript SDK for the AWS Cost and Usage Report Service
 * (2017-01-06).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a POST to the service root carrying an
 * `X-Amz-Target` header that names the operation, plus a JSON body.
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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CurClient}. */
export interface CurClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CurApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "CurApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://cur.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "AWSOrigamiServiceGatewayService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of a Cost and Usage report; unique, case sensitive, no spaces. */
export type ReportName = string;
/** Generic opaque string used by pagination and messages. */
export type GenericString = string;
/** Maximum number of results returned by a paginated call. */
export type MaxResults = number;

/** Region of the S3 bucket that receives the report. */
export type AWSRegion =
  | "af-south-1"
  | "ap-east-1"
  | "ap-south-1"
  | "ap-south-2"
  | "ap-southeast-1"
  | "ap-southeast-2"
  | "ap-southeast-3"
  | "ap-northeast-1"
  | "ap-northeast-2"
  | "ap-northeast-3"
  | "ca-central-1"
  | "eu-central-1"
  | "eu-central-2"
  | "eu-west-1"
  | "eu-west-2"
  | "eu-west-3"
  | "eu-north-1"
  | "eu-south-1"
  | "eu-south-2"
  | "me-central-1"
  | "me-south-1"
  | "sa-east-1"
  | "us-east-1"
  | "us-east-2"
  | "us-west-1"
  | "us-west-2"
  | "cn-north-1"
  | "cn-northwest-1";

/** Additional manifest types AWS can create for a report. */
export type AdditionalArtifact = "REDSHIFT" | "QUICKSIGHT" | "ATHENA";

/** A list of additional artifacts. */
export type AdditionalArtifactList = AdditionalArtifact[];

/** Compression format AWS uses for the report. */
export type CompressionFormat = "ZIP" | "GZIP" | "Parquet";

/** Whether AWS should refresh a report after it has been finalized. */
export type RefreshClosedReports = boolean;

/** Length of time covered by the report. */
export type TimeUnit = "HOURLY" | "DAILY" | "MONTHLY";

/** Format AWS saves the report in. */
export type ReportFormat = "textORcsv" | "Parquet";

/** Versioning behaviour for delivered reports. */
export type ReportVersioning = "CREATE_NEW_REPORT" | "OVERWRITE_REPORT";

/** Additional content included in the report. */
export type SchemaElement = "RESOURCES" | "SPLIT_COST_ALLOCATION_DATA";

/** A list of schema elements. */
export type SchemaElementList = SchemaElement[];

/** S3 bucket that receives the report. */
export type S3Bucket = string;
/** Prefix AWS adds to the delivered report name. */
export type S3Prefix = string;
/** Amazon resource name of a billing view. */
export type BillingViewArn = string;
/** Message describing whether a deletion succeeded. */
export type DeleteResponseMessage = string;

/** A list of report definitions. */
export type ReportDefinitionList = ReportDefinition[];

/** The definition of an AWS Cost and Usage Report. */
export interface ReportDefinition {
  ReportName: ReportName;
  TimeUnit: TimeUnit;
  Format: ReportFormat;
  Compression: CompressionFormat;
  AdditionalSchemaElements: SchemaElementList;
  S3Bucket: S3Bucket;
  S3Prefix: S3Prefix;
  S3Region: AWSRegion;
  AdditionalArtifacts?: AdditionalArtifactList;
  RefreshClosedReports?: RefreshClosedReports;
  ReportVersioning?: ReportVersioning;
  BillingViewArn?: BillingViewArn;
}

export interface DeleteReportDefinitionRequest extends JsonObject {
  ReportName?: ReportName;
}

export interface DeleteReportDefinitionResponse extends JsonObject {
  ResponseMessage?: DeleteResponseMessage;
}

export interface DescribeReportDefinitionsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: GenericString;
}

export interface DescribeReportDefinitionsResponse extends JsonObject {
  ReportDefinitions?: ReportDefinitionList;
  NextToken?: GenericString;
}

export interface ModifyReportDefinitionRequest extends JsonObject {
  ReportName: ReportName;
  ReportDefinition: ReportDefinition;
}

export interface PutReportDefinitionRequest extends JsonObject {
  ReportDefinition: ReportDefinition;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "DeleteReportDefinition",
  "DescribeReportDefinitions",
  "ModifyReportDefinition",
  "PutReportDefinition",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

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
 * Client for the AWS Cost and Usage Report Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class CurClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CurClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://cur.${region}.amazonaws.com`).replace(/\/+$/, "");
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

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CurApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CurApiError || external?.aborted === true) {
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

  /** Deletes the specified report. */
  deleteReportDefinition(
    body: DeleteReportDefinitionRequest,
    options?: RequestOptions
  ): Promise<DeleteReportDefinitionResponse> {
    return this.invoke<DeleteReportDefinitionResponse>("DeleteReportDefinition", body, options);
  }

  /** Lists the AWS Cost and Usage reports available to this account. */
  describeReportDefinitions(
    body: DescribeReportDefinitionsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeReportDefinitionsResponse> {
    return this.invoke<DescribeReportDefinitionsResponse>("DescribeReportDefinitions", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Updates the preferences of an existing report. */
  modifyReportDefinition(
    body: ModifyReportDefinitionRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ModifyReportDefinition", body, options);
  }

  /** Creates a new report using the description that you provide. */
  putReportDefinition(
    body: PutReportDefinitionRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("PutReportDefinition", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CurClientConfig = {}): CurClient {
  return new CurClient(config);
}
