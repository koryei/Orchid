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

export type SdkEndpoint = EndpointSpec;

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
export const TARGET_HEADER = "X-Amz-Target";

const TARGET_MARKER = "#X-Amz-Target=";
const TARGET_PREFIX = `/${TARGET_MARKER}VoiceID.`;
const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";

/** Builds the regional Voice ID endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://voiceid.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

/** HTTP statuses retried by the client. */
const RETRYABLE = [429, 500, 502, 503, 504];

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const url = new URL(path.startsWith("/") ? path : `/${path}`, base.origin);
  if (url.origin !== base.origin) {
    throw new Error(FOREIGN_ORIGIN);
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
    if (value !== undefined && value !== "") {
      entries.push([key, String(value)]);
    }
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/** Extracts the `X-Amz-Target` value encoded in an endpoint path. */
export function targetFor(path: string): string | undefined {
  const at = path.indexOf(TARGET_MARKER);
  return at < 0 ? undefined : path.slice(at + TARGET_MARKER.length);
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

/** A Voice ID domain, or its summary projection. */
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

export type DomainSummary = Domain;

/** A fraudster watchlist, or its summary projection. */
export interface Watchlist extends JsonObject {
  CreatedAt?: Timestamp;
  DefaultWatchlist?: boolean;
  Description?: string;
  DomainId?: string;
  Name?: string;
  UpdatedAt?: Timestamp;
  WatchlistId?: string;
}

export type WatchlistSummary = Watchlist;

/** A speaker enrolled or pending enrollment, or its summary projection. */
export interface Speaker extends JsonObject {
  CreatedAt?: Timestamp;
  CustomerSpeakerId?: string;
  DomainId?: string;
  GeneratedSpeakerId?: string;
  LastAccessedAt?: Timestamp;
  Status?: SpeakerStatus;
  UpdatedAt?: Timestamp;
}

export type SpeakerSummary = Speaker;

/** A known fraudster, or its summary projection. */
export interface Fraudster extends JsonObject {
  CreatedAt?: Timestamp;
  DomainId?: string;
  GeneratedFraudsterId?: string;
  WatchlistIds?: string[];
}

export type FraudsterSummary = Fraudster;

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

/** A fraudster registration batch job, or its summary projection. */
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

export type FraudsterRegistrationJobSummary = Pick<
  FraudsterRegistrationJob,
  "CreatedAt" | "DomainId" | "EndedAt" | "FailureDetails" | "JobId" | "JobName" | "JobProgress" | "JobStatus"
>;

/** A speaker enrollment batch job, or its summary projection. */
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

export type SpeakerEnrollmentJobSummary = Pick<
  SpeakerEnrollmentJob,
  "CreatedAt" | "DomainId" | "EndedAt" | "FailureDetails" | "JobId" | "JobName" | "JobProgress" | "JobStatus"
>;

/** Response body of operations that return nothing. */
export type EmptyOutput = JsonObject;

/** Pagination parameters shared by every listing operation. */
export interface PageQuery {
  MaxResults?: number;
  NextToken?: string;
}

/** Request body of every operation, keyed by operation id. */
export interface VoiceIdInputs {
  AssociateFraudster: { DomainId: string; FraudsterId: string; WatchlistId: string };
  CreateDomain: {
    ClientToken?: string;
    Description?: string;
    Name: string;
    ServerSideEncryptionConfiguration: ServerSideEncryptionConfiguration;
    Tags?: Tag[];
  };
  CreateWatchlist: { ClientToken?: string; Description?: string; DomainId: string; Name: string };
  DeleteDomain: { DomainId: string };
  DeleteFraudster: { DomainId: string; FraudsterId: string };
  DeleteSpeaker: { DomainId: string; SpeakerId: string };
  DeleteWatchlist: { DomainId: string; WatchlistId: string };
  DescribeDomain: { DomainId: string };
  DescribeFraudster: { DomainId: string; FraudsterId: string };
  DescribeFraudsterRegistrationJob: { DomainId: string; JobId: string };
  DescribeSpeaker: { DomainId: string; SpeakerId: string };
  DescribeSpeakerEnrollmentJob: { DomainId: string; JobId: string };
  DescribeWatchlist: { DomainId: string; WatchlistId: string };
  DisassociateFraudster: { DomainId: string; FraudsterId: string; WatchlistId: string };
  EvaluateSession: { DomainId: string; SessionNameOrId: string };
  ListDomains: PageQuery;
  ListFraudsterRegistrationJobs: PageQuery & { DomainId: string; JobStatus?: JobStatus };
  ListFraudsters: PageQuery & { DomainId: string; WatchlistId?: string };
  ListSpeakerEnrollmentJobs: PageQuery & { DomainId: string; JobStatus?: JobStatus };
  ListSpeakers: PageQuery & { DomainId: string };
  ListTagsForResource: { ResourceArn: string };
  ListWatchlists: PageQuery & { DomainId: string };
  OptOutSpeaker: { DomainId: string; SpeakerId: string };
  StartFraudsterRegistrationJob: {
    ClientToken?: string;
    DataAccessRoleArn: string;
    DomainId: string;
    InputDataConfig: InputDataConfig;
    JobName?: string;
    OutputDataConfig: OutputDataConfig;
    RegistrationConfig?: RegistrationConfig;
  };
  StartSpeakerEnrollmentJob: {
    ClientToken?: string;
    DataAccessRoleArn: string;
    DomainId: string;
    EnrollmentConfig?: EnrollmentConfig;
    InputDataConfig: InputDataConfig;
    JobName?: string;
    OutputDataConfig: OutputDataConfig;
  };
  TagResource: { ResourceArn: string; Tags: Tag[] };
  UntagResource: { ResourceArn: string; TagKeys: string[] };
  UpdateDomain: {
    Description?: string;
    DomainId: string;
    Name: string;
    ServerSideEncryptionConfiguration: ServerSideEncryptionConfiguration;
  };
  UpdateWatchlist: { Description?: string; DomainId: string; Name?: string; WatchlistId: string };
}

/** Response body of every operation, keyed by operation id. */
export interface VoiceIdOutputs {
  AssociateFraudster: { Fraudster?: Fraudster };
  CreateDomain: { Domain?: Domain };
  CreateWatchlist: { Watchlist?: Watchlist };
  DeleteDomain: EmptyOutput;
  DeleteFraudster: EmptyOutput;
  DeleteSpeaker: EmptyOutput;
  DeleteWatchlist: EmptyOutput;
  DescribeDomain: { Domain?: Domain };
  DescribeFraudster: { Fraudster?: Fraudster };
  DescribeFraudsterRegistrationJob: { Job?: FraudsterRegistrationJob };
  DescribeSpeaker: { Speaker?: Speaker };
  DescribeSpeakerEnrollmentJob: { Job?: SpeakerEnrollmentJob };
  DescribeWatchlist: { Watchlist?: Watchlist };
  DisassociateFraudster: { Fraudster?: Fraudster };
  EvaluateSession: {
    AuthenticationResult?: AuthenticationResult;
    DomainId?: string;
    FraudDetectionResult?: FraudDetectionResult;
    SessionId?: string;
    SessionName?: string;
    StreamingStatus?: StreamingStatus;
  };
  ListDomains: { DomainSummaries?: DomainSummary[]; NextToken?: string };
  ListFraudsterRegistrationJobs: {
    JobSummaries?: FraudsterRegistrationJobSummary[];
    NextToken?: string;
  };
  ListFraudsters: { FraudsterSummaries?: FraudsterSummary[]; NextToken?: string };
  ListSpeakerEnrollmentJobs: {
    JobSummaries?: SpeakerEnrollmentJobSummary[];
    NextToken?: string;
  };
  ListSpeakers: { NextToken?: string; SpeakerSummaries?: SpeakerSummary[] };
  ListTagsForResource: { Tags?: Tag[] };
  ListWatchlists: { NextToken?: string; WatchlistSummaries?: WatchlistSummary[] };
  OptOutSpeaker: { Speaker?: Speaker };
  StartFraudsterRegistrationJob: { Job?: FraudsterRegistrationJob };
  StartSpeakerEnrollmentJob: { Job?: SpeakerEnrollmentJob };
  TagResource: EmptyOutput;
  UntagResource: EmptyOutput;
  UpdateDomain: { Domain?: Domain };
  UpdateWatchlist: { Watchlist?: Watchlist };
}

/** An operation id supported by this SDK. */
export type VoiceIdOperation = keyof VoiceIdInputs;
/** Request body of one operation. */
export type VoiceIdInput<K extends VoiceIdOperation> = VoiceIdInputs[K];
/** Response body of one operation. */
export type VoiceIdOutput<K extends VoiceIdOperation> = VoiceIdOutputs[K];

const OPERATIONS =
  "AssociateFraudster CreateDomain CreateWatchlist DeleteDomain DeleteFraudster DeleteSpeaker DeleteWatchlist DescribeDomain DescribeFraudster DescribeFraudsterRegistrationJob DescribeSpeaker DescribeSpeakerEnrollmentJob DescribeWatchlist DisassociateFraudster EvaluateSession ListDomains ListFraudsterRegistrationJobs ListFraudsters ListSpeakerEnrollmentJobs ListSpeakers ListTagsForResource ListWatchlists OptOutSpeaker StartFraudsterRegistrationJob StartSpeakerEnrollmentJob TagResource UntagResource UpdateDomain UpdateWatchlist".split(
    " "
  ) as VoiceIdOperation[];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: TARGET_PREFIX + operationId,
  operationId,
}));

/** Returns the endpoint spec registered for `operationId`. */
export function endpointFor(operationId: VoiceIdOperation): EndpointSpec {
  const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (endpoint === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return endpoint;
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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  return seconds > 0 ? Math.min(seconds * 1000, 2000) : 50 * (attempt + 1);
}

interface InvokeOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  options?: RequestOptions;
}

/** Typed method surface of {@link VoiceIdClient}, one method per operation. */
export interface VoiceIdMethods {
  associateFraudster(i: VoiceIdInput<"AssociateFraudster">, o?: RequestOptions): Promise<VoiceIdOutput<"AssociateFraudster">>;
  createDomain(i: VoiceIdInput<"CreateDomain">, o?: RequestOptions): Promise<VoiceIdOutput<"CreateDomain">>;
  createWatchlist(i: VoiceIdInput<"CreateWatchlist">, o?: RequestOptions): Promise<VoiceIdOutput<"CreateWatchlist">>;
  deleteDomain(i: VoiceIdInput<"DeleteDomain">, o?: RequestOptions): Promise<VoiceIdOutput<"DeleteDomain">>;
  deleteFraudster(i: VoiceIdInput<"DeleteFraudster">, o?: RequestOptions): Promise<VoiceIdOutput<"DeleteFraudster">>;
  deleteSpeaker(i: VoiceIdInput<"DeleteSpeaker">, o?: RequestOptions): Promise<VoiceIdOutput<"DeleteSpeaker">>;
  deleteWatchlist(i: VoiceIdInput<"DeleteWatchlist">, o?: RequestOptions): Promise<VoiceIdOutput<"DeleteWatchlist">>;
  describeDomain(i: VoiceIdInput<"DescribeDomain">, o?: RequestOptions): Promise<VoiceIdOutput<"DescribeDomain">>;
  describeFraudster(i: VoiceIdInput<"DescribeFraudster">, o?: RequestOptions): Promise<VoiceIdOutput<"DescribeFraudster">>;
  describeFraudsterRegistrationJob(i: VoiceIdInput<"DescribeFraudsterRegistrationJob">, o?: RequestOptions): Promise<VoiceIdOutput<"DescribeFraudsterRegistrationJob">>;
  describeSpeaker(i: VoiceIdInput<"DescribeSpeaker">, o?: RequestOptions): Promise<VoiceIdOutput<"DescribeSpeaker">>;
  describeSpeakerEnrollmentJob(i: VoiceIdInput<"DescribeSpeakerEnrollmentJob">, o?: RequestOptions): Promise<VoiceIdOutput<"DescribeSpeakerEnrollmentJob">>;
  describeWatchlist(i: VoiceIdInput<"DescribeWatchlist">, o?: RequestOptions): Promise<VoiceIdOutput<"DescribeWatchlist">>;
  disassociateFraudster(i: VoiceIdInput<"DisassociateFraudster">, o?: RequestOptions): Promise<VoiceIdOutput<"DisassociateFraudster">>;
  evaluateSession(i: VoiceIdInput<"EvaluateSession">, o?: RequestOptions): Promise<VoiceIdOutput<"EvaluateSession">>;
  listDomains(i?: VoiceIdInput<"ListDomains">, o?: RequestOptions): Promise<VoiceIdOutput<"ListDomains">>;
  listFraudsterRegistrationJobs(i: VoiceIdInput<"ListFraudsterRegistrationJobs">, o?: RequestOptions): Promise<VoiceIdOutput<"ListFraudsterRegistrationJobs">>;
  listFraudsters(i: VoiceIdInput<"ListFraudsters">, o?: RequestOptions): Promise<VoiceIdOutput<"ListFraudsters">>;
  listSpeakerEnrollmentJobs(i: VoiceIdInput<"ListSpeakerEnrollmentJobs">, o?: RequestOptions): Promise<VoiceIdOutput<"ListSpeakerEnrollmentJobs">>;
  listSpeakers(i: VoiceIdInput<"ListSpeakers">, o?: RequestOptions): Promise<VoiceIdOutput<"ListSpeakers">>;
  listTagsForResource(i: VoiceIdInput<"ListTagsForResource">, o?: RequestOptions): Promise<VoiceIdOutput<"ListTagsForResource">>;
  listWatchlists(i: VoiceIdInput<"ListWatchlists">, o?: RequestOptions): Promise<VoiceIdOutput<"ListWatchlists">>;
  optOutSpeaker(i: VoiceIdInput<"OptOutSpeaker">, o?: RequestOptions): Promise<VoiceIdOutput<"OptOutSpeaker">>;
  startFraudsterRegistrationJob(i: VoiceIdInput<"StartFraudsterRegistrationJob">, o?: RequestOptions): Promise<VoiceIdOutput<"StartFraudsterRegistrationJob">>;
  startSpeakerEnrollmentJob(i: VoiceIdInput<"StartSpeakerEnrollmentJob">, o?: RequestOptions): Promise<VoiceIdOutput<"StartSpeakerEnrollmentJob">>;
  tagResource(i: VoiceIdInput<"TagResource">, o?: RequestOptions): Promise<VoiceIdOutput<"TagResource">>;
  untagResource(i: VoiceIdInput<"UntagResource">, o?: RequestOptions): Promise<VoiceIdOutput<"UntagResource">>;
  updateDomain(i: VoiceIdInput<"UpdateDomain">, o?: RequestOptions): Promise<VoiceIdOutput<"UpdateDomain">>;
  updateWatchlist(i: VoiceIdInput<"UpdateWatchlist">, o?: RequestOptions): Promise<VoiceIdOutput<"UpdateWatchlist">>;
}

/**
 * Client for the Amazon Connect Voice ID API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place; the per-operation methods are installed from the compact route table.
 */
export class VoiceIdClient {
  private readonly b: string;
  private readonly h: Record<string, string>;
  private readonly f: typeof globalThis.fetch;
  private readonly t: number;
  private readonly r: number;
  private readonly s: AbortSignal | undefined;

  static {
    const proto = VoiceIdClient.prototype as unknown as Record<
      string,
      (this: VoiceIdClient, i: JsonObject, o?: RequestOptions) => Promise<unknown>
    >;
    for (const operationId of OPERATIONS) {
      proto[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (i, o) {
        return operationId.startsWith("List")
          ? this.page(operationId, i ?? {}, o)
          : this.send(operationId, i, o);
      };
    }
  }

  constructor(config: VoiceIdClientConfig = {}) {
    this.b = (config.baseUrl ?? regionEndpoint(config.region ?? DEFAULT_REGION)).replace(/\/+$/, "");
    this.h = { Accept: "application/json", ...config.headers };
    this.f = config.fetch ?? globalThis.fetch;
    this.t = config.timeoutMs ?? 15_000;
    this.r = config.maxRetries ?? 2;
    this.s = config.signal;
  }

  /** Resolves a declared endpoint path against the configured base URL. */
  buildUrl(
    path: string,
    query?: Record<string, string | number | boolean | undefined>
  ): string {
    return resolveSameOrigin(this.b, query === undefined ? path : appendQuery(path, query));
  }

  private async invoke<K extends VoiceIdOperation>(
    operationId: K,
    opts: InvokeOptions = {}
  ): Promise<VoiceIdOutput<K>> {
    const path = TARGET_PREFIX + operationId;
    const url = this.buildUrl(path, opts.query);
    const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
    const target = targetFor(path);
    const external = opts.options?.signal ?? this.s;
    const extraHeaders = opts.options?.headers ?? {};

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.h);
        if (target !== undefined) {
          headers.set(TARGET_HEADER, target);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.f(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as VoiceIdOutput<K>;
        }
        const retry = RETRYABLE.includes(response.status) && attempt < this.r;
        const error = new VoiceIdApiError(`HTTP ${response.status}`, response.status, parsed);
        if (!retry) {
          throw error;
        }
        await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
      } catch (error) {
        if (error instanceof VoiceIdApiError || attempt >= this.r) {
          throw error;
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  private send(
    operationId: VoiceIdOperation,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<unknown> {
    return this.invoke(operationId, { body: input, options });
  }

  private page(
    operationId: VoiceIdOperation,
    input: JsonObject & PageQuery,
    options?: RequestOptions
  ): Promise<unknown> {
    return this.invoke(operationId, {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }
}

export interface VoiceIdClient extends VoiceIdMethods {}

/** Creates a client with the given configuration. */
export function createClient(config: VoiceIdClientConfig = {}): VoiceIdClient {
  return new VoiceIdClient(config);
}
