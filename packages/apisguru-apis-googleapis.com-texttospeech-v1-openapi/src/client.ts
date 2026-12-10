/**
 * Zero-dependency TypeScript SDK for the Cloud Text-to-Speech API
 * (`apisguru-apis-googleapis.com-texttospeech-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/text:synthesize", operationId: "texttospeech.text.synthesize" },
  { method: "GET", path: "/v1/voices", operationId: "texttospeech.voices.list" },
  { method: "DELETE", path: "/v1/{name}", operationId: "texttospeech.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "texttospeech.projects.locations.operations.get" },
  {
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "texttospeech.projects.locations.operations.list",
  },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "texttospeech.operations.cancel" },
  {
    method: "POST",
    path: "/v1/{parent}:synthesizeLongAudio",
    operationId: "texttospeech.projects.locations.synthesizeLongAudio",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Audio encoding accepted by the synthesis API. */
export type AudioEncoding = "AUDIO_ENCODING_UNSPECIFIED" | "LINEAR16" | "MP3" | "OGG_OPUS" | "MULAW" | "ALAW";

/** Voice gender preference. */
export type SsmlVoiceGender = "SSML_VOICE_GENDER_UNSPECIFIED" | "MALE" | "FEMALE" | "NEUTRAL";

/** Description of audio data to be synthesized. */
export interface AudioConfig {
  readonly audioEncoding?: AudioEncoding;
  readonly effectsProfileId?: readonly string[];
  readonly pitch?: number;
  readonly sampleRateHertz?: number;
  readonly speakingRate?: number;
  readonly volumeGainDb?: number;
}

/** Contains text input to be synthesized. Either `text` or `ssml` must be supplied. */
export interface SynthesisInput {
  readonly ssml?: string;
  readonly text?: string;
}

/** Description of the custom voice to be synthesized. */
export interface CustomVoiceParams {
  readonly model?: string;
  readonly reportedUsage?: "REPORTED_USAGE_UNSPECIFIED" | "REALTIME" | "OFFLINE";
}

/** Description of which voice to use for a synthesis request. */
export interface VoiceSelectionParams {
  readonly customVoice?: CustomVoiceParams;
  readonly languageCode?: string;
  readonly name?: string;
  readonly ssmlGender?: SsmlVoiceGender;
}

/** Request body for `POST /v1/text:synthesize`. */
export interface SynthesizeSpeechRequest {
  readonly audioConfig?: AudioConfig;
  readonly input?: SynthesisInput;
  readonly voice?: VoiceSelectionParams;
}

/** Response body of `POST /v1/text:synthesize` (base64 audio). */
export interface SynthesizeSpeechResponse {
  readonly audioContent?: string;
}

/** Request body for `POST /v1/{parent}:synthesizeLongAudio`. */
export interface SynthesizeLongAudioRequest {
  readonly audioConfig?: AudioConfig;
  readonly input?: SynthesisInput;
  readonly outputGcsUri?: string;
  readonly voice?: VoiceSelectionParams;
}

/** Description of a voice supported by the TTS service. */
export interface Voice {
  readonly languageCodes?: readonly string[];
  readonly name?: string;
  readonly naturalSampleRateHertz?: number;
  readonly ssmlGender?: SsmlVoiceGender;
}

/** Response body of `GET /v1/voices`. */
export interface ListVoicesResponse {
  readonly voices?: readonly Voice[];
}

/** The `google.rpc.Status` error model. */
export interface Status {
  readonly code?: number;
  readonly details?: readonly Record<string, unknown>[];
  readonly message?: string;
}

/** A long-running operation resource. */
export interface Operation {
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly name?: string;
  readonly response?: Record<string, unknown>;
}

/** Response body of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse {
  readonly nextPageToken?: string;
  readonly operations?: readonly Operation[];
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** Request body for `POST /v1/{name}:cancel`. */
export interface CancelOperationRequest {
  readonly [key: string]: never;
}

/** Common Google API query parameters shared by every operation. */
export interface CommonParams {
  /** V1 error format. */
  xgafv?: "1" | "2";
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Parameters accepted by {@link TextToSpeechClient.listVoices}. */
export interface ListVoicesParams extends CommonParams {
  /** BCP-47 language tag filtering the returned voices. */
  languageCode?: string;
}

/** Parameters accepted by {@link TextToSpeechClient.listOperations}. */
export interface ListOperationsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link TextToSpeechClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://texttospeech.googleapis.com";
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

/** Expand `{placeholder}` segments of an OpenAPI path template safely. */
export function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment: string): string => {
        if (segment === "." || segment === "..") {
          throw new Error("Path traversal segment rejected");
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
}

function commonQuery(params: CommonParams, apiKey: string | undefined): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key ?? apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Cloud Text-to-Speech API.
 *
 * @example
 * const client = new TextToSpeechClient({ apiKey: process.env.API_KEY });
 * const voices = await client.listVoices({ languageCode: "en-US" });
 */
export class TextToSpeechClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v1/text:synthesize` — synthesize speech synchronously. */
  async synthesizeSpeech(
    body: SynthesizeSpeechRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SynthesizeSpeechResponse> {
    return this.request<SynthesizeSpeechResponse>(
      "POST",
      "/v1/text:synthesize",
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `GET /v1/voices` — list the voices supported for synthesis. */
  async listVoices(params: ListVoicesParams = {}, options: RequestOptions = {}): Promise<ListVoicesResponse> {
    const query = commonQuery(params, this.apiKey);
    query.languageCode = params.languageCode;
    return this.request<ListVoicesResponse>("GET", "/v1/voices", query, undefined, options);
  }

  /** `GET /v1/{name}` — get the latest state of a long-running operation. */
  async getOperation(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      expandPath("/v1/{name}", { name }),
      commonQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — list operations matching a filter. */
  async listOperations(
    name: string,
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    const query = commonQuery(params, this.apiKey);
    query.filter = params.filter;
    query.pageSize = params.pageSize;
    query.pageToken = params.pageToken;
    return this.request<ListOperationsResponse>(
      "GET",
      expandPath("/v1/{name}/operations", { name }),
      query,
      undefined,
      options
    );
  }

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      expandPath("/v1/{name}", { name }),
      commonQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      expandPath("/v1/{name}:cancel", { name }),
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{parent}:synthesizeLongAudio` — synthesize long form text asynchronously. */
  async synthesizeLongAudio(
    parent: string,
    body: SynthesizeLongAudioRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      expandPath("/v1/{parent}:synthesizeLongAudio", { parent }),
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new TextToSpeechClient(options)`. */
export function createClient(options: ClientOptions = {}): TextToSpeechClient {
  return new TextToSpeechClient(options);
}
