/**
 * Zero-dependency TypeScript SDK for Amazon Personalize (2018-05-22).
 *
 * Built on Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`. Every operation is a `POST` to the service root with
 * the operation selected by the `X-Amz-Target` header, matching the AWS JSON
 * protocol described by the OpenAPI document. AWS Signature V4 headers are
 * supplied by the caller through `headers`.
 */

/** Loose JSON object shape used for free-form AWS payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Pagination parameters sent as query string for the list operations. */
export interface PageParams {
  maxResults?: number;
  nextToken?: string;
}

/** Configuration for {@link PersonalizeClient}. */
export interface PersonalizeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Amazon Resource Name of a dataset, solution, campaign or filter. */
export type Arn = string;
/** Human readable resource name (1-63 characters). */
export type Name = string;
/** ARN of an IAM role assumed by the service. */
export type RoleArn = string;
/** ARN of a Key Management Service key. */
export type KmsKeyArn = string;
/** Dataset type such as Interactions, Items or Users. */
export type DatasetType = string;
/** Domain of a Domain dataset group. */
export type Domain = "ECOMMERCE" | "VIDEO_ON_DEMAND";
/** Event tracker ID passed to the events API. */
export type TrackingId = string;
/** Opaque pagination cursor. */
export type NextToken = string;
/** One resource tag. */
export type Tag = { key: string; value: string };
/** Keys of the tags to remove from a resource. */
export type TagKeys = string[];

/** Error thrown for every non-2xx response. */
export class PersonalizeApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(message);
    this.name = "PersonalizeApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL used when no region or base URL is configured. */
export const DEFAULT_BASE_URL = `https://personalize.${DEFAULT_REGION}.amazonaws.com`;

/** Value prefix of the `X-Amz-Target` header for this service. */
export const SERVICE_TARGET = "AmazonPersonalize";

/**
 * Request path of an operation: the service root plus the documentation-only
 * `X-Amz-Target` fragment that identifies the operation.
 */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET}.${operationId}`;
}

/**
 * Request and response shapes of every operation, keyed by operation ID.
 *
 * Request shapes list the fields the OpenAPI document marks as required; the
 * index signature keeps the remaining documented members usable. Response
 * shapes expose the top-level members of each documented response.
 */
export interface Operations {
  CreateBatchInferenceJob: {
    req: { jobName: Name; solutionVersionArn: Arn; jobInput: JsonObject; jobOutput: JsonObject; roleArn: RoleArn } & JsonObject;
    res: { batchInferenceJobArn?: Arn };
  };
  CreateBatchSegmentJob: {
    req: { jobName: Name; solutionVersionArn: Arn; jobInput: JsonObject; jobOutput: JsonObject; roleArn: RoleArn } & JsonObject;
    res: { batchSegmentJobArn?: Arn };
  };
  CreateCampaign: {
    req: { name: Name; solutionVersionArn: Arn } & JsonObject;
    res: { campaignArn?: Arn };
  };
  CreateDataset: {
    req: { name: Name; schemaArn: Arn; datasetGroupArn: Arn; datasetType: DatasetType } & JsonObject;
    res: { datasetArn?: Arn };
  };
  CreateDatasetExportJob: {
    req: { jobName: Name; datasetArn: Arn; roleArn: RoleArn; jobOutput: JsonObject } & JsonObject;
    res: { datasetExportJobArn?: Arn };
  };
  CreateDatasetGroup: {
    req: { name: Name } & JsonObject;
    res: { datasetGroupArn?: Arn; domain?: Domain };
  };
  CreateDatasetImportJob: {
    req: { jobName: Name; datasetArn: Arn; dataSource: JsonObject; roleArn: RoleArn } & JsonObject;
    res: { datasetImportJobArn?: Arn };
  };
  CreateEventTracker: {
    req: { name: Name; datasetGroupArn: Arn } & JsonObject;
    res: { eventTrackerArn?: Arn; trackingId?: TrackingId };
  };
  CreateFilter: {
    req: { name: Name; datasetGroupArn: Arn; filterExpression: string } & JsonObject;
    res: { filterArn?: Arn };
  };
  CreateMetricAttribution: {
    req: { name: Name; datasetGroupArn: Arn; metrics: JsonObject[]; metricsOutputConfig: JsonObject } & JsonObject;
    res: { metricAttributionArn?: Arn };
  };
  CreateRecommender: {
    req: { name: Name; datasetGroupArn: Arn; recipeArn: Arn } & JsonObject;
    res: { recommenderArn?: Arn };
  };
  CreateSchema: {
    req: { name: Name; schema: string } & JsonObject;
    res: { schemaArn?: Arn };
  };
  CreateSolution: {
    req: { name: Name; datasetGroupArn: Arn } & JsonObject;
    res: { solutionArn?: Arn };
  };
  CreateSolutionVersion: {
    req: { solutionArn: Arn } & JsonObject;
    res: { solutionVersionArn?: Arn };
  };
  DeleteCampaign: { req: { campaignArn: Arn }; res: void };
  DeleteDataset: { req: { datasetArn: Arn }; res: void };
  DeleteDatasetGroup: { req: { datasetGroupArn: Arn }; res: void };
  DeleteEventTracker: { req: { eventTrackerArn: Arn }; res: void };
  DeleteFilter: { req: { filterArn: Arn }; res: void };
  DeleteMetricAttribution: { req: { metricAttributionArn: Arn }; res: void };
  DeleteRecommender: { req: { recommenderArn: Arn }; res: void };
  DeleteSchema: { req: { schemaArn: Arn }; res: void };
  DeleteSolution: { req: { solutionArn: Arn }; res: void };
  DescribeAlgorithm: { req: { algorithmArn: Arn }; res: { algorithm?: JsonObject } };
  DescribeBatchInferenceJob: {
    req: { batchInferenceJobArn: Arn };
    res: { batchInferenceJob?: JsonObject };
  };
  DescribeBatchSegmentJob: {
    req: { batchSegmentJobArn: Arn };
    res: { batchSegmentJob?: JsonObject };
  };
  DescribeCampaign: { req: { campaignArn: Arn }; res: { campaign?: JsonObject } };
  DescribeDataset: { req: { datasetArn: Arn }; res: { dataset?: JsonObject } };
  DescribeDatasetExportJob: {
    req: { datasetExportJobArn: Arn };
    res: { datasetExportJob?: JsonObject };
  };
  DescribeDatasetGroup: { req: { datasetGroupArn: Arn }; res: { datasetGroup?: JsonObject } };
  DescribeDatasetImportJob: {
    req: { datasetImportJobArn: Arn };
    res: { datasetImportJob?: JsonObject };
  };
  DescribeEventTracker: { req: { eventTrackerArn: Arn }; res: { eventTracker?: JsonObject } };
  DescribeFeatureTransformation: {
    req: { featureTransformationArn: Arn };
    res: { featureTransformation?: JsonObject };
  };
  DescribeFilter: { req: { filterArn: Arn }; res: { filter?: JsonObject } };
  DescribeMetricAttribution: {
    req: { metricAttributionArn: Arn };
    res: { metricAttribution?: JsonObject };
  };
  DescribeRecipe: { req: { recipeArn: Arn }; res: { recipe?: JsonObject } };
  DescribeRecommender: { req: { recommenderArn: Arn }; res: { recommender?: JsonObject } };
  DescribeSchema: { req: { schemaArn: Arn }; res: { schema?: JsonObject } };
  DescribeSolution: { req: { solutionArn: Arn }; res: { solution?: JsonObject } };
  DescribeSolutionVersion: {
    req: { solutionVersionArn: Arn };
    res: { solutionVersion?: JsonObject };
  };
  GetSolutionMetrics: {
    req: { solutionVersionArn: Arn };
    res: { solutionVersionArn?: Arn; metrics?: Record<string, number> };
  };
  ListBatchInferenceJobs: {
    req: JsonObject;
    res: { batchInferenceJobs?: JsonObject[]; nextToken?: NextToken };
  };
  ListBatchSegmentJobs: {
    req: JsonObject;
    res: { batchSegmentJobs?: JsonObject[]; nextToken?: NextToken };
  };
  ListCampaigns: { req: JsonObject; res: { campaigns?: JsonObject[]; nextToken?: NextToken } };
  ListDatasetExportJobs: {
    req: JsonObject;
    res: { datasetExportJobs?: JsonObject[]; nextToken?: NextToken };
  };
  ListDatasetGroups: {
    req: JsonObject;
    res: { datasetGroups?: JsonObject[]; nextToken?: NextToken };
  };
  ListDatasetImportJobs: {
    req: JsonObject;
    res: { datasetImportJobs?: JsonObject[]; nextToken?: NextToken };
  };
  ListDatasets: { req: JsonObject; res: { datasets?: JsonObject[]; nextToken?: NextToken } };
  ListEventTrackers: {
    req: JsonObject;
    res: { eventTrackers?: JsonObject[]; nextToken?: NextToken };
  };
  ListFilters: { req: JsonObject; res: { Filters?: JsonObject[]; nextToken?: NextToken } };
  ListMetricAttributionMetrics: {
    req: JsonObject;
    res: { metrics?: JsonObject[]; nextToken?: NextToken };
  };
  ListMetricAttributions: {
    req: JsonObject;
    res: { metricAttributions?: JsonObject[]; nextToken?: NextToken };
  };
  ListRecipes: { req: JsonObject; res: { recipes?: JsonObject[]; nextToken?: NextToken } };
  ListRecommenders: {
    req: JsonObject;
    res: { recommenders?: JsonObject[]; nextToken?: NextToken };
  };
  ListSchemas: { req: JsonObject; res: { schemas?: JsonObject[]; nextToken?: NextToken } };
  ListSolutionVersions: {
    req: JsonObject;
    res: { solutionVersions?: JsonObject[]; nextToken?: NextToken };
  };
  ListSolutions: { req: JsonObject; res: { solutions?: JsonObject[]; nextToken?: NextToken } };
  ListTagsForResource: { req: { resourceArn: Arn }; res: { tags?: Tag[] } };
  StartRecommender: { req: { recommenderArn: Arn }; res: { recommenderArn?: Arn } };
  StopRecommender: { req: { recommenderArn: Arn }; res: { recommenderArn?: Arn } };
  StopSolutionVersionCreation: { req: { solutionVersionArn: Arn }; res: void };
  TagResource: { req: { resourceArn: Arn; tags: Tag[] }; res: JsonObject };
  UntagResource: { req: { resourceArn: Arn; tagKeys: TagKeys }; res: JsonObject };
  UpdateCampaign: { req: { campaignArn: Arn } & JsonObject; res: { campaignArn?: Arn } };
  UpdateDataset: { req: { datasetArn: Arn; schemaArn: Arn }; res: { datasetArn?: Arn } };
  UpdateMetricAttribution: { req: JsonObject; res: { metricAttributionArn?: Arn } };
  UpdateRecommender: {
    req: { recommenderArn: Arn; recommenderConfig: JsonObject };
    res: { recommenderArn?: Arn };
  };
}

/** Union of every operation ID in the OpenAPI document. */
export type OperationId = keyof Operations;

/** Request shape of operation `K`. */
export type Req<K extends OperationId> = Operations[K]["req"];

/** Response shape of operation `K`. */
export type Res<K extends OperationId> = Operations[K]["res"];

/** Every operation ID, in OpenAPI document order. */
export const OPERATION_IDS = [
  "CreateBatchInferenceJob",
  "CreateBatchSegmentJob",
  "CreateCampaign",
  "CreateDataset",
  "CreateDatasetExportJob",
  "CreateDatasetGroup",
  "CreateDatasetImportJob",
  "CreateEventTracker",
  "CreateFilter",
  "CreateMetricAttribution",
  "CreateRecommender",
  "CreateSchema",
  "CreateSolution",
  "CreateSolutionVersion",
  "DeleteCampaign",
  "DeleteDataset",
  "DeleteDatasetGroup",
  "DeleteEventTracker",
  "DeleteFilter",
  "DeleteMetricAttribution",
  "DeleteRecommender",
  "DeleteSchema",
  "DeleteSolution",
  "DescribeAlgorithm",
  "DescribeBatchInferenceJob",
  "DescribeBatchSegmentJob",
  "DescribeCampaign",
  "DescribeDataset",
  "DescribeDatasetExportJob",
  "DescribeDatasetGroup",
  "DescribeDatasetImportJob",
  "DescribeEventTracker",
  "DescribeFeatureTransformation",
  "DescribeFilter",
  "DescribeMetricAttribution",
  "DescribeRecipe",
  "DescribeRecommender",
  "DescribeSchema",
  "DescribeSolution",
  "DescribeSolutionVersion",
  "GetSolutionMetrics",
  "ListBatchInferenceJobs",
  "ListBatchSegmentJobs",
  "ListCampaigns",
  "ListDatasetExportJobs",
  "ListDatasetGroups",
  "ListDatasetImportJobs",
  "ListDatasets",
  "ListEventTrackers",
  "ListFilters",
  "ListMetricAttributionMetrics",
  "ListMetricAttributions",
  "ListRecipes",
  "ListRecommenders",
  "ListSchemas",
  "ListSolutionVersions",
  "ListSolutions",
  "ListTagsForResource",
  "StartRecommender",
  "StopRecommender",
  "StopSolutionVersionCreation",
  "TagResource",
  "UntagResource",
  "UpdateCampaign",
  "UpdateDataset",
  "UpdateMetricAttribution",
  "UpdateRecommender",
] as const satisfies readonly OperationId[];

/** Name of one operation, as listed in {@link OPERATION_IDS}. */
export type OperationName = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

const TEMPLATE_QUERY_SEPARATOR = "?";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Appends query parameters before the `#fragment` of `path`. Empty and
 * undefined values are dropped; array values are repeated once per item.
 */
export function appendQuery(path: string, params: object): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value as unknown[]) {
        entries.push([key, String(item)]);
      }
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
  const sep = head.includes(TEMPLATE_QUERY_SEPARATOR) ? "&" : TEMPLATE_QUERY_SEPARATOR;
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 * The `#fragment` of OpenAPI paths is documentation only and is never sent.
 *
 * @throws Error when the resolved URL is not on the base origin.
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
  url.hash = "";
  return url.toString();
}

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

function errorCode(body: unknown, status: number): string {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string" && raw.length > 0) {
      return raw.includes("#") ? raw.slice(raw.lastIndexOf("#") + 1) : raw;
    }
  }
  return `HTTP_${status}`;
}

/**
 * Client for Amazon Personalize.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * exponential backoff) live in one place so every operation stays a thin typed
 * wrapper around {@link PersonalizeClient.call}.
 */
export class PersonalizeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PersonalizeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://personalize.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The origin every request is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Invokes any operation by ID with a raw JSON body and optional pagination
   * query parameters.
   */
  async call<K extends OperationId>(
    operationId: K,
    input: Req<K>,
    page: PageParams = {},
    options?: RequestOptions
  ): Promise<Res<K>> {
    const path = appendQuery(targetPath(operationId), page);
    const url = this.buildUrl(path);
    const payload = JSON.stringify(input);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", "application/json");
        headers.set("X-Amz-Target", `${SERVICE_TARGET}.${operationId}`);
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
          return parsed as Res<K>;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new PersonalizeApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          errorCode(parsed, response.status),
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PersonalizeApiError) {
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
export function createClient(config: PersonalizeClientConfig = {}): PersonalizeClient {
  return new PersonalizeClient(config);
}
