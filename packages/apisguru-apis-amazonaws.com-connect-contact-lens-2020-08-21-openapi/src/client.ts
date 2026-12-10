/**
 * Zero-dependency TypeScript SDK for Amazon Connect Contact Lens (2020-08-21).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the Contact Lens REST protocol: JSON bodies
 * posted to versioned resource paths with pagination in the query string.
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

/** Configuration for {@link ContactLensClient}. */
export interface ContactLensClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ContactLensApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ContactLensApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://contact-lens.${DEFAULT_REGION}.amazonaws.com`;

/** Resource path of the real-time analysis segments collection. */
export const ANALYSIS_SEGMENTS_PATH = "/realtime-contact-analysis/analysis-segments";

/** Status-to-error-code mapping documented by the OpenAPI responses. */
const STATUS_ERROR_CODES: Record<number, string> = {
  400: "InvalidRequestException",
  403: "AccessDeniedException",
  404: "ResourceNotFoundException",
  480: "InvalidRequestException",
  481: "AccessDeniedException",
  482: "ResourceNotFoundException",
  483: "InternalServiceException",
  484: "ThrottlingException",
  500: "InternalServiceException",
  429: "ThrottlingException",
};

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of an Amazon Connect instance. */
export type InstanceId = string;
/** Identifier of a contact. */
export type ContactId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned per page. */
export type MaxResults = number;
/** Offset in milliseconds from the start of the contact. */
export type OffsetMillis = number;
/** Offset in characters within the transcript. */
export type CharacterOffset = number;
/** Name of a matched category rule. */
export type CategoryName = string;
/** Identifier of a transcript message. */
export type TranscriptId = string;
/** Identifier of a participant. */
export type ParticipantId = string;
/** Role of a participant, for example CUSTOMER, AGENT or SYSTEM. */
export type ParticipantRole = string;
/** Text content of a transcript message. */
export type TranscriptContent = string;

/** Sentiment detected for a transcript message. */
export type SentimentValue = "POSITIVE" | "NEUTRAL" | "NEGATIVE";

/** For characters detected as issues, where they occur in the transcript. */
export interface CharacterOffsets {
  BeginOffsetChar: CharacterOffset;
  EndOffsetChar: CharacterOffset;
}

/** A potential issue detected in one turn of the conversation. */
export interface IssueDetected {
  CharacterOffsets: CharacterOffsets;
}

/** List of issues detected on a transcript. */
export type IssuesDetected = IssueDetected[];

/** The section of the contact audio where a category rule was detected. */
export interface PointOfInterest {
  BeginOffsetMillis: OffsetMillis;
  EndOffsetMillis: OffsetMillis;
}

/** Points of interest for a matched category rule. */
export type PointsOfInterest = PointOfInterest[];

/** Information about one matched category rule. */
export interface CategoryDetails {
  PointsOfInterest: PointsOfInterest;
}

/** Map of category name to details for every matched rule. */
export type MatchedDetails = Record<string, CategoryDetails>;

/** Names of the category rules that matched. */
export type MatchedCategories = CategoryName[];

/** Category rules that automatically categorize a contact. */
export interface Categories {
  MatchedCategories: MatchedCategories;
  MatchedDetails: MatchedDetails;
}

/** One analyzed transcript message. */
export interface Transcript {
  Id: TranscriptId;
  ParticipantId: ParticipantId;
  ParticipantRole: ParticipantRole;
  Content: TranscriptContent;
  BeginOffsetMillis: OffsetMillis;
  EndOffsetMillis: OffsetMillis;
  Sentiment: SentimentValue;
  IssuesDetected?: IssuesDetected;
}

/** One analyzed segment of a real-time analysis session. */
export interface RealtimeContactAnalysisSegment {
  Transcript?: Transcript;
  Categories?: Categories;
}

/** Analyzed segments returned by a page of the segments operation. */
export type RealtimeContactAnalysisSegments = RealtimeContactAnalysisSegment[];

export interface ListRealtimeContactAnalysisSegmentsRequest extends JsonObject {
  InstanceId: InstanceId;
  ContactId: ContactId;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListRealtimeContactAnalysisSegmentsResponse extends JsonObject {
  Segments: RealtimeContactAnalysisSegments;
  NextToken?: NextToken;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = ["ListRealtimeContactAnalysisSegments"] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: ANALYSIS_SEGMENTS_PATH,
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

function errorCode(status: number, body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["code", "Code", "__type", "name"]) {
      const raw = record[key];
      if (typeof raw === "string" && raw.length > 0) {
        const at = raw.indexOf("#");
        return at < 0 ? raw : raw.slice(at + 1);
      }
    }
  }
  return STATUS_ERROR_CODES[status];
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
 * Client for Amazon Connect Contact Lens.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ContactLensClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ContactLensClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://contact-lens.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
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

  private async invoke<T>(
    operationId: OperationId,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(path, query ?? {}));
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
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ContactLensApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(response.status, parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ContactLensApiError || external?.aborted === true) {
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

  /**
   * Provides a list of analysis segments for a real-time analysis session.
   *
   * `MaxResults` and `NextToken` are mirrored into the query string, matching
   * the documented pagination parameters of the operation.
   */
  listRealtimeContactAnalysisSegments(
    body: ListRealtimeContactAnalysisSegmentsRequest,
    options?: RequestOptions
  ): Promise<ListRealtimeContactAnalysisSegmentsResponse> {
    return this.invoke<ListRealtimeContactAnalysisSegmentsResponse>(
      "ListRealtimeContactAnalysisSegments",
      ANALYSIS_SEGMENTS_PATH,
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ContactLensClientConfig = {}): ContactLensClient {
  return new ContactLensClient(config);
}
