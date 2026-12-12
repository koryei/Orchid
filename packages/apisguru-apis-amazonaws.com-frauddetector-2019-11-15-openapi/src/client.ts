/**
 * Zero-dependency TypeScript SDK for Amazon Fraud Detector (2019-11-15).
 *
 * Every operation is an AWS JSON 1.1 `POST /` disambiguated by the
 * `X-Amz-Target` header. Dispatch is table-driven from {@link OPERATION_IDS}.
 * Request, retry, abort, paging and hostile-input helpers live in
 * `@factory/core`.
 */
import {
  GUARD_UNSAFE_KEYS,
  guardBaseUrl,
  guardHeaderName,
  guardHeaderValue,
  guardOperationId,
  guardRedactSecrets,
  guardSafeInput,
  guardSafePath,
} from "@factory/core/aws-json-guard";
import {
  awsErrorCodeFrom,
  awsIsCancelled,
  awsLinkAbort,
  awsPickQueryParams,
} from "@factory/core/aws-json-kit";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Free-form decoded JSON object. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Decoded AWS JSON 1.1 response body. */
export type ApiResult = JsonObject;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameter bag. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Names of the fields the OpenAPI document declares as query parameters. */
export const QUERY_PARAM_NAMES = ["maxResults", "nextToken"] as const;

/** API name of the service, as used in the `X-Amz-Target` header. */
export const TARGET_PREFIX = "AWSHawksNestServiceFacade";

/** API version of Amazon Fraud Detector. */
export const API_VERSION = "2019-11-15";

/** Default region used to derive the endpoint host. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint. */
export const DEFAULT_BASE_URL = `https://frauddetector.${DEFAULT_REGION}.amazonaws.com`;

/** Header carrying the AWS JSON operation name. */
export const TARGET_HEADER = "X-Amz-Target";

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${guardOperationId(operationId)}`;
}

/** Every operation defined by the OpenAPI document, in document order. */
export const OPERATION_IDS = [
  "BatchCreateVariable",
  "BatchGetVariable",
  "CancelBatchImportJob",
  "CancelBatchPredictionJob",
  "CreateBatchImportJob",
  "CreateBatchPredictionJob",
  "CreateDetectorVersion",
  "CreateList",
  "CreateModel",
  "CreateModelVersion",
  "CreateRule",
  "CreateVariable",
  "DeleteBatchImportJob",
  "DeleteBatchPredictionJob",
  "DeleteDetector",
  "DeleteDetectorVersion",
  "DeleteEntityType",
  "DeleteEvent",
  "DeleteEventType",
  "DeleteEventsByEventType",
  "DeleteExternalModel",
  "DeleteLabel",
  "DeleteList",
  "DeleteModel",
  "DeleteModelVersion",
  "DeleteOutcome",
  "DeleteRule",
  "DeleteVariable",
  "DescribeDetector",
  "DescribeModelVersions",
  "GetBatchImportJobs",
  "GetBatchPredictionJobs",
  "GetDeleteEventsByEventTypeStatus",
  "GetDetectorVersion",
  "GetDetectors",
  "GetEntityTypes",
  "GetEvent",
  "GetEventPrediction",
  "GetEventPredictionMetadata",
  "GetEventTypes",
  "GetExternalModels",
  "GetKMSEncryptionKey",
  "GetLabels",
  "GetListElements",
  "GetListsMetadata",
  "GetModelVersion",
  "GetModels",
  "GetOutcomes",
  "GetRules",
  "GetVariables",
  "ListEventPredictions",
  "ListTagsForResource",
  "PutDetector",
  "PutEntityType",
  "PutEventType",
  "PutExternalModel",
  "PutKMSEncryptionKey",
  "PutLabel",
  "PutOutcome",
  "SendEvent",
  "TagResource",
  "UntagResource",
  "UpdateDetectorVersion",
  "UpdateDetectorVersionMetadata",
  "UpdateDetectorVersionStatus",
  "UpdateEventLabel",
  "UpdateList",
  "UpdateModel",
  "UpdateModelVersion",
  "UpdateModelVersionStatus",
  "UpdateRuleMetadata",
  "UpdateRuleVersion",
  "UpdateVariable",
] as const;

/** Union of all operation identifiers of the API. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A key/value metadata pair attached to a resource. */
export interface Tag {
  readonly key?: string;
  readonly value?: string;
}

/** Metadata tags applied to a resource. */
export type Tags = readonly Tag[];

/** An error reported by a batch operation. */
export interface BatchError {
  readonly name?: string;
  readonly code?: number;
  readonly message?: string;
}

/** An entity (who performed the event) attached to an event. */
export interface Entity {
  readonly entityType: string;
  readonly entityId: string;
}

/** Entities attached to an event. */
export type Entities = readonly Entity[];

/** A rule reference: detector, rule id and rule version. */
export interface Rule {
  readonly detectorId: string;
  readonly ruleId: string;
  readonly ruleVersion: string;
}

/** Rule references. */
export type RuleList = readonly Rule[];

/** A model version reference used by a detector version. */
export interface ModelVersion {
  readonly modelId: string;
  readonly modelType: string;
  readonly modelVersionNumber: string;
  readonly arn?: string;
}

/** Model version references. */
export type ListOfModelVersions = readonly ModelVersion[];

/** A detector. */
export interface Detector {
  readonly detectorId?: string;
  readonly description?: string;
  readonly eventTypeName?: string;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** Detectors. */
export type DetectorList = readonly Detector[];

/** An outcome. */
export interface Outcome {
  readonly name?: string;
  readonly description?: string;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** Outcomes. */
export type OutcomeList = readonly Outcome[];

/** A KMS encryption key. */
export interface KMSKey {
  readonly kmsEncryptionKeyArn?: string;
}

/** Model score for one model. */
export interface ModelScores {
  readonly modelVersion?: ModelVersion;
  readonly scores?: Record<string, number>;
}

/** Model scores. */
export type ListOfModelScores = readonly ModelScores[];

/** Result of one evaluated rule. */
export interface RuleResult {
  readonly ruleId?: string;
  readonly outcomes?: readonly string[];
}

/** Rule results. */
export type ListOfRuleResults = readonly RuleResult[];

/** Summary of an external model. */
export interface ExternalModelSummary {
  readonly modelEndpoint?: string;
  readonly modelSource?: string;
}

/** Outputs of one external model. */
export interface ExternalModelOutputs {
  readonly externalModel?: ExternalModelSummary;
  readonly outputs?: Record<string, string>;
}

/** External model outputs. */
export type ListOfExternalModelOutputs = readonly ExternalModelOutputs[];

/** Constructor options for {@link FraudDetectorClient}. */
export interface ClientOptions {
  /** API base URL, defaults to the regional Fraud Detector endpoint. */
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
  /** External abort signal forwarded to every request. */
  readonly signal?: AbortSignal;
  /** Async source of short-lived credentials refreshed with single-flight. */
  readonly credentials?: CredentialsProvider;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Pagination parameters shared by list operations. */
export interface Pagination {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Error thrown for non-2xx responses; message and code are always redacted. */
export class FraudDetectorApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(guardRedactSecrets(message));
    this.name = "FraudDetectorApiError";
    this.status = status;
    this.code = guardRedactSecrets(code);
    this.body = body;
  }
}

/** Error thrown when the caller cancels a request through an `AbortSignal`. */
export class FraudDetectorAbortError extends Error {
  constructor(operationId: string) {
    super(`Request aborted: POST ${TARGET_PREFIX}.${guardOperationId(operationId)}`);
    this.name = "FraudDetectorAbortError";
  }
}

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

/** Query parameter names are plain identifiers. */
const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;

/** Control characters never travel in a query value. */
const QUERY_VALUE_BREAK = /[\r\n\u0000]/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

/** Credentials resolved by a {@link CredentialsProvider}. */
export interface Credentials {
  /** Headers carrying the credentials (for example `Authorization`). */
  readonly headers: Readonly<Record<string, string>>;
  /** Epoch milliseconds after which the credentials must be refreshed. */
  readonly expiresAt?: number;
}

/** Async source of short-lived credentials, typically a token endpoint. */
export type CredentialsProvider = () => Promise<Credentials>;

/** Response body shapes of the operations that return a typed payload. */
export interface OperationResults {
  GetDetectors: { readonly detectors?: DetectorList; readonly nextToken?: string };
  GetKMSEncryptionKey: { readonly kmsKey?: KMSKey };
  GetEventPrediction: {
    readonly modelScores?: ListOfModelScores;
    readonly ruleResults?: ListOfRuleResults;
    readonly externalModelOutputs?: ListOfExternalModelOutputs;
  };
  GetOutcomes: { readonly outcomes?: OutcomeList; readonly nextToken?: string };
}

/** Decoded result of one operation, `ApiResult` when untyped. */
export type OperationResult<K extends OperationId> = K extends keyof OperationResults
  ? OperationResults[K]
  : ApiResult;

/** Signature of one generated operation method. */
export type OperationMethod<K extends OperationId> = (
  input?: Record<string, unknown>,
  options?: RequestOptions
) => Promise<OperationResult<K>>;

/** Typed operation methods keyed by the lower-cased operation identifier. */
export type FraudDetectorOperations = { [K in OperationId as Uncapitalize<K>]: OperationMethod<K> };

type OperationImpl = (
  this: FraudDetectorClient,
  input?: Record<string, unknown>,
  options?: RequestOptions
) => Promise<unknown>;

/** Regions are lowercase identifiers; anything else could rewrite the host. */
const REGION = /^[a-z0-9-]{1,64}$/;

/** Redacts an unknown thrown value while keeping it an `Error`. */
function redactError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  return new Error(guardRedactSecrets(message));
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly operationId: OperationId;
  readonly body?: unknown;
  readonly query?: QueryParams;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Amazon Fraud Detector API.
 *
 * @example
 * const client = new FraudDetectorClient({ region: "eu-west-1" });
 * const { detectors } = await client.getDetectors({ maxResults: 10 });
 */
export class FraudDetectorClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly signal: AbortSignal | undefined;
  private readonly credentials: CredentialsProvider | undefined;
  private cachedCredentials: Credentials | null = null;
  private pendingCredentials: Promise<Credentials> | null = null;

  constructor(options: ClientOptions = {}) {
    const region = options.region ?? DEFAULT_REGION;
    if (!REGION.test(region)) {
      throw new Error("Invalid region");
    }
    this.region = region;
    this.baseUrl = options.baseUrl ?? `https://frauddetector.${region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.signal = options.signal;
    this.credentials = options.credentials;
  }

  /**
   * Build a same-origin URL for a known endpoint path. The `#X-Amz-Target`
   * fragment is dropped because the operation travels in a header.
   */
  buildUrl(path: string, query?: QueryParams): URL {
    const origin = guardBaseUrl(this.baseUrl);
    const rawPath = guardSafePath(path).split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(origin.origin + relative);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!QUERY_KEY.test(key) || GUARD_UNSAFE_KEYS.has(key)) {
        throw new Error("Invalid query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (QUERY_VALUE_BREAK.test(text)) {
          throw new Error("Invalid CRLF sequence in query value");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Resolves credentials with single-flight caching so concurrent requests
   * share one refresh instead of racing it (and never leak the token).
   */
  async resolveCredentials(): Promise<Credentials> {
    const cached = this.cachedCredentials;
    if (cached !== null && (cached.expiresAt === undefined || cached.expiresAt > Date.now())) {
      return cached;
    }
    this.cachedCredentials = null;
    if (this.pendingCredentials !== null) {
      return this.pendingCredentials;
    }
    const provider = this.credentials;
    if (provider === undefined) {
      return { headers: {} };
    }
    const pending = provider().then(
      (credentials) => {
        this.cachedCredentials = credentials;
        this.pendingCredentials = null;
        return credentials;
      },
      (error: unknown) => {
        this.pendingCredentials = null;
        throw redactError(error);
      }
    );
    this.pendingCredentials = pending;
    return pending;
  }

  /** Drops cached credentials so the next request refreshes them. */
  invalidateCredentials(): void {
    this.cachedCredentials = null;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = ApiResult>(
    operationId: OperationId,
    body: unknown = {},
    options: RequestOptions = {},
    query?: QueryParams
  ): Promise<TOut> {
    const raw = await this.call({ operationId, body, query, ...options });
    return (raw === undefined || raw === null ? {} : raw) as TOut;
  }

  private async call(args: CallArgs): Promise<unknown> {
    const url = this.buildUrl(targetPath(args.operationId), args.query);
    guardSafeInput(args.body ?? {});
    const payload = JSON.stringify(args.body ?? {});
    const extraHeaders = args.headers ?? {};
    const external = args.signal ?? this.signal;
    const credentials = (await this.resolveCredentials()).headers;
    if (awsIsCancelled(external)) {
      throw new FraudDetectorAbortError(args.operationId);
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...credentials, ...this.headers, ...extraHeaders })) {
      headers.set(guardHeaderName(key), guardHeaderValue(value));
    }
    headers.set("Content-Type", "application/x-amz-json-1.1");
    headers.set("Accept", "application/json");
    headers.set(TARGET_HEADER, `${TARGET_PREFIX}.${guardOperationId(args.operationId)}`);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const unlink = awsLinkAbort(controller, external);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed;
        }
        if (attempt < this.maxRetries && RETRYABLE_STATUS.includes(response.status)) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new FraudDetectorApiError(
          `HTTP ${response.status} for POST ${TARGET_PREFIX}.${args.operationId}`,
          response.status,
          awsErrorCodeFrom(parsed, response.status),
          parsed
        );
      } catch (error) {
        if (error instanceof FraudDetectorApiError) {
          throw error;
        }
        if (awsIsCancelled(external)) {
          throw new FraudDetectorAbortError(args.operationId);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw redactError(error);
      } finally {
        clearTimeout(timer);
        unlink();
      }
    }
    throw new Error(
      `Request failed: POST ${TARGET_PREFIX}.${guardOperationId(args.operationId)}`
    );
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Typed per-operation methods, generated from {@link OPERATION_IDS}. */
export interface FraudDetectorClient extends FraudDetectorOperations {}

const operationPrototype = FraudDetectorClient.prototype as unknown as Record<string, OperationImpl>;

for (const operationId of OPERATION_IDS) {
  operationPrototype[`${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`] = function (
    input = {},
    options = {}
  ) {
    return this.request(operationId, input, options, awsPickQueryParams(input, QUERY_PARAM_NAMES));
  };
}

/** Convenience factory mirroring `new FraudDetectorClient(options)`. */
export function createClient(options: ClientOptions = {}): FraudDetectorClient {
  return new FraudDetectorClient(options);
}

export {
  GUARD_UNSAFE_KEYS as UNSAFE_KEYS,
  guardBaseUrl as parseBaseUrl,
  guardHeaderName as sanitizeHeaderName,
  guardHeaderValue as sanitizeHeaderValue,
  guardOperationId as sanitizeOperationId,
  guardRedactSecrets as redactSecrets,
  guardSafeInput as assertSafeInput,
  guardSafePath as assertSafePath,
};
