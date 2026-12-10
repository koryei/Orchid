/**
 * Zero-dependency TypeScript SDK for the Vonage (Nexmo) SMS API
 * (`apisguru-apis-nexmo.com-sms-1.2.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. The API accepts form-encoded submissions and answers with
 * either JSON or XML depending on the `format` path parameter.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/{format}", operationId: "send-an-sms" },
];

/** Response format accepted as the `{format}` path parameter. */
export type SmsFormat = "json" | "xml";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a form-encoded request parameter. */
export type FormValue = string | number | boolean | undefined;

/** Request body of `POST /{format}` (`NewMessage` in the OpenAPI document). */
export interface NewMessage {
  /** Advanced: identifies separate accounts for billing purposes. */
  "account-ref"?: string;
  /** Your API key (8 characters). Defaults to the client option. */
  api_key?: string;
  /** Your API secret (6-32 characters). Required unless `sig` is provided. */
  api_secret?: string;
  /** Advanced: hex encoded binary data, requires `type: "binary"`. */
  body?: string;
  /** Advanced: delivery receipt webhook endpoint, max 100 characters. */
  callback?: string;
  /** Advanced: your own reference of up to 100 characters. */
  "client-ref"?: string;
  /** Advanced: regulatory content identifier. */
  "content-id"?: string;
  /** Advanced: regulatory entity identifier. */
  "entity-id"?: string;
  /** The name or number the message is sent from. */
  from: string;
  /** Advanced: Data Coding Scheme value of the message. */
  "message-class"?: 0 | 1 | 2 | 3;
  /** Advanced: GSM protocol identifier. */
  "protocol-id"?: number;
  /** Hash of the request parameters, a timestamp and the signature secret. */
  sig?: string;
  /** Advanced: request a delivery receipt (default `true`). */
  "status-report-req"?: boolean;
  /** The body of the message being sent. */
  text?: string;
  /** The number the message is sent to, in E.164 format. */
  to: string;
  /** Advanced: delivery attempt duration in milliseconds. */
  ttl?: number;
  /** Advanced: format of the message body. */
  type?: "text" | "binary" | "unicode";
  /** Advanced: custom hex encoded User Data Header. */
  udh?: string;
}

/** One message entry of a successful submission. */
export interface Message {
  "account-ref"?: string;
  "client-ref"?: string;
  "message-id"?: string;
  "message-price"?: string;
  network?: string;
  "remaining-balance"?: string;
  status?: string;
  to?: string;
}

/** One error entry of a rejected submission. */
export interface ErrorMessage {
  "error-text"?: string;
  status?: string;
}

/** JSON success payload (`SMS` in the OpenAPI document). */
export interface Sms {
  "message-count"?: string;
  messages?: Message[];
}

/** JSON error payload (`Error` in the OpenAPI document). */
export interface SmsError {
  "message-count"?: string;
  messages?: ErrorMessage[];
}

/** XML success payload (`SMSXml`), kept as text because the SDK ships no XML parser. */
export interface SmsXml {
  xml: string;
}

/** XML error payload (`ErrorXml`), kept as text because the SDK ships no XML parser. */
export interface SmsErrorXml {
  xml: string;
}

/** Delivery receipt pushed to your webhook endpoint. */
export interface DeliveryReceipt {
  "api-key"?: string;
  "client-ref"?: string;
  "err-code"?: string;
  "message-timestamp"?: string;
  messageId?: string;
  msisdn?: string;
  "network-code"?: string;
  nonce?: string;
  price?: string;
  scts?: string;
  sig?: string;
  status?: string;
  timestamp?: string;
  to?: string;
}

/** Inbound message pushed to your webhook endpoint. */
export interface InboundMessage {
  "api-key"?: string;
  concat?: string;
  "concat-part"?: string;
  "concat-ref"?: string;
  "concat-total"?: string;
  data?: string;
  keyword?: string;
  "message-timestamp"?: string;
  messageId?: string;
  msisdn?: string;
  nonce?: string;
  text?: string;
  timestamp?: string;
  to?: string;
  type?: string;
  udh?: string;
}

/** Normalized result of `POST /{format}`. */
export interface SendSmsResult {
  /** HTTP status code of the response. */
  readonly status: number;
  /** `Content-Type` returned by the server (may be empty). */
  readonly contentType: string;
  /** Format requested through the path parameter. */
  readonly format: SmsFormat;
  /** Number of messages declared by the response. */
  readonly messageCount: number;
  /** Successfully submitted messages (JSON responses only). */
  readonly messages: readonly Message[];
  /** Per-message errors (JSON responses only). */
  readonly errors: readonly ErrorMessage[];
  /** Raw XML payload when the server answered with XML. */
  readonly xml: string | undefined;
  /** Unparsed response body. */
  readonly raw: string;
}

/** Constructor options for {@link SmsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default API key sent with every message. */
  apiKey?: string;
  /** Default API secret sent with every message. */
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
export interface SendSmsOptions {
  /** Response format, defaults to `json`. */
  format?: SmsFormat;
  /** Caller cancellation signal. */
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

const DEFAULT_BASE_URL = "https://rest.nexmo.com/sms";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RECIPIENT_PATTERN = /^\d{7,15}$/;
const MESSAGE_TYPES = new Set<string>(["text", "binary", "unicode"]);
const MAX_TTL = 604_800_000;
const MIN_TTL = 20_000;

/** Narrow an arbitrary string to a supported response format. */
export function normalizeFormat(value: string): SmsFormat {
  const lowered = value.trim().toLowerCase();
  if (lowered === "json" || lowered === "xml") {
    return lowered;
  }
  throw new Error(`Unsupported response format: ${value}`);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function toFormValue(value: FormValue): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  return String(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isErrorMessage(value: unknown): value is ErrorMessage {
  return typeof value === "object" && value !== null && "error-text" in value;
}

function isMessage(value: unknown): value is Message {
  return typeof value === "object" && value !== null;
}

function readXmlCount(xml: string): number {
  const match = /count="(\d+)"/.exec(xml);
  const value = Number(match?.[1]);
  return Number.isFinite(value) ? value : 0;
}

function parseErrorBody(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function parseResult(response: Response, format: SmsFormat, raw: string): SendSmsResult {
  const contentType = response.headers.get("Content-Type") ?? "";
  const trimmed = raw.trim();
  const looksXml = format === "xml" || contentType.includes("xml") || trimmed.startsWith("<");
  if (looksXml) {
    return {
      status: response.status,
      contentType,
      format,
      messageCount: readXmlCount(trimmed),
      messages: [],
      errors: [],
      xml: trimmed,
      raw,
    };
  }
  if (trimmed.length === 0) {
    return {
      status: response.status,
      contentType,
      format,
      messageCount: 0,
      messages: [],
      errors: [],
      xml: undefined,
      raw,
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new ApiError("Malformed JSON response", response.status, trimmed);
  }
  const record = (
    typeof parsed === "object" && parsed !== null ? parsed : {}
  ) as { "message-count"?: string; messages?: unknown[] };
  const entries = Array.isArray(record.messages) ? record.messages : [];
  const messages: Message[] = [];
  const errors: ErrorMessage[] = [];
  for (const entry of entries) {
    if (isErrorMessage(entry)) {
      errors.push(entry);
    } else if (isMessage(entry)) {
      messages.push(entry);
    }
  }
  const declared = Number(record["message-count"]);
  const messageCount =
    Number.isFinite(declared) && declared > 0 ? declared : messages.length + errors.length;
  return { status: response.status, contentType, format, messageCount, messages, errors, xml: undefined, raw };
}

/**
 * Typed client for the Vonage SMS API.
 *
 * @example
 * const client = new SmsClient({ apiKey: "abcd1234", apiSecret: "secret" });
 * const result = await client.sendSms({ from: "AcmeInc", to: "447700900000", text: "Hi" });
 */
export class SmsClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiSecret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build the submission URL for a response format. */
  buildUrl(format: SmsFormat = "json"): URL {
    const normalized = normalizeFormat(format);
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}/${encodeURIComponent(normalized)}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** `POST /{format}` - send an outbound SMS from your Vonage account. */
  async sendSms(message: NewMessage, options: SendSmsOptions = {}): Promise<SendSmsResult> {
    const format = normalizeFormat(options.format ?? "json");
    const form = this.buildForm(message);
    return this.execute(format, form, options);
  }

  private buildForm(message: NewMessage): URLSearchParams {
    const apiKey = message.api_key ?? this.apiKey;
    const apiSecret = message.api_secret ?? this.apiSecret;
    if (!apiKey) {
      throw new Error("api_key is required (pass it in the message or the client options)");
    }
    if (apiKey.length !== 8) {
      throw new Error("api_key must be exactly 8 characters");
    }
    if (!message.from) {
      throw new Error("from is required");
    }
    if (!RECIPIENT_PATTERN.test(message.to)) {
      throw new Error(`to must be an E.164 number of 7 to 15 digits, got: ${message.to}`);
    }
    if (!apiSecret && !message.sig) {
      throw new Error("api_secret or sig is required");
    }
    if (apiSecret !== undefined && (apiSecret.length < 6 || apiSecret.length > 32)) {
      throw new Error("api_secret must be between 6 and 32 characters");
    }
    if (message.sig !== undefined && (message.sig.length < 16 || message.sig.length > 60)) {
      throw new Error("sig must be between 16 and 60 characters");
    }
    if (message.ttl !== undefined && (message.ttl < MIN_TTL || message.ttl > MAX_TTL)) {
      throw new Error(`ttl must be between ${MIN_TTL} and ${MAX_TTL} milliseconds`);
    }
    if (message.type !== undefined && !MESSAGE_TYPES.has(message.type)) {
      throw new Error(`Unsupported message type: ${message.type}`);
    }
    if (message.callback !== undefined) {
      const callback = new URL(message.callback);
      if (callback.protocol !== "https:" && callback.protocol !== "http:") {
        throw new Error(`Unsupported callback protocol: ${callback.protocol}`);
      }
      if (message.callback.length > 100) {
        throw new Error("callback must be at most 100 characters");
      }
    }

    const fields: Record<string, FormValue> = {
      ...message,
      api_key: apiKey,
      api_secret: apiSecret,
    };
    const form = new URLSearchParams();
    for (const [key, value] of Object.entries(fields)) {
      const encoded = toFormValue(value);
      if (encoded !== undefined) {
        form.set(key, encoded);
      }
    }
    return form;
  }

  private async execute(
    format: SmsFormat,
    form: URLSearchParams,
    options: SendSmsOptions
  ): Promise<SendSmsResult> {
    const url = this.buildUrl(format);
    const body = form.toString();
    let attempt = 0;
    while (attempt <= this.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", format === "xml" ? "text/xml" : "application/json");
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });
        const raw = await response.text();
        if (response.ok) {
          return parseResult(response, format, raw);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          attempt += 1;
          await sleep(delay);
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for POST /{format}`,
          response.status,
          parseErrorBody(raw)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        const delay = this.baseDelayMs * (attempt + 1);
        attempt += 1;
        await sleep(delay);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error("Request failed: POST /{format}");
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SmsClient(options)`. */
export function createClient(options: ClientOptions = {}): SmsClient {
  return new SmsClient(options);
}
