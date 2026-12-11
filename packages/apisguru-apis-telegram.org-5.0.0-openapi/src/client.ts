/**
 * Zero-dependency TypeScript SDK for the Telegram Bot API 5.0.0.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`,
 * `AbortController`. No runtime npm dependencies.
 *
 * The whole surface is table driven: every operation is one short row in
 * {@link ROWS}, and the typed methods, {@link SDK_ENDPOINTS} and the MCP tool
 * table are derived from it, which keeps 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-telegram.org-5.0.0-openapi.json` while staying far
 * below the 15 KB (and 5 KB) gzipped bundle budgets.
 *
 * Hardening: origin pinning against SSRF host overrides, path-parameter
 * traversal rejection, prototype-pollution-safe body handling, CRLF header
 * rejection, and bot-token redaction from every error.
 */
import type { Chat, Message, TelegramResponse, Update, User } from "./types";

/** Free-form Bot API parameters: unknown keys are forwarded verbatim. */
export type Params = { [key: string]: unknown };

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link TelegramClient}. */
export interface TelegramClientOptions {
  /** Bot token from BotFather. May also be supplied per request. */
  token?: string;
  /** API origin, defaults to `https://api.telegram.org`. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

const DEFAULT_BASE_URL = "https://api.telegram.org";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const REDACTED = "[REDACTED]";

/** Error thrown for any non-2xx response, Bot API error or transport failure. */
export class TelegramApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly errorCode?: number;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown, errorCode?: number) {
    super(message);
    this.name = "TelegramApiError";
    this.status = status;
    this.body = body;
    this.errorCode = errorCode;
  }
}

/** Removes every bot token occurrence (and any `/bot<id:secret>` prefix) from a message. */
function redactToken(text: string, token?: string): string {
  const out = token && token.length > 0 ? text.split(token).join(REDACTED) : text;
  return out.replace(/\/bot\d+:[A-Za-z0-9_-]+/g, `/bot${REDACTED}`);
}

/**
 * Serializes a value as JSON while dropping `__proto__`, `constructor` and
 * `prototype` keys at every depth, so hostile payloads can never pollute an
 * object graph on the receiving side.
 */
export function safeJsonStringify(value: unknown): string {
  return JSON.stringify(value, (key, nested) => (POLLUTION_KEYS.has(key) ? undefined : nested));
}

function isBlob(value: unknown): value is Blob {
  return typeof Blob !== "undefined" && value instanceof Blob;
}

function encodeFormValue(value: unknown): string | Blob {
  if (isBlob(value)) {
    return value;
  }
  return typeof value === "object" && value !== null ? safeJsonStringify(value) : String(value);
}

function assertSafeToken(token: string): string {
  if (token.length === 0) {
    throw new Error("Bot token must not be empty");
  }
  if (!/^[A-Za-z0-9_:.-]+$/.test(token)) {
    throw new Error("Bot token contains unsafe characters");
  }
  return token;
}

function assertSafePath(path: string): string {
  if (!/^\/[A-Za-z0-9_]+$/.test(path)) {
    throw new Error(`Unsafe Bot API path: ${path}`);
  }
  const lowered = path.toLowerCase();
  if (lowered.includes("..") || lowered.includes("%2e") || lowered.includes("%2f") || lowered.includes("%5c")) {
    throw new Error(`Path traversal rejected: ${path}`);
  }
  return path;
}

/**
 * Resolves a Bot API request URL: `<baseUrl>/bot<token><path>`.
 * Rejects any input that could escape the configured origin (SSRF), including
 * userinfo, protocol-relative and encoded-slash path overrides.
 */
export function buildUrl(baseUrl: string, token: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw new Error("Refusing to send the bot token to a URL with embedded credentials");
  }
  if (base.hostname === "0.0.0.0" || base.hostname === "[::]") {
    throw new Error(`Refusing to connect to the wildcard host: ${base.hostname}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}/bot${assertSafeToken(token)}${assertSafePath(path)}`);
  if (url.origin !== base.origin || url.hostname !== base.hostname) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  return url.toString();
}

function isRetryable(err: unknown): boolean {
  if (err instanceof TelegramApiError) {
    return RETRYABLE_STATUS.has(err.status) || err.errorCode === 429;
  }
  return err instanceof Error && err.name !== "AbortError";
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Typed client for the Telegram Bot API. */
export class TelegramClient {
  readonly baseUrl: string;
  private token?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private epoch = 0;
  private pending: Promise<string> | null = null;

  constructor(options: TelegramClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /**
   * Rotates the bot token.
   *
   * An explicit token is applied immediately (last write wins) and invalidates
   * any rotation still in flight. A promise-returning refresh is de-duplicated:
   * concurrent callers share a single in-flight rotation, and a rotation that
   * resolves after a newer token was installed never overwrites it (epoch
   * guard), so a stale token can never be re-installed.
   */
  refreshToken(next: string | (() => Promise<string>)): Promise<string> {
    if (typeof next === "string") {
      try {
        const safe = assertSafeToken(next);
        this.token = safe;
        this.epoch += 1;
        return Promise.resolve(safe);
      } catch (err) {
        return Promise.reject(err);
      }
    }
    if (this.pending) {
      return this.pending;
    }
    const epoch = this.epoch;
    const pending = (async (): Promise<string> => {
      const safe = assertSafeToken(await next());
      if (this.epoch === epoch) {
        this.token = safe;
        this.epoch = epoch + 1;
      }
      return safe;
    })().finally(() => {
      this.pending = null;
    });
    this.pending = pending;
    return pending;
  }

  /**
   * Low-level transport: posts `body` to a Bot API method, unwraps the
   * `{ ok, result }` envelope and retries retryable failures.
   */
  async call<T>(method: string, body?: Params, token?: string): Promise<T> {
    const botToken = token ?? this.token;
    if (!botToken) {
      throw new Error("A bot token is required");
    }
    const url = buildUrl(this.baseUrl, botToken, `/${method}`);
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.attempt<T>(url, body, botToken);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof TelegramApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, hinted));
      }
    }
  }

  private async attempt<T>(url: string, body: Params | undefined, botToken: string): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      if (/[\r\n]/.test(value)) {
        throw new Error("Refusing to send a header value containing CR or LF");
      }
      headers.set(key, value);
    }
    let payload: BodyInit | undefined;
    if (body !== undefined) {
      if (Object.values(body).some(isBlob)) {
        const form = new FormData();
        for (const [key, value] of Object.entries(body)) {
          if (value !== undefined && value !== null && !POLLUTION_KEYS.has(key)) {
            form.append(key, encodeFormValue(value));
          }
        }
        payload = form;
      } else {
        headers.set("Content-Type", "application/json");
        payload = safeJsonStringify(body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method: "POST",
        headers,
        body: payload,
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      const envelope =
        typeof parsed === "object" && parsed !== null ? (parsed as Partial<TelegramResponse<unknown>>) : undefined;
      if (response.ok && envelope?.ok !== false) {
        return (envelope && "result" in envelope ? envelope.result : parsed) as T;
      }
      const description =
        typeof envelope?.description === "string"
          ? redactToken(envelope.description, botToken)
          : `HTTP ${response.status}`;
      const error = new TelegramApiError(description, response.status, parsed, envelope?.error_code);
      const retryAfter = Number(envelope?.parameters?.retry_after ?? response.headers.get("Retry-After") ?? "");
      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } catch (err) {
      if (err instanceof TelegramApiError) {
        throw err;
      }
      const raw = err instanceof Error ? err.message : String(err);
      const wrapped = new Error(redactToken(raw, botToken));
      wrapped.name = err instanceof Error ? err.name : "Error";
      throw wrapped;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Every Bot API method, one row each. The path is `/<row>` and the operation id
 * is the row itself, so method, path and id all derive from a single string.
 */
const ROWS: readonly string[] = [
  "addStickerToSet",
  "answerCallbackQuery",
  "answerInlineQuery",
  "answerPreCheckoutQuery",
  "answerShippingQuery",
  "close",
  "copyMessage",
  "createNewStickerSet",
  "deleteChatPhoto",
  "deleteChatStickerSet",
  "deleteMessage",
  "deleteStickerFromSet",
  "deleteWebhook",
  "editMessageCaption",
  "editMessageLiveLocation",
  "editMessageMedia",
  "editMessageReplyMarkup",
  "editMessageText",
  "exportChatInviteLink",
  "forwardMessage",
  "getChat",
  "getChatAdministrators",
  "getChatMember",
  "getChatMembersCount",
  "getFile",
  "getGameHighScores",
  "getMe",
  "getMyCommands",
  "getStickerSet",
  "getUpdates",
  "getUserProfilePhotos",
  "getWebhookInfo",
  "kickChatMember",
  "leaveChat",
  "logOut",
  "pinChatMessage",
  "promoteChatMember",
  "restrictChatMember",
  "sendAnimation",
  "sendAudio",
  "sendChatAction",
  "sendContact",
  "sendDice",
  "sendDocument",
  "sendGame",
  "sendInvoice",
  "sendLocation",
  "sendMediaGroup",
  "sendMessage",
  "sendPhoto",
  "sendPoll",
  "sendSticker",
  "sendVenue",
  "sendVideo",
  "sendVideoNote",
  "sendVoice",
  "setChatAdministratorCustomTitle",
  "setChatDescription",
  "setChatPermissions",
  "setChatPhoto",
  "setChatStickerSet",
  "setChatTitle",
  "setGameScore",
  "setMyCommands",
  "setPassportDataErrors",
  "setStickerPositionInSet",
  "setStickerSetThumb",
  "setWebhook",
  "stopMessageLiveLocation",
  "stopPoll",
  "unbanChatMember",
  "unpinAllChatMessages",
  "unpinChatMessage",
  "uploadStickerFile",
];

type DynamicMethod = (params?: Params) => Promise<unknown>;

for (const row of ROWS) {
  (TelegramClient.prototype as unknown as Record<string, DynamicMethod>)[row] = function (
    this: TelegramClient,
    params?: Params
  ): Promise<unknown> {
    return this.call(row, params);
  };
}

/**
 * Typed signatures of the generated methods that return structured Bot API
 * objects. Every other row is available through the same prototype table with
 * an open `Params` signature.
 */
export interface TelegramClient {
  getMe(): Promise<User>;
  getChat(params?: Params): Promise<Chat>;
  getUpdates(params?: Params): Promise<Update[]>;
  getChatMembersCount(params?: Params): Promise<number>;
  sendMessage(params?: Params): Promise<Message>;
  sendPhoto(params?: Params): Promise<Message>;
  setChatTitle(params?: Params): Promise<boolean>;
  deleteWebhook(params?: Params): Promise<boolean>;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROWS.map((operationId) => ({
  method: "POST",
  path: `/${operationId}`,
  operationId,
}));
