/**
 * Zero-dependency TypeScript SDK for the Vonage (Nexmo) Voice API v1.3.10.
 * Transport uses pure Web Standards only: fetch, URL, Headers and AbortController.
 */

/** Arbitrary JSON object shape used for OpenAPI payloads that are not fully modelled. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Phone (PSTN) endpoint used as the caller. */
export interface EndpointPhone extends JsonObject {
  number: string;
  type: string;
  dtmfAnswer?: string;
}

/** SIP endpoint details. */
export interface EndpointSip extends JsonObject {
  type: string;
  uri?: string;
}

/** Websocket endpoint details. */
export interface EndpointWebsocket extends JsonObject {
  type: string;
  "content-type": string;
  uri?: string;
  headers?: Record<string, string>;
}

/** VBC extension endpoint details. */
export interface EndpointVbc extends JsonObject {
  type: string;
  extension: string;
}

/** Any endpoint that can be dialled. */
export type CallEndpoint = EndpointPhone | EndpointSip | EndpointWebsocket | EndpointVbc | JsonObject;

/** A single call record returned by the API. */
export interface CallRecord extends JsonObject {
  uuid?: string;
  conversation_uuid?: string;
  status?: string;
  direction?: string;
  from?: { number?: string; type?: string };
  to?: { number?: string; type?: string };
  start_time?: string;
  end_time?: string;
  duration?: string;
  price?: string;
  rate?: string;
  network?: string;
}

/** Paged list of call records. */
export interface GetCallsResponse extends JsonObject {
  count?: number;
  page_size?: number;
  record_index?: number;
  _embedded?: { calls?: CallRecord[] };
  _links?: { self?: { href?: string } };
}

/** Query filters accepted by {@link VoiceClient.getCalls}. */
export interface GetCallsQuery {
  status?: string;
  date_start?: string;
  date_end?: string;
  page_size?: number;
  record_index?: number;
  order?: string;
  conversation_uuid?: string;
}

/**
 * Payload for creating an outbound call.
 * Supply either `ncco` or `answer_url` to control the call.
 */
export interface CreateCallRequest extends JsonObject {
  to: JsonObject[];
  from: JsonObject;
  ncco?: JsonObject[];
  answer_url?: string[];
  answer_method?: "GET" | "POST";
  event_url?: string[];
  event_method?: "GET" | "POST";
  machine_detection?: "continue" | "hangup";
  length_timer?: number;
  ringing_timer?: number;
  random_from_number?: boolean;
}

/** Response returned when a call is created. */
export interface CreateCallResponse extends JsonObject {
  uuid?: string;
  conversation_uuid?: string;
  status?: string;
  direction?: string;
}

/** Payload for modifying an in-progress call. */
export interface UpdateCallRequest extends JsonObject {
  action: "transfer" | "hangup" | "mute" | "unmute" | "earmuff" | "unearmuff";
  destination?: JsonObject;
}

/** Body for `PUT /{uuid}/dtmf`. */
export interface DTMFRequest extends JsonObject {
  digits?: string;
}

/** Body for `PUT /{uuid}/stream`. */
export interface StartStreamRequest extends JsonObject {
  stream_url: string[];
  level?: string;
  loop?: number;
}

/** Body for `PUT /{uuid}/talk`. */
export interface StartTalkRequest extends JsonObject {
  text: string;
  language?: string;
  style?: number;
  level?: string;
  loop?: number;
  premium?: boolean;
  voice_name?: string;
}

/** Generic action acknowledgement returned by control endpoints. */
export interface ActionResponse extends JsonObject {
  uuid?: string;
  message?: string;
}

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Full manifest of OpenAPI operations implemented by this SDK. */
export const SDK_ENDPOINTS: SdkEndpoint[] = [
  { method: "GET", path: "/", operationId: "getCalls" },
  { method: "POST", path: "/", operationId: "createCall" },
  { method: "GET", path: "/{uuid}", operationId: "getCall" },
  { method: "PUT", path: "/{uuid}", operationId: "updateCall" },
  { method: "PUT", path: "/{uuid}/dtmf", operationId: "startDTMF" },
  { method: "PUT", path: "/{uuid}/stream", operationId: "startStream" },
  { method: "DELETE", path: "/{uuid}/stream", operationId: "stopStream" },
  { method: "PUT", path: "/{uuid}/talk", operationId: "startTalk" },
  { method: "DELETE", path: "/{uuid}/talk", operationId: "stopTalk" },
];

/** Default API origin taken from the OpenAPI server definition. */
export const DEFAULT_BASE_URL = "https://api.nexmo.com/v1/calls";

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Extra headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Signal that aborts the underlying request. */
  signal?: AbortSignal;
}

/** Configuration for {@link VoiceClient}. */
export interface VoiceClientConfig {
  baseUrl?: string;
  token?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

/** Error thrown for non-successful HTTP responses and transport failures. */
export class VoiceError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VoiceError";
    this.status = status;
    this.body = body;
  }
}

/** Query parameter values accepted by the SDK. */
export type QueryValue = string | number | boolean | undefined;

interface SendOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  call?: CallOptions;
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new VoiceError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfter(value: string | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return fallbackMs;
}

function fillPath(template: string, params?: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params?.[name];
    if (value === undefined) {
      throw new VoiceError(`Missing path parameter: ${name}`, 0, undefined);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Client for the Vonage Voice API.
 * Every OpenAPI operation is exposed as a typed method.
 */
export class VoiceClient {
  private readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: VoiceClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.token = config.token;
    this.headers = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
  }

  /** Get details of your calls. `GET /` */
  async getCalls(query: GetCallsQuery = {}, call?: CallOptions): Promise<GetCallsResponse> {
    return this.send<GetCallsResponse>("GET", "/", {
      query: {
        status: query.status,
        date_start: query.date_start,
        date_end: query.date_end,
        page_size: query.page_size,
        record_index: query.record_index,
        order: query.order,
        conversation_uuid: query.conversation_uuid,
      },
      call,
    });
  }

  /** Create an outbound call. `POST /` */
  async createCall(request: CreateCallRequest, call?: CallOptions): Promise<CreateCallResponse> {
    return this.send<CreateCallResponse>("POST", "/", { body: request, call });
  }

  /** Get detail of a specific call. `GET /{uuid}` */
  async getCall(uuid: string, call?: CallOptions): Promise<CallRecord> {
    return this.send<CallRecord>("GET", "/{uuid}", { pathParams: { uuid }, call });
  }

  /** Modify an in progress call. `PUT /{uuid}` */
  async updateCall(uuid: string, request: UpdateCallRequest, call?: CallOptions): Promise<void> {
    await this.send<undefined>("PUT", "/{uuid}", { pathParams: { uuid }, body: request, call });
  }

  /** Play DTMF tones into a call. `PUT /{uuid}/dtmf` */
  async startDTMF(uuid: string, request: DTMFRequest, call?: CallOptions): Promise<ActionResponse> {
    return this.send<ActionResponse>("PUT", "/{uuid}/dtmf", { pathParams: { uuid }, body: request, call });
  }

  /** Play an audio file into a call. `PUT /{uuid}/stream` */
  async startStream(uuid: string, request: StartStreamRequest, call?: CallOptions): Promise<ActionResponse> {
    return this.send<ActionResponse>("PUT", "/{uuid}/stream", { pathParams: { uuid }, body: request, call });
  }

  /** Stop playing an audio file into a call. `DELETE /{uuid}/stream` */
  async stopStream(uuid: string, call?: CallOptions): Promise<ActionResponse> {
    return this.send<ActionResponse>("DELETE", "/{uuid}/stream", { pathParams: { uuid }, call });
  }

  /** Play text to speech into a call. `PUT /{uuid}/talk` */
  async startTalk(uuid: string, request: StartTalkRequest, call?: CallOptions): Promise<ActionResponse> {
    return this.send<ActionResponse>("PUT", "/{uuid}/talk", { pathParams: { uuid }, body: request, call });
  }

  /** Stop text to speech in a call. `DELETE /{uuid}/talk` */
  async stopTalk(uuid: string, call?: CallOptions): Promise<ActionResponse> {
    return this.send<ActionResponse>("DELETE", "/{uuid}/talk", { pathParams: { uuid }, call });
  }

  private buildUrl(template: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new VoiceError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const path = fillPath(template, pathParams);
    const joined = path === "/" ? basePath : `${basePath}${path.startsWith("/") ? path : `/${path}`}`;
    const url = new URL(`${base.origin}${joined}`);
    if (url.origin !== base.origin) {
      throw new VoiceError("URL origin mismatch (SSRF blocked)", 0, undefined);
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) continue;
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private buildHeaders(call?: CallOptions): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeader(name, value));
    }
    for (const [name, value] of Object.entries(call?.headers ?? {})) {
      headers.set(name, sanitizeHeader(name, value));
    }
    if (this.token) {
      headers.set("Authorization", sanitizeHeader("Authorization", `Bearer ${this.token}`));
    }
    return headers;
  }

  private async send<T>(method: string, template: string, options: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(template, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt++) {
      const headers = this.buildHeaders(options.call);
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = options.call?.signal ? undefined : new AbortController();
      const timer = controller ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
      const signal = options.call?.signal ?? controller?.signal;

      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body: payload, signal });
        if (timer !== undefined) clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new VoiceError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const backoff = this.baseDelayMs * (attempt + 1);
          await delay(parseRetryAfter(response.headers.get("Retry-After"), backoff));
          continue;
        }
        throw new VoiceError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (timer !== undefined) clearTimeout(timer);
        if (error instanceof VoiceError && error.status >= 400 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
  }
}
