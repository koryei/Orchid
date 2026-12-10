/**
 * Zero-dependency TypeScript SDK for the Amazon Chime SDK Meetings API
 * (2021-07-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON request whose method and path
 * match the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-chime-sdk-meetings-2021-07-15-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  query?: Record<string, string | number | undefined>;
}

/** Configuration for {@link ChimeMeetingsClient}. */
export interface ChimeMeetingsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ChimeMeetingsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ChimeMeetingsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://meetings-chime.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** UUID-shaped Amazon Chime SDK identifier. */
export type GuidString = string;
/** Join token handed to a meeting attendee. */
export type JoinTokenString = string;
/** ARN of an AWS resource. */
export type AmazonResourceName = string;
/** Media capability of an attendee channel. */
export type MediaCapabilities = "SendReceive" | "Send" | "Receive" | "None";
/** Availability of a meeting feature. */
export type MeetingFeatureStatus = "AVAILABLE" | "UNAVAILABLE";

/** The media capabilities of an attendee: audio, video or content. */
export interface AttendeeCapabilities {
  Audio: MediaCapabilities;
  Video: MediaCapabilities;
  Content: MediaCapabilities;
}

/** An Amazon Chime SDK meeting attendee. */
export interface Attendee {
  ExternalUserId?: string;
  AttendeeId?: GuidString;
  JoinToken?: JoinTokenString;
  Capabilities?: AttendeeCapabilities;
}

/** One attendee to create, used by batch and meeting-with-attendees calls. */
export interface CreateAttendeeRequestItem {
  ExternalUserId: string;
  Capabilities?: AttendeeCapabilities;
}

/** A structure that contains one or more attendee IDs. */
export interface AttendeeIdItem {
  AttendeeId: GuidString;
}

/** A key-value pair that you define. */
export interface Tag {
  Key: string;
  Value: string;
}

/** The configuration for resource targets that receive notifications. */
export interface NotificationsConfiguration {
  LambdaFunctionArn?: AmazonResourceName;
  SnsTopicArn?: AmazonResourceName;
  SqsQueueArn?: AmazonResourceName;
}

/** The configuration settings of the features available to a meeting. */
export interface MeetingFeaturesConfiguration {
  Audio?: { EchoReduction?: MeetingFeatureStatus };
}

/** A set of endpoints used by clients to connect to the media service group. */
export interface MediaPlacement {
  AudioHostUrl?: string;
  AudioFallbackUrl?: string;
  SignalingUrl?: string;
  TurnControlUrl?: string;
  ScreenDataUrl?: string;
  ScreenViewingUrl?: string;
  ScreenSharingUrl?: string;
  EventIngestionUrl?: string;
}

/** A meeting created using the Amazon Chime SDK. */
export interface Meeting {
  MeetingId?: GuidString;
  MeetingHostId?: string;
  ExternalMeetingId?: string;
  MediaRegion?: string;
  MediaPlacement?: MediaPlacement;
  MeetingFeatures?: MeetingFeaturesConfiguration;
  PrimaryMeetingId?: string;
  TenantIds?: string[];
  MeetingArn?: AmazonResourceName;
}

/** Error entry returned by batch attendee creation. */
export interface CreateAttendeeError {
  ExternalUserId?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
}

/** Settings specific to the Amazon Transcribe live transcription engine. */
export interface EngineTranscribeSettings {
  LanguageCode?: string;
  VocabularyFilterMethod?: "remove" | "mask" | "tag";
  VocabularyFilterName?: string;
  VocabularyName?: string;
  Region?: string;
  EnablePartialResultsStabilization?: boolean;
  PartialResultsStability?: "low" | "medium" | "high";
  ContentIdentificationType?: "PII";
  ContentRedactionType?: "PII";
  PiiEntityTypes?: string;
  LanguageModelName?: string;
  IdentifyLanguage?: boolean;
  LanguageOptions?: string;
  PreferredLanguage?: string;
  VocabularyNames?: string;
  VocabularyFilterNames?: string;
}

/** Settings specific to the Amazon Transcribe Medical engine. */
export interface EngineTranscribeMedicalSettings {
  LanguageCode: "en-US";
  Specialty: "PRIMARYCARE" | "CARDIOLOGY" | "NEUROLOGY" | "ONCOLOGY" | "RADIOLOGY" | "UROLOGY";
  Type: "CONVERSATION" | "DICTATION";
  VocabularyName?: string;
  Region?: string;
  ContentIdentificationType?: "PHI";
}

/** The configuration for the current transcription operation. */
export interface TranscriptionConfiguration {
  EngineTranscribeSettings?: EngineTranscribeSettings;
  EngineTranscribeMedicalSettings?: EngineTranscribeMedicalSettings;
}

export interface BatchCreateAttendeeRequest extends JsonObject {
  Attendees: CreateAttendeeRequestItem[];
}

export interface BatchUpdateAttendeeCapabilitiesExceptRequest extends JsonObject {
  ExcludedAttendeeIds: AttendeeIdItem[];
  Capabilities: AttendeeCapabilities;
}

export interface CreateAttendeeRequest extends JsonObject {
  ExternalUserId: string;
  Capabilities?: AttendeeCapabilities;
}

export interface CreateMeetingRequest extends JsonObject {
  ClientRequestToken: string;
  MediaRegion: string;
  ExternalMeetingId: string;
  MeetingHostId?: string;
  NotificationsConfiguration?: NotificationsConfiguration;
  MeetingFeatures?: MeetingFeaturesConfiguration;
  PrimaryMeetingId?: string;
  TenantIds?: string[];
  Tags?: Tag[];
}

export interface CreateMeetingWithAttendeesRequest extends CreateMeetingRequest {
  Attendees: CreateAttendeeRequestItem[];
}

export interface TagResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
  Tags: Tag[];
}

export interface UntagResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
  TagKeys: string[];
}

export interface UpdateAttendeeCapabilitiesRequest extends JsonObject {
  Capabilities: AttendeeCapabilities;
}

export interface StartMeetingTranscriptionRequest extends JsonObject {
  TranscriptionConfiguration: TranscriptionConfiguration;
}

/** Response shapes returned by the service. */
export interface BatchCreateAttendeeResponse extends JsonObject {
  Attendees?: Attendee[];
  Errors?: CreateAttendeeError[];
}

export interface CreateAttendeeResponse extends JsonObject {
  Attendee?: Attendee;
}

export interface CreateMeetingResponse extends JsonObject {
  Meeting?: Meeting;
}

export interface CreateMeetingWithAttendeesResponse extends JsonObject {
  Meeting?: Meeting;
  Attendees?: Attendee[];
  Errors?: CreateAttendeeError[];
}

export interface GetAttendeeResponse extends JsonObject {
  Attendee?: Attendee;
}

export interface GetMeetingResponse extends JsonObject {
  Meeting?: Meeting;
}

export interface ListAttendeesResponse extends JsonObject {
  Attendees?: Attendee[];
  NextToken?: string;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

export interface UpdateAttendeeCapabilitiesResponse extends JsonObject {
  Attendee?: Attendee;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/meetings/{MeetingId}/attendees#operation=batch-create",
    operationId: "BatchCreateAttendee",
  },
  {
    method: "PUT",
    path: "/meetings/{MeetingId}/attendees/capabilities#operation=batch-update-except",
    operationId: "BatchUpdateAttendeeCapabilitiesExcept",
  },
  {
    method: "POST",
    path: "/meetings/{MeetingId}/attendees",
    operationId: "CreateAttendee",
  },
  {
    method: "GET",
    path: "/meetings/{MeetingId}/attendees",
    operationId: "ListAttendees",
  },
  { method: "POST", path: "/meetings", operationId: "CreateMeeting" },
  {
    method: "POST",
    path: "/meetings#operation=create-attendees",
    operationId: "CreateMeetingWithAttendees",
  },
  {
    method: "DELETE",
    path: "/meetings/{MeetingId}/attendees/{AttendeeId}",
    operationId: "DeleteAttendee",
  },
  {
    method: "GET",
    path: "/meetings/{MeetingId}/attendees/{AttendeeId}",
    operationId: "GetAttendee",
  },
  { method: "DELETE", path: "/meetings/{MeetingId}", operationId: "DeleteMeeting" },
  { method: "GET", path: "/meetings/{MeetingId}", operationId: "GetMeeting" },
  { method: "GET", path: "/tags#arn", operationId: "ListTagsForResource" },
  {
    method: "POST",
    path: "/meetings/{MeetingId}/transcription#operation=start",
    operationId: "StartMeetingTranscription",
  },
  {
    method: "POST",
    path: "/meetings/{MeetingId}/transcription#operation=stop",
    operationId: "StopMeetingTranscription",
  },
  { method: "POST", path: "/tags#operation=tag-resource", operationId: "TagResource" },
  { method: "POST", path: "/tags#operation=untag-resource", operationId: "UntagResource" },
  {
    method: "PUT",
    path: "/meetings/{MeetingId}/attendees/{AttendeeId}/capabilities",
    operationId: "UpdateAttendeeCapabilities",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface SendOptions {
  params?: Record<string, string>;
  query?: Record<string, string | number | undefined>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  body?: unknown;
}

/**
 * Expands a manifest path into a concrete request path: `{Param}` segments are
 * percent-encoded, the `#operation=...` marker becomes the required
 * `operation` query parameter, and extra query parameters are appended.
 */
export function buildRequestPath(
  specPath: string,
  params: Record<string, string> = {},
  query: Record<string, string | number | undefined> = {}
): string {
  const hashAt = specPath.indexOf("#");
  const base = hashAt < 0 ? specPath : specPath.slice(0, hashAt);
  const fragment = hashAt < 0 ? "" : specPath.slice(hashAt + 1);
  const filled = base.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
  const merged: Record<string, string | number | undefined> = { ...query };
  if (fragment.startsWith("operation=")) {
    merged["operation"] = fragment.slice("operation=".length);
  }
  return appendQuery(filled, merged);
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

/**
 * Client for the Amazon Chime SDK Meetings API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ChimeMeetingsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ChimeMeetingsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://meetings-chime.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async send<T>(method: string, specPath: string, opts: SendOptions = {}): Promise<T> {
    const path = buildRequestPath(specPath, opts.params ?? {}, opts.query ?? {});
    const url = this.buildUrl(path);
    const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
    const external = opts.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(opts.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ChimeMeetingsApiError(
          `HTTP ${response.status} for ${method} ${specPath}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ChimeMeetingsApiError) {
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

  private op<T>(
    method: string,
    specPath: string,
    params: Record<string, string>,
    options?: RequestOptions,
    body?: unknown
  ): Promise<T> {
    return this.send<T>(method, specPath, {
      params,
      body,
      headers: options?.headers,
      signal: options?.signal,
      query: options?.query,
    });
  }

  /** Creates up to 100 attendees for an active meeting. */
  batchCreateAttendee(
    meetingId: GuidString,
    body: BatchCreateAttendeeRequest,
    options?: RequestOptions
  ): Promise<BatchCreateAttendeeResponse> {
    return this.op(
      "POST",
      "/meetings/{MeetingId}/attendees#operation=batch-create",
      { MeetingId: meetingId },
      options,
      body
    );
  }

  /** Updates attendee capabilities except the excluded attendee IDs. */
  batchUpdateAttendeeCapabilitiesExcept(
    meetingId: GuidString,
    body: BatchUpdateAttendeeCapabilitiesExceptRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "PUT",
      "/meetings/{MeetingId}/attendees/capabilities#operation=batch-update-except",
      { MeetingId: meetingId },
      options,
      body
    );
  }

  /** Creates a new attendee for an active meeting. */
  createAttendee(
    meetingId: GuidString,
    body: CreateAttendeeRequest,
    options?: RequestOptions
  ): Promise<CreateAttendeeResponse> {
    return this.op("POST", "/meetings/{MeetingId}/attendees", { MeetingId: meetingId }, options, body);
  }

  /** Lists the attendees of a meeting, with optional pagination. */
  listAttendees(
    meetingId: GuidString,
    options?: RequestOptions
  ): Promise<ListAttendeesResponse> {
    return this.op("GET", "/meetings/{MeetingId}/attendees", { MeetingId: meetingId }, options);
  }

  /** Creates a meeting in the specified media Region with no attendees. */
  createMeeting(
    body: CreateMeetingRequest,
    options?: RequestOptions
  ): Promise<CreateMeetingResponse> {
    return this.op("POST", "/meetings", {}, options, body);
  }

  /** Creates a meeting in the specified media Region with attendees. */
  createMeetingWithAttendees(
    body: CreateMeetingWithAttendeesRequest,
    options?: RequestOptions
  ): Promise<CreateMeetingWithAttendeesResponse> {
    return this.op("POST", "/meetings#operation=create-attendees", {}, options, body);
  }

  /** Deletes an attendee from a meeting and invalidates their join token. */
  deleteAttendee(
    meetingId: GuidString,
    attendeeId: GuidString,
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "DELETE",
      "/meetings/{MeetingId}/attendees/{AttendeeId}",
      { MeetingId: meetingId, AttendeeId: attendeeId },
      options
    );
  }

  /** Gets attendee details for a meeting and attendee ID. */
  getAttendee(
    meetingId: GuidString,
    attendeeId: GuidString,
    options?: RequestOptions
  ): Promise<GetAttendeeResponse> {
    return this.op(
      "GET",
      "/meetings/{MeetingId}/attendees/{AttendeeId}",
      { MeetingId: meetingId, AttendeeId: attendeeId },
      options
    );
  }

  /** Deletes a meeting, its attendees, and disconnects all clients. */
  deleteMeeting(meetingId: GuidString, options?: RequestOptions): Promise<void> {
    return this.op("DELETE", "/meetings/{MeetingId}", { MeetingId: meetingId }, options);
  }

  /** Gets meeting details for the specified meeting ID. */
  getMeeting(meetingId: GuidString, options?: RequestOptions): Promise<GetMeetingResponse> {
    return this.op("GET", "/meetings/{MeetingId}", { MeetingId: meetingId }, options);
  }

  /** Returns the tags available for the specified resource ARN. */
  listTagsForResource(
    arn: AmazonResourceName,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.op("GET", "/tags#arn", {}, { ...options, query: { ...options?.query, arn } });
  }

  /** Starts transcription for the specified meeting. */
  startMeetingTranscription(
    meetingId: GuidString,
    body: StartMeetingTranscriptionRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "POST",
      "/meetings/{MeetingId}/transcription#operation=start",
      { MeetingId: meetingId },
      options,
      body
    );
  }

  /** Stops transcription for the specified meeting. */
  stopMeetingTranscription(meetingId: GuidString, options?: RequestOptions): Promise<void> {
    return this.op(
      "POST",
      "/meetings/{MeetingId}/transcription#operation=stop",
      { MeetingId: meetingId },
      options
    );
  }

  /** Adds tags to a resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<void> {
    return this.op("POST", "/tags#operation=tag-resource", {}, options, body);
  }

  /** Removes tags from a resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<void> {
    return this.op("POST", "/tags#operation=untag-resource", {}, options, body);
  }

  /** Updates the capabilities of an attendee. */
  updateAttendeeCapabilities(
    meetingId: GuidString,
    attendeeId: GuidString,
    body: UpdateAttendeeCapabilitiesRequest,
    options?: RequestOptions
  ): Promise<UpdateAttendeeCapabilitiesResponse> {
    return this.op(
      "PUT",
      "/meetings/{MeetingId}/attendees/{AttendeeId}/capabilities",
      { MeetingId: meetingId, AttendeeId: attendeeId },
      options,
      body
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ChimeMeetingsClientConfig = {}): ChimeMeetingsClient {
  return new ChimeMeetingsClient(config);
}
