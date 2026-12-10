/**
 * Zero-dependency TypeScript SDK for the Amazon Kinesis Analytics v1 API
 * (`apisguru-apis-amazonaws.com-kinesisanalytics-2015-08-14-openapi`).
 *
 * Every operation is an AWS JSON 1.1 `POST /` call that carries the operation
 * name in the `X-Amz-Target` header, so this client speaks the wire protocol
 * directly with Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The 20 operations defined by the OpenAPI document. */
export const OPERATION_IDS = [
  "AddApplicationCloudWatchLoggingOption",
  "AddApplicationInput",
  "AddApplicationInputProcessingConfiguration",
  "AddApplicationOutput",
  "AddApplicationReferenceDataSource",
  "CreateApplication",
  "DeleteApplication",
  "DeleteApplicationCloudWatchLoggingOption",
  "DeleteApplicationInputProcessingConfiguration",
  "DeleteApplicationOutput",
  "DeleteApplicationReferenceDataSource",
  "DescribeApplication",
  "DiscoverInputSchema",
  "ListApplications",
  "ListTagsForResource",
  "StartApplication",
  "StopApplication",
  "TagResource",
  "UntagResource",
  "UpdateApplication",
] as const;

/** Union of every operation name supported by this SDK. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** `X-Amz-Target` prefix used by the Kinesis Analytics 2015-08-14 service. */
export const TARGET_PREFIX = "KinesisAnalytics_20150814.";

/** Build the OpenAPI request path for an operation. */
export function targetPath(operation: OperationId): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}${operation}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** JSON primitive accepted in request payloads. */
export type JsonPrimitive = string | number | boolean | null;

/** A JSON object with arbitrary members. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Anything JSON-serialisable. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[] | readonly JsonValue[];

/** Constructor options for {@link KinesisAnalyticsClient}. */
export interface ClientOptions {
  /** API root, defaults to the us-east-1 endpoint of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent in the `Authorization` header (AWS Signature V4 or a bearer token). */
  authorization?: string;
  /** Extra headers merged into every request. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

/** Default endpoint from the first OpenAPI server entry (us-east-1). */
export const DEFAULT_BASE_URL = "https://kinesisanalytics.us-east-1.amazonaws.com";

/** Build the regional service endpoint. */
export function endpointForRegion(region: string): string {
  if (!/^[a-z]{2}(?:-[a-z]+)+-\d$/.test(region)) {
    throw new Error(`Invalid AWS region: ${region}`);
  }
  return `https://kinesisanalytics.${region}.amazonaws.com`;
}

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

function parseBody(text: string, ok: boolean): JsonObject {
  if (text.length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as JsonObject;
    }
    return { value: parsed };
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return { message: text };
  }
}

/** Key-value tag assigned to an application. */
export interface Tag extends JsonObject {
  readonly Key: string;
  readonly Value?: string;
}

/** Short application description returned by create/list operations. */
export interface ApplicationSummary extends JsonObject {
  readonly ApplicationName: string;
  readonly ApplicationARN: string;
  readonly ApplicationStatus: string;
}

/** Full application description returned by `DescribeApplication`. */
export interface ApplicationDetail extends JsonObject {
  readonly ApplicationName: string;
  readonly ApplicationARN: string;
  readonly ApplicationStatus: string;
  readonly ApplicationVersionId: number;
  readonly ApplicationDescription?: string;
  readonly ApplicationCode?: string;
}

/** Response of `CreateApplication`. */
export interface CreateApplicationOutput extends JsonObject {
  readonly ApplicationSummary: ApplicationSummary;
}

/** Response of `DescribeApplication`. */
export interface DescribeApplicationOutput extends JsonObject {
  readonly ApplicationDetail: ApplicationDetail;
}

/** Response of `ListApplications`. */
export interface ListApplicationsOutput extends JsonObject {
  readonly ApplicationSummaries: readonly ApplicationSummary[];
  readonly HasMoreApplications: boolean;
}

/** Response of `ListTagsForResource`. */
export interface ListTagsForResourceOutput extends JsonObject {
  readonly Tags?: readonly Tag[];
}

/** Input of `AddApplicationCloudWatchLoggingOption`. */
export interface AddApplicationCloudWatchLoggingOptionInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly CloudWatchLoggingOption: JsonObject;
}

/** Input of `AddApplicationInput`. */
export interface AddApplicationInputInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly Input: JsonObject;
}

/** Input of `AddApplicationInputProcessingConfiguration`. */
export interface AddApplicationInputProcessingConfigurationInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly InputId: string;
  readonly InputProcessingConfiguration: JsonObject;
}

/** Input of `AddApplicationOutput`. */
export interface AddApplicationOutputInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly Output: JsonObject;
}

/** Input of `AddApplicationReferenceDataSource`. */
export interface AddApplicationReferenceDataSourceInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly ReferenceDataSource: JsonObject;
}

/** Input of `CreateApplication`. */
export interface CreateApplicationInput extends JsonObject {
  readonly ApplicationName: string;
  readonly ApplicationDescription?: string;
  readonly Inputs?: readonly JsonObject[];
  readonly Outputs?: readonly JsonObject[];
  readonly CloudWatchLoggingOptions?: readonly JsonObject[];
  readonly ApplicationCode?: string;
  readonly Tags?: readonly Tag[];
}

/** Input of `DeleteApplication`. */
export interface DeleteApplicationInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CreateTimestamp: string;
}

/** Input of `DeleteApplicationCloudWatchLoggingOption`. */
export interface DeleteApplicationCloudWatchLoggingOptionInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly CloudWatchLoggingOptionId: string;
}

/** Input of `DeleteApplicationInputProcessingConfiguration`. */
export interface DeleteApplicationInputProcessingConfigurationInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly InputId: string;
}

/** Input of `DeleteApplicationOutput`. */
export interface DeleteApplicationOutputInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly OutputId: string;
}

/** Input of `DeleteApplicationReferenceDataSource`. */
export interface DeleteApplicationReferenceDataSourceInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly ReferenceId: string;
}

/** Input of `DescribeApplication`. */
export interface DescribeApplicationInput extends JsonObject {
  readonly ApplicationName: string;
}

/** Input of `DiscoverInputSchema`. */
export interface DiscoverInputSchemaInput extends JsonObject {
  readonly ResourceARN?: string;
  readonly RoleARN?: string;
  readonly InputStartingPositionConfiguration?: JsonObject;
  readonly S3Configuration?: JsonObject;
  readonly InputProcessingConfiguration?: JsonObject;
}

/** Input of `ListApplications`. */
export interface ListApplicationsInput extends JsonObject {
  readonly Limit?: number;
  readonly ExclusiveStartApplicationName?: string;
}

/** Input of `ListTagsForResource`. */
export interface ListTagsForResourceInput extends JsonObject {
  readonly ResourceARN: string;
}

/** Input of `StartApplication`. */
export interface StartApplicationInput extends JsonObject {
  readonly ApplicationName: string;
  readonly InputConfigurations: readonly JsonObject[];
}

/** Input of `StopApplication`. */
export interface StopApplicationInput extends JsonObject {
  readonly ApplicationName: string;
}

/** Input of `TagResource`. */
export interface TagResourceInput extends JsonObject {
  readonly ResourceARN: string;
  readonly Tags: readonly Tag[];
}

/** Input of `UntagResource`. */
export interface UntagResourceInput extends JsonObject {
  readonly ResourceARN: string;
  readonly TagKeys: readonly string[];
}

/** Input of `UpdateApplication`. */
export interface UpdateApplicationInput extends JsonObject {
  readonly ApplicationName: string;
  readonly CurrentApplicationVersionId: number;
  readonly ApplicationUpdate: JsonObject;
}

/**
 * Typed client for the Amazon Kinesis Analytics v1 API.
 *
 * @example
 * const client = new KinesisAnalyticsClient({ authorization: signedHeader });
 * const apps = await client.ListApplications({ Limit: 10 });
 */
export class KinesisAnalyticsClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization = options.authorization;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Split an OpenAPI path into the request URL and its `X-Amz-Target` value. */
  prepare(path: string): { url: URL; target: string | undefined } {
    const hashIndex = path.indexOf("#");
    const rawPath = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
    const fragment = hashIndex >= 0 ? path.slice(hashIndex + 1) : "";
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const marker = "X-Amz-Target=";
    const target = fragment.startsWith(marker) ? fragment.slice(marker.length) : undefined;
    return { url, target };
  }

  /** Build the request URL for a known endpoint path. */
  buildUrl(path: string): URL {
    return this.prepare(path).url;
  }

  /** `AddApplicationCloudWatchLoggingOption` — add a CloudWatch log stream to an application. */
  AddApplicationCloudWatchLoggingOption(
    input: AddApplicationCloudWatchLoggingOptionInput,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("AddApplicationCloudWatchLoggingOption", input, options);
  }

  /** `AddApplicationInput` — add a streaming source to an application. */
  AddApplicationInput(input: AddApplicationInputInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.invoke("AddApplicationInput", input, options);
  }

  /** `AddApplicationInputProcessingConfiguration` — attach an input preprocessor. */
  AddApplicationInputProcessingConfiguration(
    input: AddApplicationInputProcessingConfigurationInput,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("AddApplicationInputProcessingConfiguration", input, options);
  }

  /** `AddApplicationOutput` — add an external destination to an application. */
  AddApplicationOutput(input: AddApplicationOutputInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.invoke("AddApplicationOutput", input, options);
  }

  /** `AddApplicationReferenceDataSource` — add a reference data source. */
  AddApplicationReferenceDataSource(
    input: AddApplicationReferenceDataSourceInput,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("AddApplicationReferenceDataSource", input, options);
  }

  /** `CreateApplication` — create a Kinesis Analytics application. */
  CreateApplication(
    input: CreateApplicationInput,
    options: RequestOptions = {}
  ): Promise<CreateApplicationOutput> {
    return this.invoke("CreateApplication", input, options) as Promise<CreateApplicationOutput>;
  }

  /** `DeleteApplication` — delete an application and its artifacts. */
  DeleteApplication(input: DeleteApplicationInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.invoke("DeleteApplication", input, options);
  }

  /** `DeleteApplicationCloudWatchLoggingOption` — remove a CloudWatch log stream. */
  DeleteApplicationCloudWatchLoggingOption(
    input: DeleteApplicationCloudWatchLoggingOptionInput,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteApplicationCloudWatchLoggingOption", input, options);
  }

  /** `DeleteApplicationInputProcessingConfiguration` — remove an input preprocessor. */
  DeleteApplicationInputProcessingConfiguration(
    input: DeleteApplicationInputProcessingConfigurationInput,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteApplicationInputProcessingConfiguration", input, options);
  }

  /** `DeleteApplicationOutput` — remove an output configuration. */
  DeleteApplicationOutput(
    input: DeleteApplicationOutputInput,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteApplicationOutput", input, options);
  }

  /** `DeleteApplicationReferenceDataSource` — remove a reference data source. */
  DeleteApplicationReferenceDataSource(
    input: DeleteApplicationReferenceDataSourceInput,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteApplicationReferenceDataSource", input, options);
  }

  /** `DescribeApplication` — describe one application. */
  DescribeApplication(
    input: DescribeApplicationInput,
    options: RequestOptions = {}
  ): Promise<DescribeApplicationOutput> {
    return this.invoke("DescribeApplication", input, options) as Promise<DescribeApplicationOutput>;
  }

  /** `DiscoverInputSchema` — infer a schema from sampled stream records. */
  DiscoverInputSchema(input: DiscoverInputSchemaInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.invoke("DiscoverInputSchema", input, options);
  }

  /** `ListApplications` — list applications in the account. */
  ListApplications(
    input: ListApplicationsInput = {},
    options: RequestOptions = {}
  ): Promise<ListApplicationsOutput> {
    return this.invoke("ListApplications", input, options) as Promise<ListApplicationsOutput>;
  }

  /** `ListTagsForResource` — list tags assigned to an application. */
  ListTagsForResource(
    input: ListTagsForResourceInput,
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceOutput> {
    return this.invoke("ListTagsForResource", input, options) as Promise<ListTagsForResourceOutput>;
  }

  /** `StartApplication` — start consuming input. */
  StartApplication(input: StartApplicationInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.invoke("StartApplication", input, options);
  }

  /** `StopApplication` — stop consuming input. */
  StopApplication(input: StopApplicationInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.invoke("StopApplication", input, options);
  }

  /** `TagResource` — add key-value tags to an application. */
  TagResource(input: TagResourceInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.invoke("TagResource", input, options);
  }

  /** `UntagResource` — remove tags from an application. */
  UntagResource(input: UntagResourceInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.invoke("UntagResource", input, options);
  }

  /** `UpdateApplication` — update code, input or output configuration. */
  UpdateApplication(input: UpdateApplicationInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.invoke("UpdateApplication", input, options);
  }

  private async invoke(
    operation: OperationId,
    body: JsonObject,
    options: RequestOptions
  ): Promise<JsonObject> {
    const { url, target } = this.prepare(targetPath(operation));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/x-amz-json-1.1");
        if (target !== undefined) {
          headers.set("X-Amz-Target", sanitizeHeaderValue(target));
        }
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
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
        const message = typeof parsed.message === "string" ? parsed.message : `HTTP ${response.status}`;
        const code = typeof parsed.__type === "string" ? `${parsed.__type}: ` : "";
        throw new ApiError(`${code}${message}`, response.status, parsed);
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
    throw new Error(`Request failed: ${operation}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new KinesisAnalyticsClient(options)`. */
export function createClient(options: ClientOptions = {}): KinesisAnalyticsClient {
  return new KinesisAnalyticsClient(options);
}
