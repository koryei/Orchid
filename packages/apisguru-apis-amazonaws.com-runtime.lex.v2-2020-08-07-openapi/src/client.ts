/**
 * Zero-dependency TypeScript SDK for the Amazon Lex Runtime V2 API (2020-08-07).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a REST call against the regional
 * `runtime-v2-lex.{region}.amazonaws.com` endpoint; AWS Signature Version 4
 * authorization is supplied by the caller through {@link LexRuntimeV2ClientConfig.headers}.
 */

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

/** Configuration for {@link LexRuntimeV2Client}. */
export interface LexRuntimeV2ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class LexRuntimeV2ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "LexRuntimeV2ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://runtime-v2-lex.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** The identifier of a bot (10 alphanumeric characters). */
export type BotIdentifier = string;
/** The alias identifier in use for a bot. */
export type BotAliasIdentifier = string;
/** The locale where a session is in use. */
export type LocaleId = string;
/** The identifier of a session ([0-9a-zA-Z._:-]+, 2-100 characters). */
export type SessionId = string;
/** A non-empty string. */
export type NonEmptyString = string;
/** A map of string keys to string values. */
export type StringMap = Record<string, string>;
/** Base64-encoded binary stream. */
export type BlobStream = string;

/** The next action that Amazon Lex V2 should take. */
export type DialogActionType =
  | "Close"
  | "ConfirmIntent"
  | "Delegate"
  | "ElicitIntent"
  | "ElicitSlot"
  | "None";

/** Style used when eliciting a slot value. */
export type StyleType = "Default" | "SpellByLetter" | "SpellByWord";

/** State of an intent. */
export type IntentState =
  | "Failed"
  | "Fulfilled"
  | "InProgress"
  | "ReadyForFulfillment"
  | "Waiting"
  | "FulfillmentInProgress";

/** Confirmation state of an intent. */
export type ConfirmationState = "Confirmed" | "Denied" | "None";

/** Content type of a message returned to the user. */
export type MessageContentType = "CustomPayload" | "ImageResponseCard" | "PlainText" | "SSML";

/** Overall sentiment of a user's response. */
export type SentimentType = "MIXED" | "NEGATIVE" | "NEUTRAL" | "POSITIVE";

/** Shape of a slot value. */
export type Shape = "Scalar" | "List" | "Composite";

/** A sub slot to elicit inside a composite slot. */
export interface ElicitSubSlot {
  name: NonEmptyString;
  subSlotToElicit?: ElicitSubSlot;
}

/** The next action Amazon Lex V2 should take in the conversation. */
export interface DialogAction {
  type: DialogActionType;
  slotToElicit?: NonEmptyString;
  slotElicitationStyle?: StyleType;
  subSlotToElicit?: ElicitSubSlot;
}

/** The value of a slot. */
export interface Value {
  originalValue?: NonEmptyString;
  interpretedValue: NonEmptyString;
  resolvedValues?: NonEmptyString[];
}

/** A value Amazon Lex V2 uses to fulfill an intent. */
export interface Slot {
  value?: Value;
  values?: Slot[];
  subSlots?: Record<string, Slot>;
}

/** The active intent Amazon Lex V2 is processing. */
export interface Intent {
  name: NonEmptyString;
  slots?: Record<string, Slot>;
  state?: IntentState;
  confirmationState?: ConfirmationState;
}

/** Time a context stays active, in seconds or turns. */
export interface ActiveContextTimeToLive {
  timeToLiveInSeconds: number;
  turnsToLive: number;
}

/** A context active in a session. */
export interface ActiveContext {
  name: string;
  timeToLive: ActiveContextTimeToLive;
  contextAttributes: Record<string, string>;
}

/** A hint phrase for a slot. */
export interface RuntimeHintValue {
  phrase: string;
}

/** Runtime hints for one slot. */
export interface RuntimeHintDetails {
  runtimeHintValues?: RuntimeHintValue[];
  subSlotHints?: Record<string, RuntimeHintDetails>;
}

/** Runtime hints for a request. */
export interface RuntimeHints {
  slotHints?: Record<string, Record<string, RuntimeHintDetails>>;
}

/** The state of the user's session with Amazon Lex V2. */
export interface SessionState {
  dialogAction?: DialogAction;
  intent?: Intent;
  activeContexts?: ActiveContext[];
  sessionAttributes?: StringMap;
  originatingRequestId?: NonEmptyString;
  runtimeHints?: RuntimeHints;
}

/** A button displayed on a response card. */
export interface Button {
  text: string;
  value: string;
}

/** A response card shown to the user by a messaging platform. */
export interface ImageResponseCard {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  buttons?: Button[];
}

/** A message returned to the user. */
export interface Message {
  content?: string;
  contentType: MessageContentType;
  imageResponseCard?: ImageResponseCard;
}

/** A score expressing confidence in an interpretation. */
export interface ConfidenceScore {
  score?: number;
}

/** Individual sentiment scores for an utterance. */
export interface SentimentScore {
  positive?: number;
  negative?: number;
  neutral?: number;
  mixed?: number;
}

/** Sentiment expressed in a user's response. */
export interface SentimentResponse {
  sentiment?: SentimentType;
  sentimentScore?: SentimentScore;
}

/** An intent Amazon Lex V2 determined might satisfy the user's utterance. */
export interface Interpretation {
  nluConfidence?: ConfidenceScore;
  sentimentResponse?: SentimentResponse;
  intent?: Intent;
}

/** The bot member that processes the request. */
export interface RecognizedBotMember {
  botId: BotIdentifier;
  botName?: string;
}

/** Response of DeleteSession. */
export interface DeleteSessionResponse extends JsonObject {
  botId?: BotIdentifier;
  botAliasId?: BotAliasIdentifier;
  localeId?: LocaleId;
  sessionId?: SessionId;
}

/** Response of GetSession. */
export interface GetSessionResponse extends JsonObject {
  sessionId?: NonEmptyString;
  messages?: Message[];
  interpretations?: Interpretation[];
  sessionState?: SessionState;
}

/** Response of PutSession. */
export interface PutSessionResponse extends JsonObject {
  audioStream?: BlobStream;
}

/** Response of RecognizeText. */
export interface RecognizeTextResponse extends JsonObject {
  messages?: Message[];
  sessionState?: SessionState;
  interpretations?: Interpretation[];
  requestAttributes?: StringMap;
  sessionId?: SessionId;
  recognizedBotMember?: RecognizedBotMember;
}

/** Response of RecognizeUtterance. */
export interface RecognizeUtteranceResponse extends JsonObject {
  audioStream?: BlobStream;
}

/** Path parameters shared by every session operation. */
export interface SessionPathParams {
  botId: BotIdentifier;
  botAliasId: BotAliasIdentifier;
  localeId: LocaleId;
  sessionId: SessionId;
}

/** Parameters of PutSession. */
export interface PutSessionParams extends SessionPathParams {
  sessionState: SessionState;
  messages?: Message[];
  requestAttributes?: StringMap;
  responseContentType?: string;
}

/** Parameters of RecognizeText. */
export interface RecognizeTextParams extends SessionPathParams {
  text: string;
  sessionState?: SessionState;
  requestAttributes?: StringMap;
}

/** Parameters of RecognizeUtterance. */
export interface RecognizeUtteranceParams extends SessionPathParams {
  contentType: string;
  inputStream?: BlobStream;
  sessionStateHeader?: string;
  requestAttributesHeader?: string;
  responseContentType?: string;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "DeleteSession",
  "GetSession",
  "PutSession",
  "RecognizeText",
  "RecognizeUtterance",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** OpenAPI path template shared by every session operation. */
export const SESSION_PATH_TEMPLATE =
  "/bots/{botId}/botAliases/{botAliasId}/botLocales/{localeId}/sessions/{sessionId}";

const UTTERANCE_PATH = `${SESSION_PATH_TEMPLATE}/utterance#Content-Type`;

/** Every (method, path) pair exposed by this SDK, with its OpenAPI path template. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "DELETE", path: SESSION_PATH_TEMPLATE, operationId: "DeleteSession" },
  { method: "GET", path: SESSION_PATH_TEMPLATE, operationId: "GetSession" },
  { method: "POST", path: SESSION_PATH_TEMPLATE, operationId: "PutSession" },
  { method: "POST", path: `${SESSION_PATH_TEMPLATE}/text`, operationId: "RecognizeText" },
  { method: "POST", path: UTTERANCE_PATH, operationId: "RecognizeUtterance" },
];

/**
 * Characters that stay literal in a path segment: RFC 3986 unreserved plus the
 * `pchar` sub-delims that appear in Lex identifiers (`.`, `:`, `-`, `_`, `~`).
 */
const PATH_SAFE = /[A-Za-z0-9\-._~!$&'()*+,;=:@]/;

/** Percent-encodes one path parameter, rejecting traversal and separator smuggling. */
export function encodePathSegment(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  let out = "";
  for (const char of raw) {
    out += PATH_SAFE.test(char) ? char : encodeURIComponent(char);
  }
  return out;
}

/** Rejects header values containing CR or LF (header injection guard). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Renders `pathTemplate`, substituting `{param}` placeholders from `pathParams`. */
export function expandPath(
  pathTemplate: string,
  pathParams: Record<string, string | number> = {}
): string {
  const expanded = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathSegment(value);
  });
  return expanded.replace(/#/g, "%23");
}

/** Appends defined query parameters to `path`, dropping `undefined` values. */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {}
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  return path.includes("?") ? `${path}&${qs}` : `${path}?${qs}`;
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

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

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const message = record["message"] ?? record["Message"];
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return undefined;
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
 * Client for the Amazon Lex Runtime V2 API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in {@link LexRuntimeV2Client.request} so each endpoint method
 * stays a thin, typed wrapper.
 */
export class LexRuntimeV2Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: LexRuntimeV2ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://runtime-v2-lex.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Issues one HTTP request against Lex Runtime V2, retrying transient failures. */
  async request<T>(
    method: string,
    pathTemplate: string,
    options: {
      pathParams?: Record<string, string | number>;
      query?: Record<string, string | number | boolean | undefined>;
      headers?: Record<string, string>;
      body?: unknown;
      request?: RequestOptions;
    } = {}
  ): Promise<T> {
    const path = appendQuery(expandPath(pathTemplate, options.pathParams), options.query);
    const url = this.buildUrl(path);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.request?.signal ?? this.signal;
    const headerEntries = { ...(options.headers ?? {}), ...(options.request?.headers ?? {}) };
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(headerEntries)) {
          headers.set(key, sanitizeHeaderValue(value));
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
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new LexRuntimeV2ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof LexRuntimeV2ApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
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

  /** Removes session information for a specified bot, alias and user ID. */
  deleteSession(params: SessionPathParams, request?: RequestOptions): Promise<DeleteSessionResponse> {
    return this.request<DeleteSessionResponse>("DELETE", SESSION_PATH_TEMPLATE, {
      pathParams: { ...params },
      request,
    });
  }

  /** Returns session information for a specified bot, alias and user. */
  getSession(params: SessionPathParams, request?: RequestOptions): Promise<GetSessionResponse> {
    return this.request<GetSessionResponse>("GET", SESSION_PATH_TEMPLATE, {
      pathParams: { ...params },
      request,
    });
  }

  /** Creates a new session or modifies an existing one with an Amazon Lex V2 bot. */
  putSession(params: PutSessionParams, request?: RequestOptions): Promise<PutSessionResponse> {
    const headers: Record<string, string> = {};
    if (params.responseContentType !== undefined) {
      headers["ResponseContentType"] = params.responseContentType;
    }
    const body: JsonObject = { sessionState: params.sessionState };
    if (params.messages !== undefined) {
      body["messages"] = params.messages;
    }
    if (params.requestAttributes !== undefined) {
      body["requestAttributes"] = params.requestAttributes;
    }
    return this.request<PutSessionResponse>("POST", SESSION_PATH_TEMPLATE, {
      pathParams: {
        botId: params.botId,
        botAliasId: params.botAliasId,
        localeId: params.localeId,
        sessionId: params.sessionId,
      },
      headers,
      body,
      request,
    });
  }

  /** Sends text user input to Amazon Lex V2 and returns the next message to convey. */
  recognizeText(
    params: RecognizeTextParams,
    request?: RequestOptions
  ): Promise<RecognizeTextResponse> {
    const body: JsonObject = { text: params.text };
    if (params.sessionState !== undefined) {
      body["sessionState"] = params.sessionState;
    }
    if (params.requestAttributes !== undefined) {
      body["requestAttributes"] = params.requestAttributes;
    }
    return this.request<RecognizeTextResponse>("POST", `${SESSION_PATH_TEMPLATE}/text`, {
      pathParams: {
        botId: params.botId,
        botAliasId: params.botAliasId,
        localeId: params.localeId,
        sessionId: params.sessionId,
      },
      body,
      request,
    });
  }

  /** Sends text or speech user input to Amazon Lex V2 and returns the next message. */
  recognizeUtterance(
    params: RecognizeUtteranceParams,
    request?: RequestOptions
  ): Promise<RecognizeUtteranceResponse> {
    const headers: Record<string, string> = { "Content-Type": params.contentType };
    if (params.sessionStateHeader !== undefined) {
      headers["x-amz-lex-session-state"] = params.sessionStateHeader;
    }
    if (params.requestAttributesHeader !== undefined) {
      headers["x-amz-lex-request-attributes"] = params.requestAttributesHeader;
    }
    if (params.responseContentType !== undefined) {
      headers["Response-Content-Type"] = params.responseContentType;
    }
    return this.request<RecognizeUtteranceResponse>("POST", UTTERANCE_PATH, {
      pathParams: {
        botId: params.botId,
        botAliasId: params.botAliasId,
        localeId: params.localeId,
        sessionId: params.sessionId,
      },
      headers,
      body: { inputStream: params.inputStream },
      request,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: LexRuntimeV2ClientConfig = {}): LexRuntimeV2Client {
  return new LexRuntimeV2Client(config);
}
