/**
 * Zero-dependency TypeScript SDK for the Eqivo telephony API
 * (`apisguru-apis-github.com-v0.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v0.1/BulkCall/", operationId: "bulkCall" },
  { method: "POST", path: "/v0.1/Call/", operationId: "call" },
  { method: "POST", path: "/v0.1/CancelScheduledHangup/", operationId: "cancelScheduledHangup" },
  { method: "POST", path: "/v0.1/CancelScheduledPlay/", operationId: "cancelScheduledPlay" },
  { method: "POST", path: "/v0.1/ConferenceDeaf/", operationId: "conferenceDeaf" },
  { method: "POST", path: "/v0.1/ConferenceHangup/", operationId: "conferenceHangup" },
  { method: "POST", path: "/v0.1/ConferenceKick/", operationId: "conferenceKick" },
  { method: "POST", path: "/v0.1/ConferenceList/", operationId: "conferenceList" },
  { method: "POST", path: "/v0.1/ConferenceListMembers/", operationId: "conferenceListMembers" },
  { method: "POST", path: "/v0.1/ConferenceMute/", operationId: "conferenceMute" },
  { method: "POST", path: "/v0.1/ConferencePlay/", operationId: "conferencePlay" },
  { method: "POST", path: "/v0.1/ConferenceRecordStart/", operationId: "conferenceRecordStart" },
  { method: "POST", path: "/v0.1/ConferenceRecordStop/", operationId: "conferenceRecordStop" },
  { method: "POST", path: "/v0.1/ConferenceSpeak/", operationId: "conferenceSpeak" },
  { method: "POST", path: "/v0.1/ConferenceUndeaf/", operationId: "conferenceUndeaf" },
  { method: "POST", path: "/v0.1/ConferenceUnmute/", operationId: "conferenceUnmute" },
  { method: "POST", path: "/v0.1/GroupCall/", operationId: "groupCall" },
  { method: "POST", path: "/v0.1/HangupAllCalls/", operationId: "hangupAllCalls" },
  { method: "POST", path: "/v0.1/HangupCall/", operationId: "hangupCall" },
  { method: "POST", path: "/v0.1/Play/", operationId: "play" },
  { method: "POST", path: "/v0.1/PlayStop/", operationId: "playStop" },
  { method: "POST", path: "/v0.1/RecordStart/", operationId: "recordStart" },
  { method: "POST", path: "/v0.1/RecordStop/", operationId: "recordStop" },
  { method: "POST", path: "/v0.1/ScheduleHangup/", operationId: "scheduleHangup" },
  { method: "POST", path: "/v0.1/SchedulePlay/", operationId: "schedulePlay" },
  { method: "POST", path: "/v0.1/SendDigits/", operationId: "sendDigits" },
  { method: "POST", path: "/v0.1/SoundTouch/", operationId: "soundTouch" },
  { method: "POST", path: "/v0.1/SoundTouchStop/", operationId: "soundTouchStop" },
  { method: "POST", path: "/v0.1/TransferCall/", operationId: "transferCall" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A form-urlencoded parameter value accepted by the API. */
export type FormValue = string | number | boolean | undefined;

/** Bag of form parameters sent as `application/x-www-form-urlencoded`. */
export type FormParams = Readonly<Record<string, FormValue>>;

/** Anything serialisable into a form-urlencoded request body. */
export type FormFields = object;

/** Constructor options for {@link EqivoClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.eqivo.com`. */
  baseUrl?: string;
  /** HTTP basic auth credentials (`basicAuth` security scheme). */
  auth?: { readonly username: string; readonly password: string };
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

/** Shared parameters of every outbound call operation. */
export interface CallOptions {
  /** Fully qualified URL which will provide the RestXML once the call connects. */
  AnswerUrl: string;
  /** Phone number to be used as Caller ID. */
  From: string;
  /** Phone number to be called. */
  To: string;
  /** Comma separated FreeSWITCH gateway strings. */
  Gateways: string;
  CallerName?: string;
  CoreUUID?: string;
  ExtraDialString?: string;
  GatewayCodecs?: string;
  GatewayRetries?: string;
  GatewayTimeouts?: string;
  HangupOnRing?: number;
  HangupUrl?: string;
  RingUrl?: string;
  SendDigits?: string;
  SendOnPreanswer?: boolean;
  TimeLimit?: number;
}

/** `POST /v0.1/Call/` parameters. */
export interface CallParameters extends CallOptions {
  AsyncAMD?: boolean;
  AsyncAmdStatusCallback?: string;
  AsyncAmdStatusCallbackMethod?: "POST" | "GET";
  MachineDetection?: "Enable" | "DetectMessageEnd";
  MachineDetectionSilenceTimeout?: number;
  MachineDetectionSpeechEndThreshold?: number;
  MachineDetectionSpeechThreshold?: number;
  MachineDetectionTimeout?: number;
}

/** `POST /v0.1/BulkCall/` parameters. */
export interface BulkCallParameters extends CallOptions {
  Delimiter: string;
  ConfirmKey?: string;
  ConfirmSound?: string;
  RejectCauses?: string;
}

/** `POST /v0.1/GroupCall/` parameters. */
export interface GroupCallParameters extends BulkCallParameters {}

/** Common `Message`/`Success` response envelope. */
export interface EqivoResponse {
  readonly Message: string;
  readonly Success: boolean;
  readonly RequestUUID?: string;
  readonly RestApiServer?: string;
  readonly Members?: readonly string[];
  readonly RecordFile?: string;
  readonly SchedHangupId?: string;
  readonly SchedPlayId?: string;
  readonly List?: Readonly<Record<string, unknown>>;
}

/** Response of `POST /v0.1/BulkCall/` (one request UUID per called number). */
export interface BulkCallResponse {
  readonly Message: string;
  readonly Success: boolean;
  readonly RequestUUID: readonly string[];
  readonly RestApiServer: string;
}

/** `POST /v0.1/ConferenceList/` filters. */
export interface ConferenceListParameters {
  CallUUIDFilter?: string;
  DeafFilter?: boolean;
  MemberFilter?: string;
  MutedFilter?: boolean;
}

/** `POST /v0.1/ConferenceListMembers/` filters. */
export interface ConferenceListMembersParameters extends ConferenceListParameters {
  ConferenceName: string;
}

/** `POST /v0.1/ConferenceRecordStart/` parameters. */
export interface ConferenceRecordStartParameters {
  ConferenceName: string;
  FileFormat?: "wav" | "mp3";
  FileName?: string;
  FilePath?: string;
}

/** `POST /v0.1/Play/` parameters. */
export interface PlayParameters {
  CallUUID: string;
  Sounds: string;
  Legs?: "aleg" | "bleg" | "both";
  Length?: number;
  Loop?: boolean;
  Mix?: boolean;
}

/** `POST /v0.1/RecordStart/` parameters. */
export interface RecordStartParameters {
  CallUUID: string;
  FileFormat?: "wav" | "mp3";
  FileName?: string;
  FilePath?: string;
  TimeLimit?: number;
}

/** `POST /v0.1/SchedulePlay/` parameters. */
export interface SchedulePlayParameters extends PlayParameters {
  Time: number;
}

/** `POST /v0.1/SoundTouch/` parameters. */
export interface SoundTouchParameters {
  CallUUID: string;
  AudioDirection?: "in" | "out";
  Pitch?: number;
  PitchOctaves?: number;
  PitchSemiTones?: number;
  Rate?: number;
  Tempo?: number;
}

const DEFAULT_BASE_URL = "https://api.eqivo.com";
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodeForm(fields: FormFields): URLSearchParams {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    body.set(key, String(value));
  }
  return body;
}

/**
 * Typed client for the Eqivo telephony API.
 *
 * @example
 * const client = new EqivoClient({ auth: { username: "user", password: "secret" } });
 * const result = await client.call({ From: "15551234567", To: "15557654321", Gateways: "user/", AnswerUrl: "https://example.com/answer/" });
 */
export class EqivoClient {
  readonly baseUrl: string;
  private readonly auth: ClientOptions["auth"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.auth = options.auth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** `POST /v0.1/BulkCall/` — initiates multiple concurrent outbound calls. */
  async bulkCall(params: BulkCallParameters, options: RequestOptions = {}): Promise<BulkCallResponse> {
    return this.request<BulkCallResponse>("/v0.1/BulkCall/", params, options);
  }

  /** `POST /v0.1/Call/` — initiates an outbound call. */
  async call(params: CallParameters, options: RequestOptions = {}): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/Call/", params, options);
  }

  /** `POST /v0.1/CancelScheduledHangup/` — cancels a scheduled hangup for a call. */
  async cancelScheduledHangup(
    params: { SchedHangupId: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/CancelScheduledHangup/", params, options);
  }

  /** `POST /v0.1/CancelScheduledPlay/` — cancels a scheduled playback request. */
  async cancelScheduledPlay(
    params: { SchedPlayId: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/CancelScheduledPlay/", params, options);
  }

  /** `POST /v0.1/ConferenceDeaf/` — blocks audio to one or more conference members. */
  async conferenceDeaf(
    params: { ConferenceName: string; MemberID: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceDeaf/", params, options);
  }

  /** `POST /v0.1/ConferenceHangup/` — kicks conference members without a sound. */
  async conferenceHangup(
    params: { ConferenceName: string; MemberID: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceHangup/", params, options);
  }

  /** `POST /v0.1/ConferenceKick/` — kicks one or more conference members. */
  async conferenceKick(
    params: { ConferenceName: string; MemberID: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceKick/", params, options);
  }

  /** `POST /v0.1/ConferenceList/` — returns a list of all established conferences. */
  async conferenceList(
    params: ConferenceListParameters = {},
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceList/", params, options);
  }

  /** `POST /v0.1/ConferenceListMembers/` — retrieves the member list for a conference. */
  async conferenceListMembers(
    params: ConferenceListMembersParameters,
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceListMembers/", params, options);
  }

  /** `POST /v0.1/ConferenceMute/` — blocks audio from one or more conference members. */
  async conferenceMute(
    params: { ConferenceName: string; MemberID: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceMute/", params, options);
  }

  /** `POST /v0.1/ConferencePlay/` — plays media to conference members. */
  async conferencePlay(
    params: { ConferenceName: string; FilePath: string; MemberID: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferencePlay/", params, options);
  }

  /** `POST /v0.1/ConferenceRecordStart/` — initiates a conference recording. */
  async conferenceRecordStart(
    params: ConferenceRecordStartParameters,
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceRecordStart/", params, options);
  }

  /** `POST /v0.1/ConferenceRecordStop/` — stops a conference recording. */
  async conferenceRecordStop(
    params: { ConferenceName: string; RecordFile: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceRecordStop/", params, options);
  }

  /** `POST /v0.1/ConferenceSpeak/` — plays synthesized speech into a conference. */
  async conferenceSpeak(
    params: { ConferenceName: string; MemberID: string; Text: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceSpeak/", params, options);
  }

  /** `POST /v0.1/ConferenceUndeaf/` — restores audio to conference members. */
  async conferenceUndeaf(
    params: { ConferenceName: string; MemberID: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceUndeaf/", params, options);
  }

  /** `POST /v0.1/ConferenceUnmute/` — restores audio from conference members. */
  async conferenceUnmute(
    params: { ConferenceName: string; MemberID: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ConferenceUnmute/", params, options);
  }

  /** `POST /v0.1/GroupCall/` — initiates multiple racing outbound calls. */
  async groupCall(params: GroupCallParameters, options: RequestOptions = {}): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/GroupCall/", params, options);
  }

  /** `POST /v0.1/HangupAllCalls/` — hangs up all established calls. */
  async hangupAllCalls(options: RequestOptions = {}): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/HangupAllCalls/", {}, options);
  }

  /** `POST /v0.1/HangupCall/` — hangs up a specific call. */
  async hangupCall(
    params: { CallUUID?: string; RequestUUID?: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/HangupCall/", params, options);
  }

  /** `POST /v0.1/Play/` — plays media into a live call. */
  async play(params: PlayParameters, options: RequestOptions = {}): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/Play/", params, options);
  }

  /** `POST /v0.1/PlayStop/` — interrupts media playback on a given call. */
  async playStop(params: { CallUUID: string }, options: RequestOptions = {}): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/PlayStop/", params, options);
  }

  /** `POST /v0.1/RecordStart/` — initiates recording of a given call. */
  async recordStart(
    params: RecordStartParameters,
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/RecordStart/", params, options);
  }

  /** `POST /v0.1/RecordStop/` — stops the recording of a given call. */
  async recordStop(
    params: { CallUUID: string; RecordFile: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/RecordStop/", params, options);
  }

  /** `POST /v0.1/ScheduleHangup/` — schedules a hangup for a specific call. */
  async scheduleHangup(
    params: { CallUUID: string; Time: number },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/ScheduleHangup/", params, options);
  }

  /** `POST /v0.1/SchedulePlay/` — schedules media playback for a specific call. */
  async schedulePlay(
    params: SchedulePlayParameters,
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/SchedulePlay/", params, options);
  }

  /** `POST /v0.1/SendDigits/` — emits DTMF tones to a call. */
  async sendDigits(
    params: { CallUUID: string; Digits: string; Leg?: "aleg" | "bleg" | "both" },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/SendDigits/", params, options);
  }

  /** `POST /v0.1/SoundTouch/` — applies SoundTouch effects to a live call. */
  async soundTouch(
    params: SoundTouchParameters,
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/SoundTouch/", params, options);
  }

  /** `POST /v0.1/SoundTouchStop/` — removes SoundTouch effects from a call. */
  async soundTouchStop(
    params: { CallUUID: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/SoundTouchStop/", params, options);
  }

  /** `POST /v0.1/TransferCall/` — replaces the RestXML flow of a live call. */
  async transferCall(
    params: { CallUUID: string; Url: string },
    options: RequestOptions = {}
  ): Promise<EqivoResponse> {
    return this.request<EqivoResponse>("/v0.1/TransferCall/", params, options);
  }

  private async request<T>(path: string, fields: FormFields, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path);
    const body = encodeForm(fields).toString();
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
        if (this.auth) {
          headers.set(
            "Authorization",
            `Basic ${btoa(`${this.auth.username}:${this.auth.password}`)}`
          );
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/x-www-form-urlencoded");

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: POST ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new EqivoClient(options)`. */
export function createClient(options: ClientOptions = {}): EqivoClient {
  return new EqivoClient(options);
}
