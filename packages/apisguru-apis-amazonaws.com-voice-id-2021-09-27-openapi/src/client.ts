/**
 * Zero-dependency TypeScript SDK for Amazon Connect Voice ID (2021-09-27).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Voice ID speaks the AWS JSON 1.1 protocol, so every operation of the OpenAPI
 * document at
 * `specs/valid/apisguru-apis-amazonaws.com-voice-id-2021-09-27-openapi.json`
 * is a `POST` on `/#X-Amz-Target=VoiceID.<Operation>` and is declared 1:1 in
 * {@link SDK_ENDPOINTS}.
 */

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

/** Configuration for {@link VoiceIdClient}. */
export interface VoiceIdClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from Voice ID. */
export class VoiceIdApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VoiceIdApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const SERVICE_NAME = "voiceid";
export const TARGET_HEADER = "X-Amz-Target";

/** Builds the regional Voice ID endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://voiceid.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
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
  return url.toString();
}

/** Appends query parameters to `path`, preserving any fragment. */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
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
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** Extracts the `X-Amz-Target` value encoded in an endpoint path. */
export function targetFor(path: string): string | undefined {
  const marker = "#X-Amz-Target=";
  const at = path.indexOf(marker);
  return at < 0 ? undefined : path.slice(at + marker.length);
}

/** Shared vocabulary of the Voice ID API. */
export type Timestamp = string;
export type DomainStatus = "ACTIVE" | "PENDING" | "SUSPENDED";
export type SpeakerStatus = "ENROLLED" | "EXPIRED" | "OPTED_OUT" | "PENDING";
export type ServerSideEncryptionUpdateStatus = "IN_PROGRESS" | "COMPLETED" | "FAILED";
export type StreamingStatus = "PENDING_CONFIGURATION" | "ONGOING" | "ENDED";
export type AuthenticationDecision =
  | "ACCEPT"
  | "REJECT"
  | "NOT_ENOUGH_SPEECH"
  | "SPEAKER_NOT_ENROLLED"
  | "SPEAKER_OPTED_OUT"
  | "SPEAKER_ID_NOT_PROVIDED"
  | "SPEAKER_EXPIRED";
export type FraudDetectionDecision = "HIGH_RISK" | "LOW_RISK" | "NOT_ENOUGH_SPEECH";
export type FraudDetectionReason = "KNOWN_FRAUDSTER" | "VOICE_SPOOFING";
export type FraudDetectionAction = "IGNORE" | "FAIL";
export type DuplicateRegistrationAction = "SKIP" | "REGISTER_AS_NEW";
export type ExistingEnrollmentAction = "SKIP" | "OVERWRITE";
export type JobStatus =
  | "SUBMITTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "COMPLETED_WITH_ERRORS"
  | "FAILED";

/** A key/value pair attached to a Voice ID resource. */
export interface Tag extends JsonObject {
  Key: string;
  Value: string;
}

/** The customer managed KMS key used to encrypt domain data. */
export interface ServerSideEncryptionConfiguration extends JsonObject {
  KmsKeyId: string;
}

/** Status of an in-flight KMS key rotation for a domain. */
export interface ServerSideEncryptionUpdateDetails extends JsonObject {
  Message?: string;
  OldKmsKeyId?: string;
  UpdateStatus?: ServerSideEncryptionUpdateStatus;
}

/** Watchlist identifiers belonging to a domain. */
export interface WatchlistDetails extends JsonObject {
  DefaultWatchlistId: string;
}

/** A Voice ID domain. */
export interface Domain extends JsonObject {
  Arn?: string;
  CreatedAt?: Timestamp;
  Description?: string;
  DomainId?: string;
  DomainStatus?: DomainStatus;
  Name?: string;
  ServerSideEncryptionConfiguration?: ServerSideEncryptionConfiguration;
  ServerSideEncryptionUpdateDetails?: ServerSideEncryptionUpdateDetails;
  UpdatedAt?: Timestamp;
  WatchlistDetails?: WatchlistDetails;
}

/** Summary projection of a domain. */
export interface DomainSummary extends JsonObject {
  Arn?: string;
  CreatedAt?: Timestamp;
  Description?: string;
  DomainId?: string;
  DomainStatus?: DomainStatus;
  Name?: string;
  ServerSideEncryptionConfiguration?: ServerSideEncryptionConfiguration;
  ServerSideEncryptionUpdateDetails?: ServerSideEncryptionUpdateDetails;
  UpdatedAt?: Timestamp;
  WatchlistDetails?: WatchlistDetails;
}

/** A fraudster watchlist. */
export interface Watchlist extends JsonObject {
  CreatedAt?: Timestamp;
  DefaultWatchlist?: boolean;
  Description?: string;
  DomainId?: string;
  Name?: string;
  UpdatedAt?: Timestamp;
  WatchlistId?: string;
}

/** Summary projection of a watchlist. */
export interface WatchlistSummary extends JsonObject {
  CreatedAt?: Timestamp;
  DefaultWatchlist?: boolean;
  Description?: string;
  DomainId?: string;
  Name?: string;
  UpdatedAt?: Timestamp;
  WatchlistId?: string;
}

/** A speaker enrolled or pending enrollment. */
export interface Speaker extends JsonObject {
  CreatedAt?: Timestamp;
  CustomerSpeakerId?: string;
  DomainId?: string;
  GeneratedSpeakerId?: string;
  LastAccessedAt?: Timestamp;
  Status?: SpeakerStatus;
  UpdatedAt?: Timestamp;
}

/** Summary projection of a speaker. */
export interface SpeakerSummary extends JsonObject {
  CreatedAt?: Timestamp;
  CustomerSpeakerId?: string;
  DomainId?: string;
  GeneratedSpeakerId?: string;
  LastAccessedAt?: Timestamp;
  Status?: SpeakerStatus;
  UpdatedAt?: Timestamp;
}

/** A known fraudster. */
export interface Fraudster extends JsonObject {
  CreatedAt?: Timestamp;
  DomainId?: string;
  GeneratedFraudsterId?: string;
  WatchlistIds?: string[];
}

/** Summary projection of a fraudster. */
export interface FraudsterSummary extends JsonObject {
  CreatedAt?: Timestamp;
  DomainId?: string;
  GeneratedFraudsterId?: string;
  WatchlistIds?: string[];
}

/** Thresholds applied while authenticating a speaker. */
export interface AuthenticationConfiguration extends JsonObject {
  AcceptanceThreshold: number;
}

/** Outcome of authenticating a speaker during a session. */
export interface AuthenticationResult extends JsonObject {
  AudioAggregationEndedAt?: Timestamp;
  AudioAggregationStartedAt?: Timestamp;
  AuthenticationResultId?: string;
  Configuration?: AuthenticationConfiguration;
  CustomerSpeakerId?: string;
  Decision?: AuthenticationDecision;
  GeneratedSpeakerId?: string;
  Score?: number;
}

/** Thresholds applied while running fraud detection. */
export interface FraudDetectionConfiguration extends JsonObject {
  RiskThreshold?: number;
  WatchlistId?: string;
}

/** Known-fraudster risk analysis of a speaker. */
export interface KnownFraudsterRisk extends JsonObject {
  GeneratedFraudsterId?: string;
  RiskScore: number;
}

/** Voice spoofing risk analysis of a speaker. */
export interface VoiceSpoofingRisk extends JsonObject {
  RiskScore: number;
}

/** Bundle of every risk analysis run for a speaker. */
export interface FraudRiskDetails extends JsonObject {
  KnownFraudsterRisk: KnownFraudsterRisk;
  VoiceSpoofingRisk: VoiceSpoofingRisk;
}

/** Outcome of fraud detection for a session. */
export interface FraudDetectionResult extends JsonObject {
  AudioAggregationEndedAt?: Timestamp;
  AudioAggregationStartedAt?: Timestamp;
  Configuration?: FraudDetectionConfiguration;
  Decision?: FraudDetectionDecision;
  FraudDetectionResultId?: string;
  Reasons?: FraudDetectionReason[];
  RiskDetails?: FraudRiskDetails;
}

/** Why a batch job failed. */
export interface FailureDetails extends JsonObject {
  Message?: string;
  StatusCode?: number;
}

/** Completion percentage of a batch job. */
export interface JobProgress extends JsonObject {
  PercentComplete?: number;
}

/** Input manifest location of a batch job. */
export interface InputDataConfig extends JsonObject {
  S3Uri: string;
}

/** Output location and encryption key of a batch job. */
export interface OutputDataConfig extends JsonObject {
  KmsKeyId?: string;
  S3Uri: string;
}

/** Duplicate handling for a fraudster registration job. */
export interface RegistrationConfig extends JsonObject {
  DuplicateRegistrationAction?: DuplicateRegistrationAction;
  FraudsterSimilarityThreshold?: number;
  WatchlistIds?: string[];
}

/** Fraud detection behaviour of a speaker enrollment job. */
export interface EnrollmentJobFraudDetectionConfig extends JsonObject {
  FraudDetectionAction?: FraudDetectionAction;
  RiskThreshold?: number;
  WatchlistIds?: string[];
}

/** Enrollment behaviour of a speaker enrollment job. */
export interface EnrollmentConfig extends JsonObject {
  ExistingEnrollmentAction?: ExistingEnrollmentAction;
  FraudDetectionConfig?: EnrollmentJobFraudDetectionConfig;
}

/** A fraudster registration batch job. */
export interface FraudsterRegistrationJob extends JsonObject {
  CreatedAt?: Timestamp;
  DataAccessRoleArn?: string;
  DomainId?: string;
  EndedAt?: Timestamp;
  FailureDetails?: FailureDetails;
  InputDataConfig?: InputDataConfig;
  JobId?: string;
  JobName?: string;
  JobProgress?: JobProgress;
  JobStatus?: JobStatus;
  OutputDataConfig?: OutputDataConfig;
  RegistrationConfig?: RegistrationConfig;
}

/** Summary projection of a fraudster registration job. */
export interface FraudsterRegistrationJobSummary extends JsonObject {
  CreatedAt?: Timestamp;
  DomainId?: string;
  EndedAt?: Timestamp;
  FailureDetails?: FailureDetails;
  JobId?: string;
  JobName?: string;
  JobProgress?: JobProgress;
  JobStatus?: JobStatus;
}

/** A speaker enrollment batch job. */
export interface SpeakerEnrollmentJob extends JsonObject {
  CreatedAt?: Timestamp;
  DataAccessRoleArn?: string;
  DomainId?: string;
  EndedAt?: Timestamp;
  EnrollmentConfig?: EnrollmentConfig;
  FailureDetails?: FailureDetails;
  InputDataConfig?: InputDataConfig;
  JobId?: string;
  JobName?: string;
  JobProgress?: JobProgress;
  JobStatus?: JobStatus;
  OutputDataConfig?: OutputDataConfig;
}

/** Summary projection of a speaker enrollment job. */
export interface SpeakerEnrollmentJobSummary extends JsonObject {
  CreatedAt?: Timestamp;
  DomainId?: string;
  EndedAt?: Timestamp;
  FailureDetails?: FailureDetails;
  JobId?: string;
  JobName?: string;
  JobProgress?: JobProgress;
  JobStatus?: JobStatus;
}

/** Response body of operations that return nothing. */
export type EmptyOutput = JsonObject;

export interface AssociateFraudsterInput extends JsonObject {
  DomainId: string;
  FraudsterId: string;
  WatchlistId: string;
}
export interface AssociateFraudsterOutput extends JsonObject {
  Fraudster?: Fraudster;
}

export interface CreateDomainInput extends JsonObject {
  ClientToken?: string;
  Description?: string;
  Name: string;
  ServerSideEncryptionConfiguration: ServerSideEncryptionConfiguration;
  Tags?: Tag[];
}
export interface CreateDomainOutput extends JsonObject {
  Domain?: Domain;
}

export interface CreateWatchlistInput extends JsonObject {
  ClientToken?: string;
  Description?: string;
  DomainId: string;
  Name: string;
}
export interface CreateWatchlistOutput extends JsonObject {
  Watchlist?: Watchlist;
}

export interface DeleteDomainInput extends JsonObject {
  DomainId: string;
}
export type DeleteDomainOutput = EmptyOutput;

export interface DeleteFraudsterInput extends JsonObject {
  DomainId: string;
  FraudsterId: string;
}
export type DeleteFraudsterOutput = EmptyOutput;

export interface DeleteSpeakerInput extends JsonObject {
  DomainId: string;
  SpeakerId: string;
}
export type DeleteSpeakerOutput = EmptyOutput;

export interface DeleteWatchlistInput extends JsonObject {
  DomainId: string;
  WatchlistId: string;
}
export type DeleteWatchlistOutput = EmptyOutput;

export interface DescribeDomainInput extends JsonObject {
  DomainId: string;
}
export interface DescribeDomainOutput extends JsonObject {
  Domain?: Domain;
}

export interface DescribeFraudsterInput extends JsonObject {
  DomainId: string;
  FraudsterId: string;
}
export interface DescribeFraudsterOutput extends JsonObject {
  Fraudster?: Fraudster;
}

export interface DescribeFraudsterRegistrationJobInput extends JsonObject {
  DomainId: string;
  JobId: string;
}
export interface DescribeFraudsterRegistrationJobOutput extends JsonObject {
  Job?: FraudsterRegistrationJob;
}

export interface DescribeSpeakerInput extends JsonObject {
  DomainId: string;
  SpeakerId: string;
}
export interface DescribeSpeakerOutput extends JsonObject {
  Speaker?: Speaker;
}

export interface DescribeSpeakerEnrollmentJobInput extends JsonObject {
  DomainId: string;
  JobId: string;
}
export interface DescribeSpeakerEnrollmentJobOutput extends JsonObject {
  Job?: SpeakerEnrollmentJob;
}

export interface DescribeWatchlistInput extends JsonObject {
  DomainId: string;
  WatchlistId: string;
}
export interface DescribeWatchlistOutput extends JsonObject {
  Watchlist?: Watchlist;
}

export interface DisassociateFraudsterInput extends JsonObject {
  DomainId: string;
  FraudsterId: string;
  WatchlistId: string;
}
export interface DisassociateFraudsterOutput extends JsonObject {
  Fraudster?: Fraudster;
}

export interface EvaluateSessionInput extends JsonObject {
  DomainId: string;
  SessionNameOrId: string;
}
export interface EvaluateSessionOutput extends JsonObject {
  AuthenticationResult?: AuthenticationResult;
  DomainId?: string;
  FraudDetectionResult?: FraudDetectionResult;
  SessionId?: string;
  SessionName?: string;
  StreamingStatus?: StreamingStatus;
}

export interface ListDomainsInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
}
export interface ListDomainsOutput extends JsonObject {
  DomainSummaries?: DomainSummary[];
  NextToken?: string;
}

export interface ListFraudsterRegistrationJobsInput extends JsonObject {
  DomainId: string;
  JobStatus?: JobStatus;
  MaxResults?: number;
  NextToken?: string;
}
export interface ListFraudsterRegistrationJobsOutput extends JsonObject {
  JobSummaries?: FraudsterRegistrationJobSummary[];
  NextToken?: string;
}

export interface ListFraudstersInput extends JsonObject {
  DomainId: string;
  MaxResults?: number;
  NextToken?: string;
  WatchlistId?: string;
}
export interface ListFraudstersOutput extends JsonObject {
  FraudsterSummaries?: FraudsterSummary[];
  NextToken?: string;
}

export interface ListSpeakerEnrollmentJobsInput extends JsonObject {
  DomainId: string;
  JobStatus?: JobStatus;
  MaxResults?: number;
  NextToken?: string;
}
export interface ListSpeakerEnrollmentJobsOutput extends JsonObject {
  JobSummaries?: SpeakerEnrollmentJobSummary[];
  NextToken?: string;
}

export interface ListSpeakersInput extends JsonObject {
  DomainId: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface ListSpeakersOutput extends JsonObject {
  NextToken?: string;
  SpeakerSummaries?: SpeakerSummary[];
}

export interface ListTagsForResourceInput extends JsonObject {
  ResourceArn: string;
}
export interface ListTagsForResourceOutput extends JsonObject {
  Tags?: Tag[];
}

export interface ListWatchlistsInput extends JsonObject {
  DomainId: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface ListWatchlistsOutput extends JsonObject {
  NextToken?: string;
  WatchlistSummaries?: WatchlistSummary[];
}

export interface OptOutSpeakerInput extends JsonObject {
  DomainId: string;
  SpeakerId: string;
}
export interface OptOutSpeakerOutput extends JsonObject {
  Speaker?: Speaker;
}

export interface StartFraudsterRegistrationJobInput extends JsonObject {
  ClientToken?: string;
  DataAccessRoleArn: string;
  DomainId: string;
  InputDataConfig: InputDataConfig;
  JobName?: string;
  OutputDataConfig: OutputDataConfig;
  RegistrationConfig?: RegistrationConfig;
}
export interface StartFraudsterRegistrationJobOutput extends JsonObject {
  Job?: FraudsterRegistrationJob;
}

export interface StartSpeakerEnrollmentJobInput extends JsonObject {
  ClientToken?: string;
  DataAccessRoleArn: string;
  DomainId: string;
  EnrollmentConfig?: EnrollmentConfig;
  InputDataConfig: InputDataConfig;
  JobName?: string;
  OutputDataConfig: OutputDataConfig;
}
export interface StartSpeakerEnrollmentJobOutput extends JsonObject {
  Job?: SpeakerEnrollmentJob;
}

export interface TagResourceInput extends JsonObject {
  ResourceArn: string;
  Tags: Tag[];
}
export type TagResourceOutput = EmptyOutput;

export interface UntagResourceInput extends JsonObject {
  ResourceArn: string;
  TagKeys: string[];
}
export type UntagResourceOutput = EmptyOutput;

export interface UpdateDomainInput extends JsonObject {
  Description?: string;
  DomainId: string;
  Name: string;
  ServerSideEncryptionConfiguration: ServerSideEncryptionConfiguration;
}
export interface UpdateDomainOutput extends JsonObject {
  Domain?: Domain;
}

export interface UpdateWatchlistInput extends JsonObject {
  Description?: string;
  DomainId: string;
  Name?: string;
  WatchlistId: string;
}
export interface UpdateWatchlistOutput extends JsonObject {
  Watchlist?: Watchlist;
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "AssociateFraudster",
  "CreateDomain",
  "CreateWatchlist",
  "DeleteDomain",
  "DeleteFraudster",
  "DeleteSpeaker",
  "DeleteWatchlist",
  "DescribeDomain",
  "DescribeFraudster",
  "DescribeFraudsterRegistrationJob",
  "DescribeSpeaker",
  "DescribeSpeakerEnrollmentJob",
  "DescribeWatchlist",
  "DisassociateFraudster",
  "EvaluateSession",
  "ListDomains",
  "ListFraudsterRegistrationJobs",
  "ListFraudsters",
  "ListSpeakerEnrollmentJobs",
  "ListSpeakers",
  "ListTagsForResource",
  "ListWatchlists",
  "OptOutSpeaker",
  "StartFraudsterRegistrationJob",
  "StartSpeakerEnrollmentJob",
  "TagResource",
  "UntagResource",
  "UpdateDomain",
  "UpdateWatchlist",
] as const;

/** An operation id supported by this SDK. */
export type VoiceIdOperation = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=VoiceID.${operationId}`,
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

/** Returns the endpoint spec registered for `operationId`. */
export function endpointFor(operationId: VoiceIdOperation): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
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

interface InvokeOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  options?: RequestOptions;
}

/**
 * Client for the Amazon Connect Voice ID API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class VoiceIdClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: VoiceIdClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a declared endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | undefined>): string {
    const withQuery = query === undefined ? path : appendQuery(path, query);
    return resolveSameOrigin(this.baseUrl, withQuery);
  }

  private async invoke<T>(operationId: VoiceIdOperation, opts: InvokeOptions = {}): Promise<T> {
    const endpoint = endpointFor(operationId);
    const url = this.buildUrl(endpoint.path, opts.query);
    const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
    const target = targetFor(endpoint.path);
    const external = opts.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (target !== undefined) {
          headers.set(TARGET_HEADER, target);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
        }
        for (const [key, value] of Object.entries(opts.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new VoiceIdApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof VoiceIdApiError) {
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

  /** Associates a fraudster with a watchlist in the same domain. */
  associateFraudster(
    input: AssociateFraudsterInput,
    options?: RequestOptions
  ): Promise<AssociateFraudsterOutput> {
    return this.invoke("AssociateFraudster", { body: input, options });
  }

  /** Creates a domain with a default watchlist. */
  createDomain(input: CreateDomainInput, options?: RequestOptions): Promise<CreateDomainOutput> {
    return this.invoke("CreateDomain", { body: input, options });
  }

  /** Creates a watchlist that fraudsters can be a part of. */
  createWatchlist(
    input: CreateWatchlistInput,
    options?: RequestOptions
  ): Promise<CreateWatchlistOutput> {
    return this.invoke("CreateWatchlist", { body: input, options });
  }

  /** Deletes a domain. */
  deleteDomain(input: DeleteDomainInput, options?: RequestOptions): Promise<DeleteDomainOutput> {
    return this.invoke("DeleteDomain", { body: input, options });
  }

  /** Deletes a fraudster from every watchlist it belongs to. */
  deleteFraudster(
    input: DeleteFraudsterInput,
    options?: RequestOptions
  ): Promise<DeleteFraudsterOutput> {
    return this.invoke("DeleteFraudster", { body: input, options });
  }

  /** Deletes a speaker. */
  deleteSpeaker(input: DeleteSpeakerInput, options?: RequestOptions): Promise<DeleteSpeakerOutput> {
    return this.invoke("DeleteSpeaker", { body: input, options });
  }

  /** Deletes a watchlist once it holds no fraudsters. */
  deleteWatchlist(
    input: DeleteWatchlistInput,
    options?: RequestOptions
  ): Promise<DeleteWatchlistOutput> {
    return this.invoke("DeleteWatchlist", { body: input, options });
  }

  /** Describes a domain. */
  describeDomain(
    input: DescribeDomainInput,
    options?: RequestOptions
  ): Promise<DescribeDomainOutput> {
    return this.invoke("DescribeDomain", { body: input, options });
  }

  /** Describes a fraudster. */
  describeFraudster(
    input: DescribeFraudsterInput,
    options?: RequestOptions
  ): Promise<DescribeFraudsterOutput> {
    return this.invoke("DescribeFraudster", { body: input, options });
  }

  /** Describes a fraudster registration job. */
  describeFraudsterRegistrationJob(
    input: DescribeFraudsterRegistrationJobInput,
    options?: RequestOptions
  ): Promise<DescribeFraudsterRegistrationJobOutput> {
    return this.invoke("DescribeFraudsterRegistrationJob", { body: input, options });
  }

  /** Describes a speaker. */
  describeSpeaker(
    input: DescribeSpeakerInput,
    options?: RequestOptions
  ): Promise<DescribeSpeakerOutput> {
    return this.invoke("DescribeSpeaker", { body: input, options });
  }

  /** Describes a speaker enrollment job. */
  describeSpeakerEnrollmentJob(
    input: DescribeSpeakerEnrollmentJobInput,
    options?: RequestOptions
  ): Promise<DescribeSpeakerEnrollmentJobOutput> {
    return this.invoke("DescribeSpeakerEnrollmentJob", { body: input, options });
  }

  /** Describes a watchlist. */
  describeWatchlist(
    input: DescribeWatchlistInput,
    options?: RequestOptions
  ): Promise<DescribeWatchlistOutput> {
    return this.invoke("DescribeWatchlist", { body: input, options });
  }

  /** Removes a fraudster from a watchlist. */
  disassociateFraudster(
    input: DisassociateFraudsterInput,
    options?: RequestOptions
  ): Promise<DisassociateFraudsterOutput> {
    return this.invoke("DisassociateFraudster", { body: input, options });
  }

  /** Evaluates a session from audio accumulated during a streaming call. */
  evaluateSession(
    input: EvaluateSessionInput,
    options?: RequestOptions
  ): Promise<EvaluateSessionOutput> {
    return this.invoke("EvaluateSession", { body: input, options });
  }

  /**
   * Lists domains.
   *
   * `MaxResults` and `NextToken` are declared as query parameters by the
   * OpenAPI document, so they are sent both as query and in the JSON body.
   */
  listDomains(input: ListDomainsInput = {}, options?: RequestOptions): Promise<ListDomainsOutput> {
    return this.invoke("ListDomains", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Lists the fraudster registration jobs of a domain. */
  listFraudsterRegistrationJobs(
    input: ListFraudsterRegistrationJobsInput,
    options?: RequestOptions
  ): Promise<ListFraudsterRegistrationJobsOutput> {
    return this.invoke("ListFraudsterRegistrationJobs", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Lists the fraudsters of a domain or watchlist. */
  listFraudsters(
    input: ListFraudstersInput,
    options?: RequestOptions
  ): Promise<ListFraudstersOutput> {
    return this.invoke("ListFraudsters", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Lists the speaker enrollment jobs of a domain. */
  listSpeakerEnrollmentJobs(
    input: ListSpeakerEnrollmentJobsInput,
    options?: RequestOptions
  ): Promise<ListSpeakerEnrollmentJobsOutput> {
    return this.invoke("ListSpeakerEnrollmentJobs", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Lists the speakers of a domain. */
  listSpeakers(input: ListSpeakersInput, options?: RequestOptions): Promise<ListSpeakersOutput> {
    return this.invoke("ListSpeakers", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Lists the tags of a Voice ID resource. */
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.invoke("ListTagsForResource", { body: input, options });
  }

  /** Lists the watchlists of a domain. */
  listWatchlists(
    input: ListWatchlistsInput,
    options?: RequestOptions
  ): Promise<ListWatchlistsOutput> {
    return this.invoke("ListWatchlists", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Opts a speaker out of Voice ID. */
  optOutSpeaker(
    input: OptOutSpeakerInput,
    options?: RequestOptions
  ): Promise<OptOutSpeakerOutput> {
    return this.invoke("OptOutSpeaker", { body: input, options });
  }

  /** Starts a batch fraudster registration job. */
  startFraudsterRegistrationJob(
    input: StartFraudsterRegistrationJobInput,
    options?: RequestOptions
  ): Promise<StartFraudsterRegistrationJobOutput> {
    return this.invoke("StartFraudsterRegistrationJob", { body: input, options });
  }

  /** Starts a batch speaker enrollment job. */
  startSpeakerEnrollmentJob(
    input: StartSpeakerEnrollmentJobInput,
    options?: RequestOptions
  ): Promise<StartSpeakerEnrollmentJobOutput> {
    return this.invoke("StartSpeakerEnrollmentJob", { body: input, options });
  }

  /** Tags a Voice ID resource. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<TagResourceOutput> {
    return this.invoke("TagResource", { body: input, options });
  }

  /** Removes tags from a Voice ID resource. */
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<UntagResourceOutput> {
    return this.invoke("UntagResource", { body: input, options });
  }

  /** Updates a domain, replacing every attribute. */
  updateDomain(input: UpdateDomainInput, options?: RequestOptions): Promise<UpdateDomainOutput> {
    return this.invoke("UpdateDomain", { body: input, options });
  }

  /** Updates a watchlist. */
  updateWatchlist(
    input: UpdateWatchlistInput,
    options?: RequestOptions
  ): Promise<UpdateWatchlistOutput> {
    return this.invoke("UpdateWatchlist", { body: input, options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: VoiceIdClientConfig = {}): VoiceIdClient {
  return new VoiceIdClient(config);
}
