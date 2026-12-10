/**
 * Zero-dependency TypeScript SDK for the Twilio Insights API (v1.55.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/Conferences", operationId: "ListConference" },
  { method: "GET", path: "/v1/Conferences/{ConferenceSid}", operationId: "FetchConference" },
  { method: "GET", path: "/v1/Conferences/{ConferenceSid}/Participants", operationId: "ListConferenceParticipant" },
  {
    method: "GET",
    path: "/v1/Conferences/{ConferenceSid}/Participants/{ParticipantSid}",
    operationId: "FetchConferenceParticipant",
  },
  { method: "GET", path: "/v1/Video/Rooms", operationId: "ListVideoRoomSummary" },
  { method: "GET", path: "/v1/Video/Rooms/{RoomSid}", operationId: "FetchVideoRoomSummary" },
  { method: "GET", path: "/v1/Video/Rooms/{RoomSid}/Participants", operationId: "ListVideoParticipantSummary" },
  {
    method: "GET",
    path: "/v1/Video/Rooms/{RoomSid}/Participants/{ParticipantSid}",
    operationId: "FetchVideoParticipantSummary",
  },
  { method: "GET", path: "/v1/Voice/Settings", operationId: "FetchAccountSettings" },
  { method: "POST", path: "/v1/Voice/Settings", operationId: "UpdateAccountSettings" },
  { method: "GET", path: "/v1/Voice/Summaries", operationId: "ListCallSummaries" },
  { method: "GET", path: "/v1/Voice/{CallSid}/Annotation", operationId: "FetchAnnotation" },
  { method: "POST", path: "/v1/Voice/{CallSid}/Annotation", operationId: "UpdateAnnotation" },
  { method: "GET", path: "/v1/Voice/{CallSid}/Events", operationId: "ListEvent" },
  { method: "GET", path: "/v1/Voice/{CallSid}/Metrics", operationId: "ListMetric" },
  { method: "GET", path: "/v1/Voice/{CallSid}/Summary", operationId: "FetchSummary" },
  { method: "GET", path: "/v1/Voice/{Sid}", operationId: "FetchCall" },
];

/** Pagination envelope Twilio returns alongside every list resource. */
export interface PageMeta {
  first_page_url?: string | null;
  key?: string | null;
  next_page_url?: string | null;
  page?: number | null;
  page_size?: number | null;
  previous_page_url?: string | null;
  url?: string | null;
}

/** Conference Summary resource. */
export interface Conference {
  account_sid?: string | null;
  conference_sid?: string | null;
  connect_duration_seconds?: number | null;
  create_time?: string | null;
  detected_issues?: Record<string, unknown> | null;
  duration_seconds?: number | null;
  end_reason?: string | null;
  end_time?: string | null;
  ended_by?: string | null;
  friendly_name?: string | null;
  links?: Record<string, string> | null;
  max_concurrent_participants?: number | null;
  max_participants?: number | null;
  mixer_region?: string | null;
  mixer_region_requested?: string | null;
  processing_state?: string | null;
  recording_enabled?: boolean | null;
  start_time?: string | null;
  status?: string | null;
  tag_info?: Record<string, unknown> | null;
  tags?: string[] | null;
  unique_participants?: number | null;
  url?: string | null;
}

/** Conference Participant Summary resource. */
export interface ConferenceParticipant {
  account_sid?: string | null;
  call_direction?: string | null;
  call_sid?: string | null;
  call_status?: string | null;
  call_type?: string | null;
  coached_participants?: string[] | null;
  conference_region?: string | null;
  conference_sid?: string | null;
  country_code?: string | null;
  duration_seconds?: number | null;
  events?: Record<string, unknown> | null;
  from?: string | null;
  is_coach?: boolean | null;
  is_moderator?: boolean | null;
  jitter_buffer_size?: string | null;
  join_time?: string | null;
  label?: string | null;
  leave_time?: string | null;
  metrics?: Record<string, unknown> | null;
  outbound_queue_length?: number | null;
  outbound_time_in_queue?: number | null;
  participant_region?: string | null;
  participant_sid?: string | null;
  processing_state?: string | null;
  properties?: Record<string, unknown> | null;
  to?: string | null;
  url?: string | null;
}

/** Programmable Video Room Summary resource. */
export interface VideoRoomSummary {
  account_sid?: string | null;
  codecs?: string[] | null;
  concurrent_participants?: number | null;
  create_time?: string | null;
  created_method?: string | null;
  duration_sec?: number | null;
  edge_location?: string | null;
  end_reason?: string | null;
  end_time?: string | null;
  links?: Record<string, string> | null;
  max_concurrent_participants?: number | null;
  max_participants?: number | null;
  media_region?: string | null;
  processing_state?: string | null;
  recording_enabled?: boolean | null;
  room_name?: string | null;
  room_sid?: string | null;
  room_status?: string | null;
  room_type?: string | null;
  status_callback?: string | null;
  status_callback_method?: string | null;
  total_participant_duration_sec?: number | null;
  total_recording_duration_sec?: number | null;
  unique_participant_identities?: number | null;
  unique_participants?: number | null;
  url?: string | null;
}

/** Programmable Video Participant Summary resource. */
export interface VideoParticipantSummary {
  account_sid?: string | null;
  codecs?: string[] | null;
  duration_sec?: number | null;
  edge_location?: string | null;
  end_reason?: string | null;
  error_code?: number | null;
  error_code_url?: string | null;
  join_time?: string | null;
  leave_time?: string | null;
  media_region?: string | null;
  participant_identity?: string | null;
  participant_sid?: string | null;
  properties?: Record<string, unknown> | null;
  publisher_info?: Record<string, unknown> | null;
  room_sid?: string | null;
  status?: string | null;
  url?: string | null;
}

/** Voice Insights account level settings. */
export interface AccountSettings {
  account_sid?: string | null;
  advanced_features?: boolean | null;
  url?: string | null;
  voice_trace?: boolean | null;
}

/** Call Summary resource returned for a single call. */
export interface CallSummary {
  account_sid?: string | null;
  annotation?: unknown;
  answered_by?: string | null;
  attributes?: unknown;
  call_sid?: string | null;
  call_state?: string | null;
  call_type?: string | null;
  carrier_edge?: unknown;
  client_edge?: unknown;
  connect_duration?: number | null;
  created_time?: string | null;
  duration?: number | null;
  end_time?: string | null;
  from?: unknown;
  processing_state?: string | null;
  properties?: unknown;
  sdk_edge?: unknown;
  sip_edge?: unknown;
  start_time?: string | null;
  tags?: string[] | null;
  to?: unknown;
  trust?: unknown;
  url?: string | null;
}

/** Call Summaries list entry. */
export interface CallSummariesEntry {
  account_sid?: string | null;
  annotation?: unknown;
  answered_by?: string | null;
  attributes?: unknown;
  call_sid?: string | null;
  call_state?: string | null;
  call_type?: string | null;
  carrier_edge?: unknown;
  client_edge?: unknown;
  connect_duration?: number | null;
  created_time?: string | null;
  duration?: number | null;
  end_time?: string | null;
  from?: unknown;
  processing_state?: string | null;
  properties?: unknown;
  sdk_edge?: unknown;
  sip_edge?: unknown;
  start_time?: string | null;
  tags?: string[] | null;
  to?: unknown;
  trust?: unknown;
  url?: string | null;
}

/** Call Annotation resource. */
export interface CallAnnotation {
  account_sid?: string | null;
  answered_by?: string | null;
  call_score?: number | null;
  call_sid?: string | null;
  comment?: string | null;
  connectivity_issue?: string | null;
  incident?: string | null;
  quality_issues?: string[] | null;
  spam?: boolean | null;
  url?: string | null;
}

/** Call Insight Event resource. */
export interface CallEvent {
  account_sid?: string | null;
  call_sid?: string | null;
  carrier_edge?: unknown;
  client_edge?: unknown;
  edge?: string | null;
  group?: string | null;
  level?: string | null;
  name?: string | null;
  sdk_edge?: unknown;
  sip_edge?: unknown;
  timestamp?: string | null;
}

/** Call Metric resource. */
export interface CallMetric {
  account_sid?: string | null;
  call_sid?: string | null;
  carrier_edge?: unknown;
  client_edge?: unknown;
  direction?: string | null;
  edge?: string | null;
  sdk_edge?: unknown;
  sip_edge?: unknown;
  timestamp?: string | null;
}

/** Call resource. */
export interface Call {
  links?: Record<string, string> | null;
  sid?: string | null;
  url?: string | null;
}

export interface ListConferenceResponse {
  conferences?: Conference[];
  meta?: PageMeta;
}

export interface ListConferenceParticipantResponse {
  participants?: ConferenceParticipant[];
  meta?: PageMeta;
}

export interface ListVideoRoomSummaryResponse {
  rooms?: VideoRoomSummary[];
  meta?: PageMeta;
}

export interface ListVideoParticipantSummaryResponse {
  participants?: VideoParticipantSummary[];
  meta?: PageMeta;
}

export interface ListCallSummariesResponse {
  call_summaries?: CallSummariesEntry[];
  meta?: PageMeta;
}

export interface ListEventResponse {
  events?: CallEvent[];
  meta?: PageMeta;
}

export interface ListMetricResponse {
  metrics?: CallMetric[];
  meta?: PageMeta;
}

export type QueryValue = string | number | boolean | readonly string[] | undefined | null;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  accountSid?: string;
  authToken?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const DEFAULT_BASE_URL = "https://insights.twilio.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== "") url.searchParams.append(key, item);
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function fillPath(path: string, params: Record<string, string>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeForm(body: Record<string, QueryValue>): string {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) form.append(key, item);
    } else {
      form.set(key, String(value));
    }
  }
  return form.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function basicAuth(user: string, password: string): string {
  const raw = `${user}:${password}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `Basic ${btoa(binary)}`;
}

export class InsightsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: Record<string, QueryValue>,
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.accountSid && this.authToken && !headers.has("Authorization")) {
        headers.set("Authorization", basicAuth(this.accountSid, this.authToken));
      }
      let payload: string | undefined;
      if (body) {
        payload = encodeForm(body);
        headers.set("Content-Type", "application/x-www-form-urlencoded");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** List Conference Summaries (GET /v1/Conferences). */
  listConference(params: {
    conferenceSid?: string;
    friendlyName?: string;
    status?: string;
    createdAfter?: string;
    createdBefore?: string;
    mixerRegion?: string;
    tags?: string;
    subaccount?: string;
    detectedIssues?: string;
    endReason?: string;
    pageSize?: number;
    page?: number;
    pageToken?: string;
  } = {}): Promise<ListConferenceResponse> {
    return this.request<ListConferenceResponse>("GET", "/v1/Conferences", {
      ConferenceSid: params.conferenceSid,
      FriendlyName: params.friendlyName,
      Status: params.status,
      CreatedAfter: params.createdAfter,
      CreatedBefore: params.createdBefore,
      MixerRegion: params.mixerRegion,
      Tags: params.tags,
      Subaccount: params.subaccount,
      DetectedIssues: params.detectedIssues,
      EndReason: params.endReason,
      PageSize: params.pageSize,
      Page: params.page,
      PageToken: params.pageToken,
    });
  }

  /** Get a specific Conference Summary (GET /v1/Conferences/{ConferenceSid}). */
  fetchConference(conferenceSid: string): Promise<Conference> {
    const path = fillPath("/v1/Conferences/{ConferenceSid}", { ConferenceSid: conferenceSid });
    return this.request<Conference>("GET", path);
  }

  /** List Conference Participants for a Conference (GET /v1/Conferences/{ConferenceSid}/Participants). */
  listConferenceParticipant(
    conferenceSid: string,
    params: {
      participantSid?: string;
      label?: string;
      events?: string;
      pageSize?: number;
      page?: number;
      pageToken?: string;
    } = {},
  ): Promise<ListConferenceParticipantResponse> {
    const path = fillPath("/v1/Conferences/{ConferenceSid}/Participants", {
      ConferenceSid: conferenceSid,
    });
    return this.request<ListConferenceParticipantResponse>("GET", path, {
      ParticipantSid: params.participantSid,
      Label: params.label,
      Events: params.events,
      PageSize: params.pageSize,
      Page: params.page,
      PageToken: params.pageToken,
    });
  }

  /** Get a specific Conference Participant Summary (GET /v1/Conferences/{ConferenceSid}/Participants/{ParticipantSid}). */
  fetchConferenceParticipant(
    conferenceSid: string,
    participantSid: string,
    params: { events?: string; metrics?: string } = {},
  ): Promise<ConferenceParticipant> {
    const path = fillPath("/v1/Conferences/{ConferenceSid}/Participants/{ParticipantSid}", {
      ConferenceSid: conferenceSid,
      ParticipantSid: participantSid,
    });
    return this.request<ConferenceParticipant>("GET", path, {
      Events: params.events,
      Metrics: params.metrics,
    });
  }

  /** List Programmable Video Rooms (GET /v1/Video/Rooms). */
  listVideoRoomSummary(params: {
    roomType?: readonly string[];
    codec?: readonly string[];
    roomName?: string;
    createdAfter?: string;
    createdBefore?: string;
    pageSize?: number;
    page?: number;
    pageToken?: string;
  } = {}): Promise<ListVideoRoomSummaryResponse> {
    return this.request<ListVideoRoomSummaryResponse>("GET", "/v1/Video/Rooms", {
      RoomType: params.roomType,
      Codec: params.codec,
      RoomName: params.roomName,
      CreatedAfter: params.createdAfter,
      CreatedBefore: params.createdBefore,
      PageSize: params.pageSize,
      Page: params.page,
      PageToken: params.pageToken,
    });
  }

  /** Get Video Log Analyzer data for a Room (GET /v1/Video/Rooms/{RoomSid}). */
  fetchVideoRoomSummary(roomSid: string): Promise<VideoRoomSummary> {
    const path = fillPath("/v1/Video/Rooms/{RoomSid}", { RoomSid: roomSid });
    return this.request<VideoRoomSummary>("GET", path);
  }

  /** List room participants (GET /v1/Video/Rooms/{RoomSid}/Participants). */
  listVideoParticipantSummary(
    roomSid: string,
    params: { pageSize?: number; page?: number; pageToken?: string } = {},
  ): Promise<ListVideoParticipantSummaryResponse> {
    const path = fillPath("/v1/Video/Rooms/{RoomSid}/Participants", { RoomSid: roomSid });
    return this.request<ListVideoParticipantSummaryResponse>("GET", path, {
      PageSize: params.pageSize,
      Page: params.page,
      PageToken: params.pageToken,
    });
  }

  /** Get Video Log Analyzer data for a Room Participant (GET /v1/Video/Rooms/{RoomSid}/Participants/{ParticipantSid}). */
  fetchVideoParticipantSummary(roomSid: string, participantSid: string): Promise<VideoParticipantSummary> {
    const path = fillPath("/v1/Video/Rooms/{RoomSid}/Participants/{ParticipantSid}", {
      RoomSid: roomSid,
      ParticipantSid: participantSid,
    });
    return this.request<VideoParticipantSummary>("GET", path);
  }

  /** Get the Voice Insights Settings (GET /v1/Voice/Settings). */
  fetchAccountSettings(params: { subaccountSid?: string } = {}): Promise<AccountSettings> {
    return this.request<AccountSettings>("GET", "/v1/Voice/Settings", {
      SubaccountSid: params.subaccountSid,
    });
  }

  /** Update a specific Voice Insights Setting (POST /v1/Voice/Settings). */
  updateAccountSettings(body: {
    advancedFeatures?: boolean;
    subaccountSid?: string;
    voiceTrace?: boolean;
  } = {}): Promise<AccountSettings> {
    return this.request<AccountSettings>("POST", "/v1/Voice/Settings", {}, {
      AdvancedFeatures: body.advancedFeatures,
      SubaccountSid: body.subaccountSid,
      VoiceTrace: body.voiceTrace,
    });
  }

  /** List Call Summaries (GET /v1/Voice/Summaries). */
  listCallSummaries(params: {
    from?: string;
    to?: string;
    fromCarrier?: string;
    toCarrier?: string;
    fromCountryCode?: string;
    toCountryCode?: string;
    branded?: boolean;
    verifiedCaller?: boolean;
    hasTag?: boolean;
    startTime?: string;
    endTime?: string;
    callType?: string;
    callState?: string;
    direction?: string;
    processingState?: string;
    sortBy?: string;
    subaccount?: string;
    abnormalSession?: boolean;
    answeredBy?: string;
    answeredByAnnotation?: string;
    connectivityIssueAnnotation?: string;
    qualityIssueAnnotation?: string;
    spamAnnotation?: boolean;
    callScoreAnnotation?: string;
    pageSize?: number;
    page?: number;
    pageToken?: string;
  } = {}): Promise<ListCallSummariesResponse> {
    return this.request<ListCallSummariesResponse>("GET", "/v1/Voice/Summaries", {
      From: params.from,
      To: params.to,
      FromCarrier: params.fromCarrier,
      ToCarrier: params.toCarrier,
      FromCountryCode: params.fromCountryCode,
      ToCountryCode: params.toCountryCode,
      Branded: params.branded,
      VerifiedCaller: params.verifiedCaller,
      HasTag: params.hasTag,
      StartTime: params.startTime,
      EndTime: params.endTime,
      CallType: params.callType,
      CallState: params.callState,
      Direction: params.direction,
      ProcessingState: params.processingState,
      SortBy: params.sortBy,
      Subaccount: params.subaccount,
      AbnormalSession: params.abnormalSession,
      AnsweredBy: params.answeredBy,
      AnsweredByAnnotation: params.answeredByAnnotation,
      ConnectivityIssueAnnotation: params.connectivityIssueAnnotation,
      QualityIssueAnnotation: params.qualityIssueAnnotation,
      SpamAnnotation: params.spamAnnotation,
      CallScoreAnnotation: params.callScoreAnnotation,
      PageSize: params.pageSize,
      Page: params.page,
      PageToken: params.pageToken,
    });
  }

  /** Get the Annotation for a specific Call (GET /v1/Voice/{CallSid}/Annotation). */
  fetchAnnotation(callSid: string): Promise<CallAnnotation> {
    const path = fillPath("/v1/Voice/{CallSid}/Annotation", { CallSid: callSid });
    return this.request<CallAnnotation>("GET", path);
  }

  /** Update an Annotation for a specific Call (POST /v1/Voice/{CallSid}/Annotation). */
  updateAnnotation(
    callSid: string,
    body: {
      answeredBy?: string;
      callScore?: number;
      comment?: string;
      connectivityIssue?: string;
      incident?: string;
      qualityIssues?: string;
      spam?: boolean;
    } = {},
  ): Promise<CallAnnotation> {
    const path = fillPath("/v1/Voice/{CallSid}/Annotation", { CallSid: callSid });
    return this.request<CallAnnotation>("POST", path, {}, {
      AnsweredBy: body.answeredBy,
      CallScore: body.callScore,
      Comment: body.comment,
      ConnectivityIssue: body.connectivityIssue,
      Incident: body.incident,
      QualityIssues: body.qualityIssues,
      Spam: body.spam,
    });
  }

  /** List Call Insight Events for a Call (GET /v1/Voice/{CallSid}/Events). */
  listEvent(
    callSid: string,
    params: { edge?: string; pageSize?: number; page?: number; pageToken?: string } = {},
  ): Promise<ListEventResponse> {
    const path = fillPath("/v1/Voice/{CallSid}/Events", { CallSid: callSid });
    return this.request<ListEventResponse>("GET", path, {
      Edge: params.edge,
      PageSize: params.pageSize,
      Page: params.page,
      PageToken: params.pageToken,
    });
  }

  /** List Call Metrics for a Call (GET /v1/Voice/{CallSid}/Metrics). */
  listMetric(
    callSid: string,
    params: {
      edge?: string;
      direction?: string;
      pageSize?: number;
      page?: number;
      pageToken?: string;
    } = {},
  ): Promise<ListMetricResponse> {
    const path = fillPath("/v1/Voice/{CallSid}/Metrics", { CallSid: callSid });
    return this.request<ListMetricResponse>("GET", path, {
      Edge: params.edge,
      Direction: params.direction,
      PageSize: params.pageSize,
      Page: params.page,
      PageToken: params.pageToken,
    });
  }

  /** Get a specific Call Summary (GET /v1/Voice/{CallSid}/Summary). */
  fetchSummary(callSid: string, params: { processingState?: string } = {}): Promise<CallSummary> {
    const path = fillPath("/v1/Voice/{CallSid}/Summary", { CallSid: callSid });
    return this.request<CallSummary>("GET", path, {
      ProcessingState: params.processingState,
    });
  }

  /** Fetch a Call (GET /v1/Voice/{Sid}). */
  fetchCall(sid: string): Promise<Call> {
    const path = fillPath("/v1/Voice/{Sid}", { Sid: sid });
    return this.request<Call>("GET", path);
  }
}

export function createClient(options: ClientOptions = {}): InsightsClient {
  return new InsightsClient(options);
}
