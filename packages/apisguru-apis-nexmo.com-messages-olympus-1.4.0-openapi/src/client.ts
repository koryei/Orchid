/**
 * Zero-dependency TypeScript SDK for the Vonage/Nexmo Messages API
 * (`apisguru-apis-nexmo.com-messages-olympus-1.4.0-openapi`).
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
  { method: "POST", path: "/", operationId: "SendMessage" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Messaging channels supported by the Messages API. */
export type Channel = "sms" | "mms" | "whatsapp" | "messenger" | "viber_service";

/** Message content types supported by the Messages API. */
export type MessageType =
  | "text"
  | "image"
  | "audio"
  | "video"
  | "file"
  | "vcard"
  | "location"
  | "template"
  | "custom"
  | "reply"
  | "order"
  | "unsupported";

/** A media attachment (image, audio, video, file or vCard). */
export interface MediaObject {
  /** Publicly accessible URL of the attachment. */
  url: string;
  /** Optional caption shown alongside the attachment. */
  caption?: string;
}

/** Video attachment, which additionally supports thumbnails and metadata. */
export interface VideoObject extends MediaObject {
  /** URL of a thumbnail preview image. */
  thumb_url?: string;
  /** Duration of the video in seconds. */
  duration?: string;
  /** Size of the video file in MB. */
  file_size?: string;
}

/** File attachment, optionally carrying the original file name. */
export interface FileObject extends MediaObject {
  /** Name and extension of the file. */
  name?: string;
}

/** Geographic location content. */
export interface LocationObject {
  /** Latitude of the location. */
  lat: number;
  /** Longitude of the location. */
  long: number;
  /** Display name of the location. */
  name?: string;
  /** Human readable address, shown when `name` is present. */
  address?: string;
}

/** WhatsApp template reference. */
export interface TemplateObject {
  /** Namespaced template name, e.g. `namespace:template`. */
  name: string;
  /** Positional template parameters (`{{1}}`, `{{2}}`, ...). */
  parameters?: readonly string[];
}

/** Interactive reply option. */
export interface ReplyObject {
  id: string;
  title: string;
  description?: string;
}

/** One line item of a WhatsApp order. */
export interface OrderItem {
  product_retailer_id?: string;
  quantity?: string;
  item_price?: string;
  currency?: string;
}

/** WhatsApp order content. */
export interface OrderObject {
  catalog_id: string;
  product_items: readonly OrderItem[];
}

/** WhatsApp-specific options. */
export interface WhatsappOptions {
  /** BCP 47 language of the template. */
  locale?: string;
  /** Template language resolution policy. */
  policy?: "deterministic";
}

/** Messenger-specific options. */
export interface MessengerOptions {
  /** Messaging type mapped onto Facebook's `messaging_type`. */
  category?: "response" | "update" | "message_tag";
  /** Message tag, mandatory when `category` is `message_tag`. */
  tag?: string;
}

/** Viber Service Messages options. */
export interface ViberOptions {
  category?: "transaction" | "promotion";
  /** Time-to-live in seconds (30 - 259200). */
  ttl?: number;
  type?: string;
  /** Optional action button. */
  action?: { text?: string; url?: string };
  /** Duration of the video in seconds. */
  duration?: string;
  /** Size of the video in MB. */
  file_size?: string;
}

/** SMS-specific options. */
export interface SmsOptions {
  encoding_type?: number;
  content_id?: string;
  entity_id?: string;
}

/** Request body of `POST /` (SendMessage). */
export interface SendMessageParams {
  /** Sender number or ID. */
  from: string;
  /** Recipient number or ID. */
  to: string;
  channel: Channel;
  message_type: MessageType;
  /** Client reference of up to 100 characters, echoed in every status. */
  client_ref?: string;
  text?: string;
  image?: MediaObject;
  audio?: MediaObject;
  video?: VideoObject;
  file?: FileObject;
  vcard?: MediaObject;
  location?: LocationObject;
  template?: TemplateObject;
  custom?: Record<string, unknown>;
  reply?: ReplyObject;
  order?: OrderObject;
  whatsapp?: WhatsappOptions;
  messenger?: MessengerOptions;
  viber_service?: ViberOptions;
  sms?: SmsOptions;
}

/** 202 response body of `POST /`. */
export interface SendMessageResponse {
  /** UUID of the accepted message. */
  message_uuid: string;
}

/** One invalid request parameter reported by the API. */
export interface InvalidParameter {
  name?: string;
  reason?: string;
}

/** Error body returned for 401 / 402 / 422 / 429 / 500 responses. */
export interface ApiErrorBody {
  type: string;
  title: string;
  detail: string;
  instance: string;
  invalid_parameters?: readonly InvalidParameter[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth/JWT bearer token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** API key used for HTTP basic authentication. */
  apiKey?: string;
  /** API secret used for HTTP basic authentication. */
  apiSecret?: string;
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

const DEFAULT_BASE_URL = "https://api.nexmo.com/v1/messages";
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

function basicAuth(apiKey: string, apiSecret: string): string {
  const raw = `${apiKey}:${apiSecret}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

function assertNonEmpty(value: unknown, field: string): void {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required field: ${field}`);
  }
}

/**
 * Typed client for the Messages API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const { message_uuid } = await client.sendMessage({
 *   from: "447700900001",
 *   to: "447700900000",
 *   channel: "sms",
 *   message_type: "text",
 *   text: "Hello from Orchid",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (options.accessToken !== undefined) {
      this.authorization = `Bearer ${options.accessToken}`;
    } else if (options.apiKey !== undefined && options.apiSecret !== undefined) {
      this.authorization = basicAuth(options.apiKey, options.apiSecret);
    } else {
      this.authorization = undefined;
    }
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** `POST /` (SendMessage) — send a message on any supported channel. */
  async sendMessage(
    params: SendMessageParams,
    options: RequestOptions = {}
  ): Promise<SendMessageResponse> {
    assertNonEmpty(params.from, "from");
    assertNonEmpty(params.to, "to");
    assertNonEmpty(params.channel, "channel");
    assertNonEmpty(params.message_type, "message_type");
    return this.request<SendMessageResponse>("POST", "/", params, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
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
        headers.set("Content-Type", "application/json");
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
