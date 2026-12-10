/**
 * Zero-dependency TypeScript SDK for the ElevenLabs API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController, FormData.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type Json = Record<string, unknown>;

export type Currency = "usd" | "eur";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "incomplete"
  | "incomplete_expired"
  | "past_due"
  | "canceled"
  | "unpaid"
  | "free";

export interface VoiceSettings {
  stability: number;
  similarity_boost: number;
}

export interface LanguageModel {
  iso_code: string;
  display_name: string;
}

export interface TtsModel {
  model_id: string;
  display_name: string;
  supported_language: LanguageModel[];
}

export interface Invoice {
  amount_due_cents: number;
  next_payment_attempt_unix: number;
}

export interface Subscription {
  tier: string;
  character_count: number;
  character_limit: number;
  can_extend_character_limit: boolean;
  allowed_to_extend_character_limit: boolean;
  next_character_count_reset_unix: number;
  voice_limit: number;
  professional_voice_limit: number;
  can_extend_voice_limit: boolean;
  can_use_instant_voice_cloning: boolean;
  can_use_professional_voice_cloning: boolean;
  available_models: TtsModel[];
  can_use_delayed_payment_methods: boolean;
  currency: Currency;
  status: SubscriptionStatus;
}

export interface ExtendedSubscription extends Subscription {
  next_invoice: Invoice;
}

export interface UserResponse {
  subscription: Subscription;
  is_new_user: boolean;
  xi_api_key: string;
}

export interface SampleResponse {
  sample_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  hash: string;
}

export interface RecordingResponse {
  recording_id: string;
  mime_type: string;
  size_bytes: number;
  upload_date_unix: number;
  transcription: string;
}

export interface VerificationAttempt {
  text: string;
  date_unix: number;
  accepted: boolean;
  similarity: number;
  levenshtein_distance: number;
  recording: RecordingResponse;
}

export interface FineTuning {
  model_id: string;
  is_allowed_to_fine_tune: boolean;
  fine_tuning_requested: boolean;
  finetuning_state: "not_started" | "is_fine_tuning" | "fine_tuned";
  verification_attempts: VerificationAttempt[];
  verification_failures: string[];
  verification_attempts_count: number;
  slice_ids: string[];
}

export interface Voice {
  voice_id: string;
  name: string;
  samples: SampleResponse[];
  category: string;
  fine_tuning: FineTuning;
  labels: Record<string, string>;
  description: string;
  preview_url: string;
  available_for_tiers: string[];
  settings: VoiceSettings;
}

export interface Feedback {
  thumbs_up: boolean;
  feedback: string;
  emotions: boolean;
  inaccurate_clone: boolean;
  glitches: boolean;
  audio_quality: boolean;
  other: boolean;
  review_status?: string;
}

export interface HistoryItem {
  history_item_id: string;
  request_id: string;
  voice_id: string;
  voice_name: string;
  text: string;
  date_unix: number;
  character_count_change_from: number;
  character_count_change_to: number;
  content_type: string;
  state: "created" | "deleted" | "processing";
  settings: Json;
  feedback: Feedback;
}

export interface GetHistoryResponse {
  history: HistoryItem[];
}

export interface GetVoicesResponse {
  voices: Voice[];
}

export interface AddVoiceResponse {
  voice_id: string;
}

export interface AddVoiceRequest {
  name: string;
  files: Blob[];
  description?: string;
  labels?: string;
}

export interface EditVoiceRequest {
  name: string;
  files?: Blob[];
  description?: string;
  labels?: string;
}

export interface TextToSpeechRequest {
  text: string;
  voice_settings?: VoiceSettings;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/history", operationId: "Get_generated_items_v1_history_get" },
  { method: "POST", path: "/v1/history/delete", operationId: "Delete_history_items_v1_history_delete_post" },
  { method: "POST", path: "/v1/history/download", operationId: "Download_history_items_v1_history_download_post" },
  { method: "DELETE", path: "/v1/history/{history_item_id}", operationId: "Delete_history_item_v1_history__history_item_id__delete" },
  { method: "GET", path: "/v1/history/{history_item_id}/audio", operationId: "Get_audio_from_history_item_v1_history__history_item_id__audio_get" },
  { method: "POST", path: "/v1/text-to-speech/{voice_id}", operationId: "Text_to_speech_v1_text_to_speech__voice_id__post" },
  { method: "POST", path: "/v1/text-to-speech/{voice_id}/stream", operationId: "Text_to_speech_v1_text_to_speech__voice_id__stream_post" },
  { method: "GET", path: "/v1/user", operationId: "Get_user_info_v1_user_get" },
  { method: "GET", path: "/v1/user/subscription", operationId: "Get_user_subscription_info_v1_user_subscription_get" },
  { method: "GET", path: "/v1/voices", operationId: "Get_voices_v1_voices_get" },
  { method: "POST", path: "/v1/voices/add", operationId: "Add_voice_v1_voices_add_post" },
  { method: "GET", path: "/v1/voices/settings/default", operationId: "Get_default_voice_settings__v1_voices_settings_default_get" },
  { method: "DELETE", path: "/v1/voices/{voice_id}", operationId: "Delete_voice_v1_voices__voice_id__delete" },
  { method: "GET", path: "/v1/voices/{voice_id}", operationId: "Get_voice_v1_voices__voice_id__get" },
  { method: "POST", path: "/v1/voices/{voice_id}/edit", operationId: "Edit_voice_v1_voices__voice_id__edit_post" },
  { method: "DELETE", path: "/v1/voices/{voice_id}/samples/{sample_id}", operationId: "Delete_sample_v1_voices__voice_id__samples__sample_id__delete" },
  { method: "GET", path: "/v1/voices/{voice_id}/samples/{sample_id}/audio", operationId: "Get_audio_from_sample_v1_voices__voice_id__samples__sample_id__audio_get" },
  { method: "GET", path: "/v1/voices/{voice_id}/settings", operationId: "Get_voice_settings_v1_voices__voice_id__settings_get" },
  { method: "POST", path: "/v1/voices/{voice_id}/settings/edit", operationId: "Edit_voice_settings_v1_voices__voice_id__settings_edit_post" },
];

const DEFAULT_BASE_URL = "https://api.elevenlabs.io";

const PATH_TOKEN = /\{([^}]+)\}/g;

function fillPath(path: string, params?: Record<string, string>): string {
  let out = path;
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      out = out.replace(new RegExp(`\\{${key}\\}`, "g"), encodeURIComponent(value));
    }
  }
  if (PATH_TOKEN.test(out)) {
    PATH_TOKEN.lastIndex = 0;
    throw new Error(`Unresolved path parameters in ${path}`);
  }
  PATH_TOKEN.lastIndex = 0;
  return out;
}

export function buildUrl(
  baseUrl: string,
  path: string,
  pathParams?: Record<string, string>,
  query?: Record<string, string | number | boolean | undefined>,
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const rel = fillPath(path, pathParams);
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = rel.startsWith("/") ? rel : `/${rel}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface SendOptions {
  method: string;
  path: string;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  form?: FormData;
  raw?: boolean;
  signal?: AbortSignal;
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export class ElevenLabsClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send<T>(options: SendOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, options.path, options.pathParams, options.query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey) {
        headers.set("xi-api-key", sanitizeHeaderValue(this.apiKey));
      }
      let body: BodyInit | undefined;
      if (options.form) {
        body = options.form;
      } else if (options.body !== undefined) {
        headers.set("content-type", "application/json");
        body = JSON.stringify(options.body);
      }

      const controller = new AbortController();
      const abort = (): void => controller.abort();
      if (options.signal) {
        options.signal.addEventListener("abort", abort, { once: true });
      }
      const timer = setTimeout(abort, this.timeoutMs);
      try {
        const init: RequestInit = { method: options.method, headers, signal: controller.signal };
        if (body !== undefined) init.body = body;
        const response = await this.fetchFn(url, init);

        if (response.ok) {
          if (options.raw) {
            return (await response.arrayBuffer()) as unknown as T;
          }
          const text = await response.text();
          if (text.length === 0) return undefined as unknown as T;
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError(response.status, text);
          }
        }

        const raw = await response.text();
        let parsed: unknown = raw;
        try {
          parsed = raw.length > 0 ? JSON.parse(raw) : undefined;
        } catch {
          parsed = raw;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(response.status, parsed);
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
        options.signal?.removeEventListener("abort", abort);
      }
    }
    throw lastError;
  }

  private static voiceForm(input: {
    name: string;
    files?: Blob[];
    description?: string;
    labels?: string;
  }): FormData {
    const form = new FormData();
    form.set("name", input.name);
    for (const file of input.files ?? []) {
      form.append("files", file);
    }
    if (input.description !== undefined) form.set("description", input.description);
    if (input.labels !== undefined) form.set("labels", input.labels);
    return form;
  }

  /** GET /v1/history */
  getHistory(): Promise<GetHistoryResponse> {
    return this.send<GetHistoryResponse>({ method: "GET", path: "/v1/history" });
  }

  /** POST /v1/history/delete */
  deleteHistoryItems(body: { history_item_ids: string[] }): Promise<Json> {
    return this.send<Json>({ method: "POST", path: "/v1/history/delete", body });
  }

  /** POST /v1/history/download */
  downloadHistoryItems(body: { history_item_ids: string[] }): Promise<ArrayBuffer> {
    return this.send<ArrayBuffer>({ method: "POST", path: "/v1/history/download", body, raw: true });
  }

  /** DELETE /v1/history/{history_item_id} */
  deleteHistoryItem(historyItemId: string): Promise<Json> {
    return this.send<Json>({
      method: "DELETE",
      path: "/v1/history/{history_item_id}",
      pathParams: { history_item_id: historyItemId },
    });
  }

  /** GET /v1/history/{history_item_id}/audio */
  getHistoryAudio(historyItemId: string): Promise<ArrayBuffer> {
    return this.send<ArrayBuffer>({
      method: "GET",
      path: "/v1/history/{history_item_id}/audio",
      pathParams: { history_item_id: historyItemId },
      raw: true,
    });
  }

  /** POST /v1/text-to-speech/{voice_id} */
  textToSpeech(voiceId: string, body: TextToSpeechRequest): Promise<ArrayBuffer> {
    return this.send<ArrayBuffer>({
      method: "POST",
      path: "/v1/text-to-speech/{voice_id}",
      pathParams: { voice_id: voiceId },
      body,
      raw: true,
    });
  }

  /** POST /v1/text-to-speech/{voice_id}/stream */
  textToSpeechStream(voiceId: string, body: TextToSpeechRequest): Promise<ArrayBuffer> {
    return this.send<ArrayBuffer>({
      method: "POST",
      path: "/v1/text-to-speech/{voice_id}/stream",
      pathParams: { voice_id: voiceId },
      body,
      raw: true,
    });
  }

  /** GET /v1/user */
  getUser(): Promise<UserResponse> {
    return this.send<UserResponse>({ method: "GET", path: "/v1/user" });
  }

  /** GET /v1/user/subscription */
  getUserSubscription(): Promise<ExtendedSubscription> {
    return this.send<ExtendedSubscription>({ method: "GET", path: "/v1/user/subscription" });
  }

  /** GET /v1/voices */
  getVoices(): Promise<GetVoicesResponse> {
    return this.send<GetVoicesResponse>({ method: "GET", path: "/v1/voices" });
  }

  /** POST /v1/voices/add */
  addVoice(input: AddVoiceRequest): Promise<AddVoiceResponse> {
    return this.send<AddVoiceResponse>({
      method: "POST",
      path: "/v1/voices/add",
      form: ElevenLabsClient.voiceForm(input),
    });
  }

  /** GET /v1/voices/settings/default */
  getDefaultVoiceSettings(): Promise<VoiceSettings> {
    return this.send<VoiceSettings>({ method: "GET", path: "/v1/voices/settings/default" });
  }

  /** DELETE /v1/voices/{voice_id} */
  deleteVoice(voiceId: string): Promise<Json> {
    return this.send<Json>({
      method: "DELETE",
      path: "/v1/voices/{voice_id}",
      pathParams: { voice_id: voiceId },
    });
  }

  /** GET /v1/voices/{voice_id} */
  getVoice(voiceId: string, query: { with_settings?: boolean } = {}): Promise<Voice> {
    return this.send<Voice>({
      method: "GET",
      path: "/v1/voices/{voice_id}",
      pathParams: { voice_id: voiceId },
      query: { with_settings: query.with_settings },
    });
  }

  /** POST /v1/voices/{voice_id}/edit */
  editVoice(voiceId: string, input: EditVoiceRequest): Promise<Json> {
    return this.send<Json>({
      method: "POST",
      path: "/v1/voices/{voice_id}/edit",
      pathParams: { voice_id: voiceId },
      form: ElevenLabsClient.voiceForm(input),
    });
  }

  /** DELETE /v1/voices/{voice_id}/samples/{sample_id} */
  deleteSample(voiceId: string, sampleId: string): Promise<Json> {
    return this.send<Json>({
      method: "DELETE",
      path: "/v1/voices/{voice_id}/samples/{sample_id}",
      pathParams: { voice_id: voiceId, sample_id: sampleId },
    });
  }

  /** GET /v1/voices/{voice_id}/samples/{sample_id}/audio */
  getSampleAudio(voiceId: string, sampleId: string): Promise<ArrayBuffer> {
    return this.send<ArrayBuffer>({
      method: "GET",
      path: "/v1/voices/{voice_id}/samples/{sample_id}/audio",
      pathParams: { voice_id: voiceId, sample_id: sampleId },
      raw: true,
    });
  }

  /** GET /v1/voices/{voice_id}/settings */
  getVoiceSettings(voiceId: string): Promise<VoiceSettings> {
    return this.send<VoiceSettings>({
      method: "GET",
      path: "/v1/voices/{voice_id}/settings",
      pathParams: { voice_id: voiceId },
    });
  }

  /** POST /v1/voices/{voice_id}/settings/edit */
  editVoiceSettings(voiceId: string, settings: VoiceSettings): Promise<Json> {
    return this.send<Json>({
      method: "POST",
      path: "/v1/voices/{voice_id}/settings/edit",
      pathParams: { voice_id: voiceId },
      body: settings,
    });
  }
}

export function createClient(options: ClientOptions = {}): ElevenLabsClient {
  return new ElevenLabsClient(options);
}
