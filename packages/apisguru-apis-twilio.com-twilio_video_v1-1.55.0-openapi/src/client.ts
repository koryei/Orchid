/**
 * Zero-dependency TypeScript SDK for the Twilio Video REST API (v1).
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `Headers`,
 * `AbortController`, `TextEncoder`), so it runs unchanged in browsers, Bun,
 * Deno and Node 18+ without any polyfills or runtime npm dependencies.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null | ReadonlyArray<string | number>;
export type QueryParams = { readonly [key: string]: QueryValue };

export type FormValue = string | number | boolean | undefined | null | Json;
export type FormParams = { readonly [key: string]: FormValue };

export interface PageMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

export interface VideoResource {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly friendly_name?: string;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly status?: string;
  readonly url?: string;
  readonly [key: string]: Json | undefined;
}

export type ListResponse<T> = {
  readonly meta?: PageMeta;
} & { readonly [key: string]: T[] | PageMeta | undefined };

export interface PageQuery {
  readonly PageSize?: number;
  readonly Page?: number;
  readonly PageToken?: string;
}

export interface DateRangeQuery {
  readonly DateCreatedAfter?: string;
  readonly DateCreatedBefore?: string;
}

export interface RequestOptions {
  readonly query?: object;
  readonly form?: object;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accountSid?: string;
  readonly authToken?: string;
  readonly authorization?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface CompositionMediaParams {
  readonly AudioSources?: ReadonlyArray<string>;
  readonly AudioSourcesExcluded?: ReadonlyArray<string>;
  readonly Format?: "mp4" | "webm";
  readonly Resolution?: string;
  readonly StatusCallback?: string;
  readonly StatusCallbackMethod?: HttpMethod;
  readonly Trim?: boolean;
  readonly VideoLayout?: Json;
}

export interface CompositionHookParams extends CompositionMediaParams {
  readonly FriendlyName: string;
  readonly Enabled?: boolean;
}

export interface CompositionParams extends CompositionMediaParams {
  readonly RoomSid: string;
}

export interface StorageSettingsParams {
  readonly FriendlyName: string;
  readonly AwsCredentialsSid?: string;
  readonly AwsS3Url?: string;
  readonly AwsStorageEnabled?: boolean;
  readonly EncryptionEnabled?: boolean;
  readonly EncryptionKeySid?: string;
}

export interface RoomParams {
  readonly UniqueName?: string;
  readonly Type?: "go" | "peer-to-peer" | "group" | "group-small";
  readonly StatusCallback?: string;
  readonly StatusCallbackMethod?: HttpMethod;
  readonly MaxParticipants?: number;
  readonly RecordParticipantsOnConnect?: boolean;
  readonly VideoCodecs?: ReadonlyArray<"VP8" | "H264">;
  readonly MediaRegion?: string;
  readonly RecordingRules?: Json;
  readonly AudioOnly?: boolean;
  readonly MaxParticipantDuration?: number;
  readonly UnusedRoomTimeout?: number;
  readonly EmptyRoomTimeout?: number;
  readonly LargeRoom?: boolean;
  readonly EnableTurn?: boolean;
}

export interface RoomUpdateParams {
  readonly Status: "in-progress" | "completed" | "failed";
}

export interface ParticipantUpdateParams {
  readonly Status?: "connected" | "disconnected";
}

export interface RulesParams {
  readonly Rules?: Json;
}

export interface ListCompositionHooksParams extends PageQuery, DateRangeQuery {
  readonly Enabled?: boolean;
  readonly FriendlyName?: string;
}

export interface ListCompositionsParams extends PageQuery, DateRangeQuery {
  readonly Status?: "enqueued" | "processing" | "completed" | "deleted" | "failed";
  readonly RoomSid?: string;
}

export interface ListRecordingsParams extends PageQuery, DateRangeQuery {
  readonly Status?: "processing" | "completed" | "deleted" | "failed";
  readonly SourceSid?: string;
  readonly GroupingSid?: ReadonlyArray<string>;
  readonly MediaType?: "audio" | "video" | "data";
}

export interface ListRoomsParams extends PageQuery, DateRangeQuery {
  readonly Status?: "in-progress" | "completed" | "failed";
  readonly UniqueName?: string;
}

export interface ListParticipantsParams extends PageQuery, DateRangeQuery {
  readonly Status?: "connected" | "disconnected";
  readonly Identity?: string;
}

export interface ListRoomRecordingsParams extends PageQuery, DateRangeQuery {
  readonly Status?: "processing" | "completed" | "deleted" | "failed";
  readonly SourceSid?: string;
}

export interface ListTracksParams extends PageQuery {}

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

const DEFAULT_BASE_URL = "https://video.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0) throw new Error("Empty path parameter");
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (decoded.includes("/") || decoded.includes("\\") || decoded.includes("..") || UNSAFE_CHARS.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(decoded);
}

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function entriesOf(value: object): Array<[string, unknown]> {
  return Object.entries(value as Record<string, unknown>);
}

function isPrimitiveList(value: ReadonlyArray<unknown>): boolean {
  return value.length > 0 && value.every((item) => typeof item !== "object");
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: object
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of entriesOf(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url;
}

export function encodeForm(form: object): string {
  const body = new URLSearchParams();
  for (const [key, value] of entriesOf(form)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value) && isPrimitiveList(value)) {
      for (const item of value) body.append(key, String(item));
    } else if (typeof value === "object") {
      body.append(key, JSON.stringify(value));
    } else {
      body.append(key, String(value));
    }
  }
  return body.toString();
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/CompositionHooks", operationId: "ListCompositionHook" },
  { method: "POST", path: "/v1/CompositionHooks", operationId: "CreateCompositionHook" },
  { method: "GET", path: "/v1/CompositionHooks/{Sid}", operationId: "FetchCompositionHook" },
  { method: "POST", path: "/v1/CompositionHooks/{Sid}", operationId: "UpdateCompositionHook" },
  { method: "DELETE", path: "/v1/CompositionHooks/{Sid}", operationId: "DeleteCompositionHook" },
  { method: "GET", path: "/v1/CompositionSettings/Default", operationId: "FetchCompositionSettings" },
  { method: "POST", path: "/v1/CompositionSettings/Default", operationId: "CreateCompositionSettings" },
  { method: "GET", path: "/v1/Compositions", operationId: "ListComposition" },
  { method: "POST", path: "/v1/Compositions", operationId: "CreateComposition" },
  { method: "GET", path: "/v1/Compositions/{Sid}", operationId: "FetchComposition" },
  { method: "DELETE", path: "/v1/Compositions/{Sid}", operationId: "DeleteComposition" },
  { method: "GET", path: "/v1/RecordingSettings/Default", operationId: "FetchRecordingSettings" },
  { method: "POST", path: "/v1/RecordingSettings/Default", operationId: "CreateRecordingSettings" },
  { method: "GET", path: "/v1/Recordings", operationId: "ListRecording" },
  { method: "GET", path: "/v1/Recordings/{Sid}", operationId: "FetchRecording" },
  { method: "DELETE", path: "/v1/Recordings/{Sid}", operationId: "DeleteRecording" },
  { method: "GET", path: "/v1/Rooms", operationId: "ListRoom" },
  { method: "POST", path: "/v1/Rooms", operationId: "CreateRoom" },
  { method: "GET", path: "/v1/Rooms/{Sid}", operationId: "FetchRoom" },
  { method: "POST", path: "/v1/Rooms/{Sid}", operationId: "UpdateRoom" },
  { method: "GET", path: "/v1/Rooms/{RoomSid}/Participants", operationId: "ListRoomParticipant" },
  {
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/PublishedTracks",
    operationId: "ListRoomParticipantPublishedTrack",
  },
  {
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/PublishedTracks/{Sid}",
    operationId: "FetchRoomParticipantPublishedTrack",
  },
  {
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribeRules",
    operationId: "FetchRoomParticipantSubscribeRule",
  },
  {
    method: "POST",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribeRules",
    operationId: "UpdateRoomParticipantSubscribeRule",
  },
  {
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribedTracks",
    operationId: "ListRoomParticipantSubscribedTrack",
  },
  {
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribedTracks/{Sid}",
    operationId: "FetchRoomParticipantSubscribedTrack",
  },
  { method: "GET", path: "/v1/Rooms/{RoomSid}/Participants/{Sid}", operationId: "FetchRoomParticipant" },
  { method: "POST", path: "/v1/Rooms/{RoomSid}/Participants/{Sid}", operationId: "UpdateRoomParticipant" },
  {
    method: "POST",
    path: "/v1/Rooms/{RoomSid}/Participants/{Sid}/Anonymize",
    operationId: "UpdateRoomParticipantAnonymize",
  },
  { method: "GET", path: "/v1/Rooms/{RoomSid}/RecordingRules", operationId: "FetchRoomRecordingRule" },
  { method: "POST", path: "/v1/Rooms/{RoomSid}/RecordingRules", operationId: "UpdateRoomRecordingRule" },
  { method: "GET", path: "/v1/Rooms/{RoomSid}/Recordings", operationId: "ListRoomRecording" },
  { method: "GET", path: "/v1/Rooms/{RoomSid}/Recordings/{Sid}", operationId: "FetchRoomRecording" },
  { method: "DELETE", path: "/v1/Rooms/{RoomSid}/Recordings/{Sid}", operationId: "DeleteRoomRecording" },
];

export class TwilioVideoClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.authorization) {
      headers.Authorization = assertSafeHeader("Authorization", config.authorization);
    } else if (config.accountSid && config.authToken) {
      headers.Authorization = `Basic ${encodeBase64(`${config.accountSid}:${config.authToken}`)}`;
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.form !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        body = encodeForm(options.form);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Twilio Video request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    return (await this.send(method, pathTemplate, pathParams, options)) as T;
  }

  listCompositionHooks(params?: ListCompositionHooksParams): Promise<ListResponse<VideoResource>> {
    return this.request<ListResponse<VideoResource>>("GET", "/v1/CompositionHooks", undefined, { query: params });
  }

  createCompositionHook(params: CompositionHookParams): Promise<VideoResource> {
    return this.request<VideoResource>("POST", "/v1/CompositionHooks", undefined, { form: params });
  }

  fetchCompositionHook(sid: string): Promise<VideoResource> {
    return this.request<VideoResource>("GET", "/v1/CompositionHooks/{Sid}", { Sid: sid });
  }

  updateCompositionHook(sid: string, params: CompositionHookParams): Promise<VideoResource> {
    return this.request<VideoResource>("POST", "/v1/CompositionHooks/{Sid}", { Sid: sid }, { form: params });
  }

  deleteCompositionHook(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/CompositionHooks/{Sid}", { Sid: sid });
  }

  fetchCompositionSettings(): Promise<VideoResource> {
    return this.request<VideoResource>("GET", "/v1/CompositionSettings/Default");
  }

  createCompositionSettings(params: StorageSettingsParams): Promise<VideoResource> {
    return this.request<VideoResource>("POST", "/v1/CompositionSettings/Default", undefined, { form: params });
  }

  listCompositions(params?: ListCompositionsParams): Promise<ListResponse<VideoResource>> {
    return this.request<ListResponse<VideoResource>>("GET", "/v1/Compositions", undefined, { query: params });
  }

  createComposition(params: CompositionParams): Promise<VideoResource> {
    return this.request<VideoResource>("POST", "/v1/Compositions", undefined, { form: params });
  }

  fetchComposition(sid: string): Promise<VideoResource> {
    return this.request<VideoResource>("GET", "/v1/Compositions/{Sid}", { Sid: sid });
  }

  deleteComposition(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Compositions/{Sid}", { Sid: sid });
  }

  fetchRecordingSettings(): Promise<VideoResource> {
    return this.request<VideoResource>("GET", "/v1/RecordingSettings/Default");
  }

  createRecordingSettings(params: StorageSettingsParams): Promise<VideoResource> {
    return this.request<VideoResource>("POST", "/v1/RecordingSettings/Default", undefined, { form: params });
  }

  listRecordings(params?: ListRecordingsParams): Promise<ListResponse<VideoResource>> {
    return this.request<ListResponse<VideoResource>>("GET", "/v1/Recordings", undefined, { query: params });
  }

  fetchRecording(sid: string): Promise<VideoResource> {
    return this.request<VideoResource>("GET", "/v1/Recordings/{Sid}", { Sid: sid });
  }

  deleteRecording(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Recordings/{Sid}", { Sid: sid });
  }

  listRooms(params?: ListRoomsParams): Promise<ListResponse<VideoResource>> {
    return this.request<ListResponse<VideoResource>>("GET", "/v1/Rooms", undefined, { query: params });
  }

  createRoom(params?: RoomParams): Promise<VideoResource> {
    return this.request<VideoResource>("POST", "/v1/Rooms", undefined, { form: params ?? {} });
  }

  fetchRoom(sid: string): Promise<VideoResource> {
    return this.request<VideoResource>("GET", "/v1/Rooms/{Sid}", { Sid: sid });
  }

  updateRoom(sid: string, params: RoomUpdateParams): Promise<VideoResource> {
    return this.request<VideoResource>("POST", "/v1/Rooms/{Sid}", { Sid: sid }, { form: params });
  }

  listRoomParticipants(roomSid: string, params?: ListParticipantsParams): Promise<ListResponse<VideoResource>> {
    return this.request<ListResponse<VideoResource>>("GET", "/v1/Rooms/{RoomSid}/Participants", { RoomSid: roomSid }, {
      query: params,
    });
  }

  fetchRoomParticipant(roomSid: string, sid: string): Promise<VideoResource> {
    return this.request<VideoResource>("GET", "/v1/Rooms/{RoomSid}/Participants/{Sid}", { RoomSid: roomSid, Sid: sid });
  }

  updateRoomParticipant(roomSid: string, sid: string, params?: ParticipantUpdateParams): Promise<VideoResource> {
    return this.request<VideoResource>(
      "POST",
      "/v1/Rooms/{RoomSid}/Participants/{Sid}",
      { RoomSid: roomSid, Sid: sid },
      { form: params ?? {} }
    );
  }

  updateRoomParticipantAnonymize(roomSid: string, sid: string): Promise<VideoResource> {
    return this.request<VideoResource>(
      "POST",
      "/v1/Rooms/{RoomSid}/Participants/{Sid}/Anonymize",
      { RoomSid: roomSid, Sid: sid },
      { form: {} }
    );
  }

  listRoomParticipantPublishedTracks(
    roomSid: string,
    participantSid: string,
    params?: ListTracksParams
  ): Promise<ListResponse<VideoResource>> {
    return this.request<ListResponse<VideoResource>>(
      "GET",
      "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/PublishedTracks",
      { RoomSid: roomSid, ParticipantSid: participantSid },
      { query: params }
    );
  }

  fetchRoomParticipantPublishedTrack(roomSid: string, participantSid: string, sid: string): Promise<VideoResource> {
    return this.request<VideoResource>(
      "GET",
      "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/PublishedTracks/{Sid}",
      { RoomSid: roomSid, ParticipantSid: participantSid, Sid: sid }
    );
  }

  fetchRoomParticipantSubscribeRules(roomSid: string, participantSid: string): Promise<VideoResource> {
    return this.request<VideoResource>(
      "GET",
      "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribeRules",
      { RoomSid: roomSid, ParticipantSid: participantSid }
    );
  }

  updateRoomParticipantSubscribeRules(
    roomSid: string,
    participantSid: string,
    params?: RulesParams
  ): Promise<VideoResource> {
    return this.request<VideoResource>(
      "POST",
      "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribeRules",
      { RoomSid: roomSid, ParticipantSid: participantSid },
      { form: params ?? {} }
    );
  }

  listRoomParticipantSubscribedTracks(
    roomSid: string,
    participantSid: string,
    params?: ListTracksParams
  ): Promise<ListResponse<VideoResource>> {
    return this.request<ListResponse<VideoResource>>(
      "GET",
      "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribedTracks",
      { RoomSid: roomSid, ParticipantSid: participantSid },
      { query: params }
    );
  }

  fetchRoomParticipantSubscribedTrack(roomSid: string, participantSid: string, sid: string): Promise<VideoResource> {
    return this.request<VideoResource>(
      "GET",
      "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribedTracks/{Sid}",
      { RoomSid: roomSid, ParticipantSid: participantSid, Sid: sid }
    );
  }

  fetchRoomRecordingRules(roomSid: string): Promise<VideoResource> {
    return this.request<VideoResource>("GET", "/v1/Rooms/{RoomSid}/RecordingRules", { RoomSid: roomSid });
  }

  updateRoomRecordingRules(roomSid: string, params?: RulesParams): Promise<VideoResource> {
    return this.request<VideoResource>("POST", "/v1/Rooms/{RoomSid}/RecordingRules", { RoomSid: roomSid }, {
      form: params ?? {},
    });
  }

  listRoomRecordings(roomSid: string, params?: ListRoomRecordingsParams): Promise<ListResponse<VideoResource>> {
    return this.request<ListResponse<VideoResource>>("GET", "/v1/Rooms/{RoomSid}/Recordings", { RoomSid: roomSid }, {
      query: params,
    });
  }

  fetchRoomRecording(roomSid: string, sid: string): Promise<VideoResource> {
    return this.request<VideoResource>("GET", "/v1/Rooms/{RoomSid}/Recordings/{Sid}", { RoomSid: roomSid, Sid: sid });
  }

  deleteRoomRecording(roomSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Rooms/{RoomSid}/Recordings/{Sid}", { RoomSid: roomSid, Sid: sid });
  }
}

export function createClient(config: ClientConfig = {}): TwilioVideoClient {
  return new TwilioVideoClient(config);
}
