/**
 * Zero-dependency TypeScript SDK for the Telegram Bot API 5.0.0.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-telegram.org-5.0.0-openapi.json`.
 *
 * Hardening (red-team round 1): origin pinning against SSRF host overrides,
 * path-parameter traversal rejection, prototype-pollution-safe body/JSON
 * handling, CRLF header rejection, and bot-token redaction from every error.
 */
import type {
  BotCommand,
  Chat,
  ChatId,
  ChatMember,
  ChatPermissions,
  FileInfo,
  GameHighScore,
  JsonObject,
  MaskPosition,
  Message,
  MessageEntity,
  MessageId,
  Poll,
  StickerSet,
  TelegramResponse,
  Update,
  User,
  UserProfilePhotos,
  WebhookInfo,
} from "./types";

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
  let out = text;
  if (token && token.length > 0) {
    out = out.split(token).join(REDACTED);
  }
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

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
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

function isBlob(value: unknown): value is Blob {
  return typeof Blob !== "undefined" && value instanceof Blob;
}

/**
 * Deep-clones `input`, dropping prototype-polluting keys at every depth.
 * Binary payloads (`Blob`) are passed through untouched so multipart uploads
 * keep working.
 */
function sanitize(value: unknown): unknown {
  if (isBlob(value)) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(sanitize);
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      if (POLLUTION_KEYS.has(key)) {
        continue;
      }
      Object.defineProperty(out, key, {
        value: sanitize(nested),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  }
  return value;
}

function encodeFormValue(value: unknown): string | Blob {
  if (isBlob(value)) {
    return value;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "object" && value !== null) {
    return safeJsonStringify(value);
  }
  return String(value);
}

function hasBlob(body: Params): boolean {
  return Object.values(body).some(isBlob);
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(err: unknown): boolean {
  if (err instanceof TelegramApiError) {
    return RETRYABLE_STATUS.has(err.status) || (err.errorCode !== undefined && err.errorCode === 429);
  }
  return err instanceof Error && err.name !== "AbortError";
}

interface RefreshState {
  epoch: number;
  pending: Promise<string> | null;
}

const refreshStates = new WeakMap<TelegramClient, RefreshState>();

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
  const safeToken = assertSafeToken(token);
  const safePath = assertSafePath(path);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}/bot${safeToken}${safePath}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (url.username || url.password || url.hostname !== base.hostname) {
    throw new Error("Resolved URL escaped the configured host");
  }
  return url.toString();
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

  constructor(options: TelegramClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    refreshStates.set(this, { epoch: 0, pending: null });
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
    const state = refreshStates.get(this) ?? { epoch: 0, pending: null };
    refreshStates.set(this, state);
    if (typeof next === "string") {
      try {
        const safe = assertSafeToken(next);
        this.token = safe;
        state.epoch += 1;
        return Promise.resolve(safe);
      } catch (err) {
        return Promise.reject(err);
      }
    }
    if (state.pending) {
      return state.pending;
    }
    const epoch = state.epoch;
    const resolve = async (): Promise<string> => {
      const safe = assertSafeToken(await next());
      if (state.epoch === epoch) {
        this.token = safe;
        state.epoch = epoch + 1;
      }
      return safe;
    };
    const pending = resolve().finally(() => {
      state.pending = null;
    });
    state.pending = pending;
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
    for (let attempt = 0; ; attempt++) {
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
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(url: string, body: Params | undefined, botToken: string): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    let payload: BodyInit | undefined;
    if (body !== undefined) {
      const clean = sanitize(body) as Params;
      if (hasBlob(clean)) {
        const form = new FormData();
        for (const [key, value] of Object.entries(clean)) {
          if (value !== undefined && value !== null) {
            form.append(key, encodeFormValue(value));
          }
        }
        payload = form;
      } else {
        headers.set("Content-Type", "application/json");
        payload = safeJsonStringify(clean);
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
      const text = await response.text();
      const parsed = parseBody(text);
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

  // ---- updates ------------------------------------------------------------

  /** `POST /getUpdates` - Receives incoming updates via long polling. */
  getUpdates(params?: { offset?: number; limit?: number; timeout?: number; allowed_updates?: string[] } & Params): Promise<Update[]> {
    return this.call<Update[]>("getUpdates", params);
  }

  /** `POST /setWebhook` - Specifies a webhook URL for updates. */
  setWebhook(params: { url: string; certificate?: Blob | string; max_connections?: number; allowed_updates?: string[]; drop_pending_updates?: boolean } & Params): Promise<boolean> {
    return this.call<boolean>("setWebhook", params);
  }

  /** `POST /deleteWebhook` - Removes the webhook integration. */
  deleteWebhook(params?: { drop_pending_updates?: boolean } & Params): Promise<boolean> {
    return this.call<boolean>("deleteWebhook", params);
  }

  /** `POST /getWebhookInfo` - Returns the current webhook status. */
  getWebhookInfo(): Promise<WebhookInfo> {
    return this.call<WebhookInfo>("getWebhookInfo");
  }

  // ---- bot basics ---------------------------------------------------------

  /** `POST /getMe` - Returns basic information about the bot. */
  getMe(): Promise<User> {
    return this.call<User>("getMe");
  }

  /** `POST /logOut` - Logs out from the cloud Bot API server. */
  logOut(): Promise<boolean> {
    return this.call<boolean>("logOut");
  }

  /** `POST /close` - Closes the bot instance before moving servers. */
  close(): Promise<boolean> {
    return this.call<boolean>("close");
  }

  /** `POST /getMyCommands` - Returns the bot's registered commands. */
  getMyCommands(): Promise<BotCommand[]> {
    return this.call<BotCommand[]>("getMyCommands");
  }

  /** `POST /setMyCommands` - Replaces the bot's registered commands. */
  setMyCommands(params: { commands: BotCommand[] } & Params): Promise<boolean> {
    return this.call<boolean>("setMyCommands", params);
  }

  // ---- sending messages ---------------------------------------------------

  /** `POST /sendMessage` - Sends a text message. */
  sendMessage(params: { chat_id: ChatId; text: string; parse_mode?: string; entities?: MessageEntity[]; reply_markup?: JsonObject } & Params): Promise<Message> {
    return this.call<Message>("sendMessage", params);
  }

  /** `POST /forwardMessage` - Forwards a message of any kind. */
  forwardMessage(params: { chat_id: ChatId; from_chat_id: ChatId; message_id: number } & Params): Promise<Message> {
    return this.call<Message>("forwardMessage", params);
  }

  /** `POST /copyMessage` - Copies a message without a link to the original. */
  copyMessage(params: { chat_id: ChatId; from_chat_id: ChatId; message_id: number } & Params): Promise<MessageId> {
    return this.call<MessageId>("copyMessage", params);
  }

  /** `POST /sendPhoto` - Sends a photo. */
  sendPhoto(params: { chat_id: ChatId; photo: Blob | string } & Params): Promise<Message> {
    return this.call<Message>("sendPhoto", params);
  }

  /** `POST /sendAudio` - Sends an audio file. */
  sendAudio(params: { chat_id: ChatId; audio: Blob | string } & Params): Promise<Message> {
    return this.call<Message>("sendAudio", params);
  }

  /** `POST /sendDocument` - Sends a general file. */
  sendDocument(params: { chat_id: ChatId; document: Blob | string } & Params): Promise<Message> {
    return this.call<Message>("sendDocument", params);
  }

  /** `POST /sendVideo` - Sends a video file. */
  sendVideo(params: { chat_id: ChatId; video: Blob | string } & Params): Promise<Message> {
    return this.call<Message>("sendVideo", params);
  }

  /** `POST /sendAnimation` - Sends an animation (GIF or silent MP4). */
  sendAnimation(params: { chat_id: ChatId; animation: Blob | string } & Params): Promise<Message> {
    return this.call<Message>("sendAnimation", params);
  }

  /** `POST /sendVoice` - Sends a voice message. */
  sendVoice(params: { chat_id: ChatId; voice: Blob | string } & Params): Promise<Message> {
    return this.call<Message>("sendVoice", params);
  }

  /** `POST /sendVideoNote` - Sends a rounded square video message. */
  sendVideoNote(params: { chat_id: ChatId; video_note: Blob | string } & Params): Promise<Message> {
    return this.call<Message>("sendVideoNote", params);
  }

  /** `POST /sendMediaGroup` - Sends an album of media items. */
  sendMediaGroup(params: { chat_id: ChatId; media: JsonObject[] } & Params): Promise<Message[]> {
    return this.call<Message[]>("sendMediaGroup", params);
  }

  /** `POST /sendLocation` - Sends a point on the map. */
  sendLocation(params: { chat_id: ChatId; latitude: number; longitude: number } & Params): Promise<Message> {
    return this.call<Message>("sendLocation", params);
  }

  /** `POST /sendVenue` - Sends information about a venue. */
  sendVenue(params: { chat_id: ChatId; latitude: number; longitude: number; title: string; address: string } & Params): Promise<Message> {
    return this.call<Message>("sendVenue", params);
  }

  /** `POST /sendContact` - Sends a phone contact. */
  sendContact(params: { chat_id: ChatId; phone_number: string; first_name: string } & Params): Promise<Message> {
    return this.call<Message>("sendContact", params);
  }

  /** `POST /sendPoll` - Sends a native poll. */
  sendPoll(params: { chat_id: ChatId; question: string; options: string[] } & Params): Promise<Message> {
    return this.call<Message>("sendPoll", params);
  }

  /** `POST /sendDice` - Sends an animated emoji with a random value. */
  sendDice(params: { chat_id: ChatId; emoji?: string } & Params): Promise<Message> {
    return this.call<Message>("sendDice", params);
  }

  /** `POST /sendChatAction` - Broadcasts a chat action such as typing. */
  sendChatAction(params: { chat_id: ChatId; action: string } & Params): Promise<boolean> {
    return this.call<boolean>("sendChatAction", params);
  }

  /** `POST /sendSticker` - Sends a static WEBP or animated TGS sticker. */
  sendSticker(params: { chat_id: ChatId; sticker: Blob | string } & Params): Promise<Message> {
    return this.call<Message>("sendSticker", params);
  }

  /** `POST /sendInvoice` - Sends a payment invoice. */
  sendInvoice(params: { chat_id: number; title: string; description: string; payload: string; provider_token: string; start_parameter: string; currency: string; prices: JsonObject[] } & Params): Promise<Message> {
    return this.call<Message>("sendInvoice", params);
  }

  /** `POST /sendGame` - Sends a game. */
  sendGame(params: { chat_id: number; game_short_name: string } & Params): Promise<Message> {
    return this.call<Message>("sendGame", params);
  }

  // ---- editing messages ---------------------------------------------------

  /** `POST /editMessageText` - Edits the text of a message. */
  editMessageText(params: { text: string } & Params): Promise<Message | boolean> {
    return this.call<Message | boolean>("editMessageText", params);
  }

  /** `POST /editMessageCaption` - Edits the caption of a message. */
  editMessageCaption(params?: Params): Promise<Message | boolean> {
    return this.call<Message | boolean>("editMessageCaption", params);
  }

  /** `POST /editMessageMedia` - Edits an animation, audio, document, photo or video. */
  editMessageMedia(params: { media: JsonObject } & Params): Promise<Message | boolean> {
    return this.call<Message | boolean>("editMessageMedia", params);
  }

  /** `POST /editMessageLiveLocation` - Edits a live location message. */
  editMessageLiveLocation(params: { latitude: number; longitude: number } & Params): Promise<Message | boolean> {
    return this.call<Message | boolean>("editMessageLiveLocation", params);
  }

  /** `POST /stopMessageLiveLocation` - Stops updating a live location message. */
  stopMessageLiveLocation(params?: Params): Promise<Message | boolean> {
    return this.call<Message | boolean>("stopMessageLiveLocation", params);
  }

  /** `POST /editMessageReplyMarkup` - Edits only the reply markup of a message. */
  editMessageReplyMarkup(params?: Params): Promise<Message | boolean> {
    return this.call<Message | boolean>("editMessageReplyMarkup", params);
  }

  // ---- answering queries --------------------------------------------------

  /** `POST /answerCallbackQuery` - Answers a callback query. */
  answerCallbackQuery(params: { callback_query_id: string } & Params): Promise<boolean> {
    return this.call<boolean>("answerCallbackQuery", params);
  }

  /** `POST /answerInlineQuery` - Answers an inline query. */
  answerInlineQuery(params: { inline_query_id: string; results: JsonObject[] } & Params): Promise<boolean> {
    return this.call<boolean>("answerInlineQuery", params);
  }

  /** `POST /answerShippingQuery` - Replies to a shipping query. */
  answerShippingQuery(params: { shipping_query_id: string; ok: boolean } & Params): Promise<boolean> {
    return this.call<boolean>("answerShippingQuery", params);
  }

  /** `POST /answerPreCheckoutQuery` - Replies to a pre-checkout query. */
  answerPreCheckoutQuery(params: { pre_checkout_query_id: string; ok: boolean } & Params): Promise<boolean> {
    return this.call<boolean>("answerPreCheckoutQuery", params);
  }

  // ---- chats --------------------------------------------------------------

  /** `POST /getChat` - Returns up-to-date chat information. */
  getChat(params: { chat_id: ChatId } & Params): Promise<Chat> {
    return this.call<Chat>("getChat", params);
  }

  /** `POST /getChatAdministrators` - Lists the administrators of a chat. */
  getChatAdministrators(params: { chat_id: ChatId } & Params): Promise<ChatMember[]> {
    return this.call<ChatMember[]>("getChatAdministrators", params);
  }

  /** `POST /getChatMember` - Returns information about a chat member. */
  getChatMember(params: { chat_id: ChatId; user_id: number } & Params): Promise<ChatMember> {
    return this.call<ChatMember>("getChatMember", params);
  }

  /** `POST /getChatMembersCount` - Returns the member count of a chat. */
  getChatMembersCount(params: { chat_id: ChatId } & Params): Promise<number> {
    return this.call<number>("getChatMembersCount", params);
  }

  /** `POST /leaveChat` - Leaves a group, supergroup or channel. */
  leaveChat(params: { chat_id: ChatId } & Params): Promise<boolean> {
    return this.call<boolean>("leaveChat", params);
  }

  /** `POST /setChatTitle` - Changes the title of a chat. */
  setChatTitle(params: { chat_id: ChatId; title: string } & Params): Promise<boolean> {
    return this.call<boolean>("setChatTitle", params);
  }

  /** `POST /setChatDescription` - Changes the description of a chat. */
  setChatDescription(params: { chat_id: ChatId; description?: string } & Params): Promise<boolean> {
    return this.call<boolean>("setChatDescription", params);
  }

  /** `POST /setChatPhoto` - Sets a new profile photo for a chat. */
  setChatPhoto(params: { chat_id: ChatId; photo: Blob | string } & Params): Promise<boolean> {
    return this.call<boolean>("setChatPhoto", params);
  }

  /** `POST /deleteChatPhoto` - Deletes the photo of a chat. */
  deleteChatPhoto(params: { chat_id: ChatId } & Params): Promise<boolean> {
    return this.call<boolean>("deleteChatPhoto", params);
  }

  /** `POST /setChatPermissions` - Sets default permissions for all members. */
  setChatPermissions(params: { chat_id: ChatId; permissions: ChatPermissions } & Params): Promise<boolean> {
    return this.call<boolean>("setChatPermissions", params);
  }

  /** `POST /exportChatInviteLink` - Generates a fresh invite link for a chat. */
  exportChatInviteLink(params: { chat_id: ChatId } & Params): Promise<string> {
    return this.call<string>("exportChatInviteLink", params);
  }

  /** `POST /setChatStickerSet` - Sets the group sticker set of a supergroup. */
  setChatStickerSet(params: { chat_id: ChatId; sticker_set_name: string } & Params): Promise<boolean> {
    return this.call<boolean>("setChatStickerSet", params);
  }

  /** `POST /deleteChatStickerSet` - Removes the group sticker set. */
  deleteChatStickerSet(params: { chat_id: ChatId } & Params): Promise<boolean> {
    return this.call<boolean>("deleteChatStickerSet", params);
  }

  /** `POST /pinChatMessage` - Pins a message in a chat. */
  pinChatMessage(params: { chat_id: ChatId; message_id: number } & Params): Promise<boolean> {
    return this.call<boolean>("pinChatMessage", params);
  }

  /** `POST /unpinChatMessage` - Unpins a message in a chat. */
  unpinChatMessage(params: { chat_id: ChatId; message_id: number } & Params): Promise<boolean> {
    return this.call<boolean>("unpinChatMessage", params);
  }

  /** `POST /unpinAllChatMessages` - Clears all pinned messages in a chat. */
  unpinAllChatMessages(params: { chat_id: ChatId } & Params): Promise<boolean> {
    return this.call<boolean>("unpinAllChatMessages", params);
  }

  /** `POST /kickChatMember` - Kicks a user from a chat. */
  kickChatMember(params: { chat_id: ChatId; user_id: number } & Params): Promise<boolean> {
    return this.call<boolean>("kickChatMember", params);
  }

  /** `POST /unbanChatMember` - Unbans a previously kicked user. */
  unbanChatMember(params: { chat_id: ChatId; user_id: number } & Params): Promise<boolean> {
    return this.call<boolean>("unbanChatMember", params);
  }

  /** `POST /restrictChatMember` - Restricts a user in a supergroup. */
  restrictChatMember(params: { chat_id: ChatId; user_id: number; permissions: ChatPermissions } & Params): Promise<boolean> {
    return this.call<boolean>("restrictChatMember", params);
  }

  /** `POST /promoteChatMember` - Promotes or demotes a chat member. */
  promoteChatMember(params: { chat_id: ChatId; user_id: number } & Params): Promise<boolean> {
    return this.call<boolean>("promoteChatMember", params);
  }

  /** `POST /setChatAdministratorCustomTitle` - Sets a custom admin title. */
  setChatAdministratorCustomTitle(params: { chat_id: ChatId; user_id: number; custom_title: string } & Params): Promise<boolean> {
    return this.call<boolean>("setChatAdministratorCustomTitle", params);
  }

  // ---- messages -----------------------------------------------------------

  /** `POST /deleteMessage` - Deletes a message. */
  deleteMessage(params: { chat_id: ChatId; message_id: number } & Params): Promise<boolean> {
    return this.call<boolean>("deleteMessage", params);
  }

  /** `POST /stopPoll` - Stops a poll sent by the bot. */
  stopPoll(params: { chat_id: ChatId; message_id: number } & Params): Promise<Poll> {
    return this.call<Poll>("stopPoll", params);
  }

  // ---- files, stickers, games ----------------------------------------------

  /** `POST /getFile` - Returns basic info about a file for downloading. */
  getFile(params: { file_id: string } & Params): Promise<FileInfo> {
    return this.call<FileInfo>("getFile", params);
  }

  /** `POST /getUserProfilePhotos` - Returns the profile photos of a user. */
  getUserProfilePhotos(params: { user_id: number } & Params): Promise<UserProfilePhotos> {
    return this.call<UserProfilePhotos>("getUserProfilePhotos", params);
  }

  /** `POST /getStickerSet` - Returns a sticker set. */
  getStickerSet(params: { name: string } & Params): Promise<StickerSet> {
    return this.call<StickerSet>("getStickerSet", params);
  }

  /** `POST /uploadStickerFile` - Uploads a PNG sticker for later use. */
  uploadStickerFile(params: { user_id: number; png_sticker: Blob | string } & Params): Promise<FileInfo> {
    return this.call<FileInfo>("uploadStickerFile", params);
  }

  /** `POST /createNewStickerSet` - Creates a sticker set owned by a user. */
  createNewStickerSet(params: { user_id: number; name: string; title: string; emojis: string } & Params): Promise<boolean> {
    return this.call<boolean>("createNewStickerSet", params);
  }

  /** `POST /addStickerToSet` - Adds a sticker to an existing set. */
  addStickerToSet(params: { user_id: number; name: string; emojis: string } & Params): Promise<boolean> {
    return this.call<boolean>("addStickerToSet", params);
  }

  /** `POST /setStickerPositionInSet` - Moves a sticker to a position in a set. */
  setStickerPositionInSet(params: { sticker: string; position: number } & Params): Promise<boolean> {
    return this.call<boolean>("setStickerPositionInSet", params);
  }

  /** `POST /deleteStickerFromSet` - Deletes a sticker from a set. */
  deleteStickerFromSet(params: { sticker: string } & Params): Promise<boolean> {
    return this.call<boolean>("deleteStickerFromSet", params);
  }

  /** `POST /setStickerSetThumb` - Sets the thumbnail of a sticker set. */
  setStickerSetThumb(params: { name: string; user_id: number; thumb?: Blob | string } & Params): Promise<boolean> {
    return this.call<boolean>("setStickerSetThumb", params);
  }

  /** `POST /getGameHighScores` - Returns a user's high score table data. */
  getGameHighScores(params: { user_id: number } & Params): Promise<GameHighScore[]> {
    return this.call<GameHighScore[]>("getGameHighScores", params);
  }

  /** `POST /setGameScore` - Sets the score of a user in a game. */
  setGameScore(params: { user_id: number; score: number } & Params): Promise<Message | boolean> {
    return this.call<Message | boolean>("setGameScore", params);
  }

  /** `POST /setPassportDataErrors` - Reports Telegram Passport element errors. */
  setPassportDataErrors(params: { user_id: number; errors: JsonObject[] } & Params): Promise<boolean> {
    return this.call<boolean>("setPassportDataErrors", params);
  }
}

/** Positional sticker mask helper re-exported for convenience. */
export type { MaskPosition };

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/addStickerToSet", operationId: "addStickerToSet" },
  { method: "POST", path: "/answerCallbackQuery", operationId: "answerCallbackQuery" },
  { method: "POST", path: "/answerInlineQuery", operationId: "answerInlineQuery" },
  { method: "POST", path: "/answerPreCheckoutQuery", operationId: "answerPreCheckoutQuery" },
  { method: "POST", path: "/answerShippingQuery", operationId: "answerShippingQuery" },
  { method: "POST", path: "/close", operationId: "close" },
  { method: "POST", path: "/copyMessage", operationId: "copyMessage" },
  { method: "POST", path: "/createNewStickerSet", operationId: "createNewStickerSet" },
  { method: "POST", path: "/deleteChatPhoto", operationId: "deleteChatPhoto" },
  { method: "POST", path: "/deleteChatStickerSet", operationId: "deleteChatStickerSet" },
  { method: "POST", path: "/deleteMessage", operationId: "deleteMessage" },
  { method: "POST", path: "/deleteStickerFromSet", operationId: "deleteStickerFromSet" },
  { method: "POST", path: "/deleteWebhook", operationId: "deleteWebhook" },
  { method: "POST", path: "/editMessageCaption", operationId: "editMessageCaption" },
  { method: "POST", path: "/editMessageLiveLocation", operationId: "editMessageLiveLocation" },
  { method: "POST", path: "/editMessageMedia", operationId: "editMessageMedia" },
  { method: "POST", path: "/editMessageReplyMarkup", operationId: "editMessageReplyMarkup" },
  { method: "POST", path: "/editMessageText", operationId: "editMessageText" },
  { method: "POST", path: "/exportChatInviteLink", operationId: "exportChatInviteLink" },
  { method: "POST", path: "/forwardMessage", operationId: "forwardMessage" },
  { method: "POST", path: "/getChat", operationId: "getChat" },
  { method: "POST", path: "/getChatAdministrators", operationId: "getChatAdministrators" },
  { method: "POST", path: "/getChatMember", operationId: "getChatMember" },
  { method: "POST", path: "/getChatMembersCount", operationId: "getChatMembersCount" },
  { method: "POST", path: "/getFile", operationId: "getFile" },
  { method: "POST", path: "/getGameHighScores", operationId: "getGameHighScores" },
  { method: "POST", path: "/getMe", operationId: "getMe" },
  { method: "POST", path: "/getMyCommands", operationId: "getMyCommands" },
  { method: "POST", path: "/getStickerSet", operationId: "getStickerSet" },
  { method: "POST", path: "/getUpdates", operationId: "getUpdates" },
  { method: "POST", path: "/getUserProfilePhotos", operationId: "getUserProfilePhotos" },
  { method: "POST", path: "/getWebhookInfo", operationId: "getWebhookInfo" },
  { method: "POST", path: "/kickChatMember", operationId: "kickChatMember" },
  { method: "POST", path: "/leaveChat", operationId: "leaveChat" },
  { method: "POST", path: "/logOut", operationId: "logOut" },
  { method: "POST", path: "/pinChatMessage", operationId: "pinChatMessage" },
  { method: "POST", path: "/promoteChatMember", operationId: "promoteChatMember" },
  { method: "POST", path: "/restrictChatMember", operationId: "restrictChatMember" },
  { method: "POST", path: "/sendAnimation", operationId: "sendAnimation" },
  { method: "POST", path: "/sendAudio", operationId: "sendAudio" },
  { method: "POST", path: "/sendChatAction", operationId: "sendChatAction" },
  { method: "POST", path: "/sendContact", operationId: "sendContact" },
  { method: "POST", path: "/sendDice", operationId: "sendDice" },
  { method: "POST", path: "/sendDocument", operationId: "sendDocument" },
  { method: "POST", path: "/sendGame", operationId: "sendGame" },
  { method: "POST", path: "/sendInvoice", operationId: "sendInvoice" },
  { method: "POST", path: "/sendLocation", operationId: "sendLocation" },
  { method: "POST", path: "/sendMediaGroup", operationId: "sendMediaGroup" },
  { method: "POST", path: "/sendMessage", operationId: "sendMessage" },
  { method: "POST", path: "/sendPhoto", operationId: "sendPhoto" },
  { method: "POST", path: "/sendPoll", operationId: "sendPoll" },
  { method: "POST", path: "/sendSticker", operationId: "sendSticker" },
  { method: "POST", path: "/sendVenue", operationId: "sendVenue" },
  { method: "POST", path: "/sendVideo", operationId: "sendVideo" },
  { method: "POST", path: "/sendVideoNote", operationId: "sendVideoNote" },
  { method: "POST", path: "/sendVoice", operationId: "sendVoice" },
  { method: "POST", path: "/setChatAdministratorCustomTitle", operationId: "setChatAdministratorCustomTitle" },
  { method: "POST", path: "/setChatDescription", operationId: "setChatDescription" },
  { method: "POST", path: "/setChatPermissions", operationId: "setChatPermissions" },
  { method: "POST", path: "/setChatPhoto", operationId: "setChatPhoto" },
  { method: "POST", path: "/setChatStickerSet", operationId: "setChatStickerSet" },
  { method: "POST", path: "/setChatTitle", operationId: "setChatTitle" },
  { method: "POST", path: "/setGameScore", operationId: "setGameScore" },
  { method: "POST", path: "/setMyCommands", operationId: "setMyCommands" },
  { method: "POST", path: "/setPassportDataErrors", operationId: "setPassportDataErrors" },
  { method: "POST", path: "/setStickerPositionInSet", operationId: "setStickerPositionInSet" },
  { method: "POST", path: "/setStickerSetThumb", operationId: "setStickerSetThumb" },
  { method: "POST", path: "/setWebhook", operationId: "setWebhook" },
  { method: "POST", path: "/stopMessageLiveLocation", operationId: "stopMessageLiveLocation" },
  { method: "POST", path: "/stopPoll", operationId: "stopPoll" },
  { method: "POST", path: "/unbanChatMember", operationId: "unbanChatMember" },
  { method: "POST", path: "/unpinAllChatMessages", operationId: "unpinAllChatMessages" },
  { method: "POST", path: "/unpinChatMessage", operationId: "unpinChatMessage" },
  { method: "POST", path: "/uploadStickerFile", operationId: "uploadStickerFile" },
];
