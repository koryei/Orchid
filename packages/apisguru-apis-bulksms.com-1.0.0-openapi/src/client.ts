/**
 * Zero-dependency TypeScript SDK for the BulkSMS JSON REST API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Recipient {
  readonly type?: "INTERNATIONAL" | "GROUP";
  readonly address?: string;
  readonly fields?: readonly string[];
  readonly id?: string;
  readonly name?: string;
}

export interface SenderId {
  readonly type: "INTERNATIONAL" | "ALPHANUMERIC" | "SHORTCODE" | "REPLIABLE";
  readonly address?: string;
}

export interface SubmissionEntry {
  readonly to: string | Recipient | readonly (string | Recipient)[];
  readonly body: string;
  readonly encoding?: "TEXT" | "UNICODE" | "BINARY";
  readonly from?: string | SenderId;
  readonly deliveryReports?: "ALL" | "ERRORS" | "NONE";
  readonly messageClass?: "FLASH_SMS" | "ME_SPECIFIC" | "SIM_SPECIFIC" | "TE_SPECIFIC";
  readonly protocolId?: string;
  readonly routingGroup?: "ECONOMY" | "STANDARD" | "PREMIUM";
  readonly longMessageMaxParts?: number;
  readonly userSuppliedId?: string;
}

export interface MessageStatus {
  readonly id?: string;
  readonly type?: "ACCEPTED" | "SCHEDULED" | "SENT" | "DELIVERED" | "UNKNOWN" | "FAILED";
  readonly subtype?: "EXPIRED" | "HANDSET_ERROR" | "BLOCKED" | "NOT_SENT";
}

export interface MessageSubmission {
  readonly id?: string;
  readonly date?: string;
}

export interface Message {
  readonly id?: string;
  readonly type?: "SENT" | "RECEIVED";
  readonly to?: string;
  readonly body?: string;
  readonly from?: string;
  readonly status?: MessageStatus;
  readonly encoding?: "TEXT" | "UNICODE" | "BINARY";
  readonly creditCost?: number;
  readonly numberOfParts?: number;
  readonly messageClass?: number;
  readonly protocolId?: number;
  readonly relatedSentMessageId?: string;
  readonly userSuppliedId?: string;
  readonly submission?: MessageSubmission;
}

export interface BlockedNumber {
  readonly id?: number;
  readonly phoneNumber?: string;
}

export interface TransferEntry {
  readonly toUsername: string;
  readonly toUserId: number;
  readonly credits: number;
  readonly commentOnFrom?: string;
  readonly commentOnTo?: string;
}

export interface PreSignRequest {
  readonly fileExtension?: string;
  readonly mediaType?: string;
}

export interface PreSignField {
  readonly name?: string;
  readonly value?: string;
}

export interface PreSignInfo {
  readonly putUrl?: string;
  readonly fetchUrl?: string;
  readonly fields?: readonly PreSignField[];
}

export interface Webhook {
  readonly id?: number;
  readonly name?: string;
  readonly url?: string;
  readonly active?: boolean;
  readonly onWebApp?: boolean;
  readonly triggerScope?: string;
  readonly contactEmailAddress?: string;
}

export interface WebhookEntry {
  readonly name: string;
  readonly url: string;
  readonly triggerScope: "SENT" | "RECEIVED";
  readonly active?: boolean;
  readonly onWebApp?: boolean;
  readonly invokeOption?: "ONE" | "MANY";
  readonly contactEmailAddress?: string;
}

export interface Profile {
  readonly id?: string;
  readonly username?: string;
  readonly created?: string;
  readonly company?: { readonly name?: string; readonly taxReference?: string };
  readonly credits?: { readonly balance?: number; readonly limit?: number; readonly isTransferAllowed?: boolean };
  readonly quota?: { readonly size?: number; readonly remaining?: number };
  readonly originAddresses?: { readonly allowed?: readonly string[]; readonly isFullControlAllowed?: boolean };
  readonly commerce?: {
    readonly bankPaymentReference?: string;
    readonly address?: {
      readonly street?: readonly string[];
      readonly city?: string;
      readonly region?: string;
      readonly postalCode?: string;
      readonly country?: string;
    };
  };
}

export interface ApiErrorBody {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
}

export interface ClientOptions {
  readonly baseUrl?: string;
  readonly username?: string;
  readonly password?: string;
  readonly auth?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly fetch?: typeof globalThis.fetch;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly timeoutMs?: number;
}

export interface ListMessagesParams {
  readonly limit?: number;
  readonly filter?: string;
  readonly sortOrder?: "ASCENDING";
}

export interface SendMessagesParams {
  readonly deduplicationId?: number;
  readonly autoUnicode?: boolean;
  readonly scheduleDate?: string;
  readonly scheduleDescription?: string;
}

export interface SimpleSendParams {
  readonly to: string;
  readonly body: string;
  readonly deduplicationId?: number;
}

export interface ListBlockedNumbersParams {
  readonly minId?: number;
  readonly limit?: number;
}

export class BulkSmsError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BulkSmsError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/blocked-numbers", operationId: "listBlockedNumbers" },
  { method: "POST", path: "/blocked-numbers", operationId: "createBlockedNumber" },
  { method: "POST", path: "/credit/transfer", operationId: "transferCredits" },
  { method: "GET", path: "/messages", operationId: "listMessages" },
  { method: "POST", path: "/messages", operationId: "sendMessages" },
  { method: "GET", path: "/messages/send", operationId: "sendSimpleMessage" },
  { method: "GET", path: "/messages/{id}", operationId: "getMessage" },
  { method: "GET", path: "/messages/{id}/relatedReceivedMessages", operationId: "listRelatedReceivedMessages" },
  { method: "GET", path: "/profile", operationId: "getProfile" },
  { method: "POST", path: "/rmm/pre-sign-attachment", operationId: "preSignAttachment" },
  { method: "GET", path: "/webhooks", operationId: "listWebhooks" },
  { method: "POST", path: "/webhooks", operationId: "createWebhook" },
  { method: "GET", path: "/webhooks/{id}", operationId: "getWebhook" },
  { method: "POST", path: "/webhooks/{id}", operationId: "updateWebhook" },
  { method: "DELETE", path: "/webhooks/{id}", operationId: "deleteWebhook" },
];

const DEFAULT_BASE_URL = "https://api.bulksms.com/v1";
const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

type QueryValue = string | number | boolean | undefined;

interface RequestOptions {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
}

function encodeBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64_ALPHABET.charAt(b0 >> 2);
    out += BASE64_ALPHABET.charAt(((b0 & 3) << 4) | ((b1 ?? 0) >> 4));
    out += b1 === undefined ? "=" : BASE64_ALPHABET.charAt(((b1 & 15) << 2) | ((b2 ?? 0) >> 6));
    out += b2 === undefined ? "=" : BASE64_ALPHABET.charAt(b2 & 63);
  }
  return out;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string): string {
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, path: string, query: Readonly<Record<string, QueryValue>>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin || !url.pathname.startsWith(basePath)) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class BulkSmsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly auth: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    if (options.auth !== undefined) {
      this.auth = options.auth;
    } else if (options.username !== undefined) {
      const raw = `${options.username}:${options.password ?? ""}`;
      this.auth = `Basic ${encodeBase64(new TextEncoder().encode(raw))}`;
    } else {
      this.auth = undefined;
    }
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      if (this.auth !== undefined) {
        headers.set("Authorization", sanitizeHeaderValue(this.auth));
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        }
        if (response.ok) {
          if (typeof parsed === "string") {
            throw new BulkSmsError(`Malformed JSON response (${response.status})`, response.status, text);
          }
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new BulkSmsError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof BulkSmsError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** List the phone numbers your account is blocked from messaging (GET /blocked-numbers). */
  async listBlockedNumbers(params: ListBlockedNumbersParams = {}): Promise<BlockedNumber[]> {
    return this.request<BlockedNumber[]>("GET", "/blocked-numbers", {
      query: { "min-id": params.minId, limit: params.limit },
    });
  }

  /** Block one or more phone numbers (POST /blocked-numbers). */
  async createBlockedNumber(phoneNumbers: readonly string[]): Promise<void> {
    return this.request<void>("POST", "/blocked-numbers", { body: phoneNumbers });
  }

  /** Transfer credits to another account (POST /credit/transfer). */
  async transferCredits(entry: TransferEntry): Promise<void> {
    return this.request<void>("POST", "/credit/transfer", { body: entry });
  }

  /** Retrieve sent and received messages (GET /messages). */
  async listMessages(params: ListMessagesParams = {}): Promise<Message[]> {
    return this.request<Message[]>("GET", "/messages", {
      query: { limit: params.limit, filter: params.filter, sortOrder: params.sortOrder },
    });
  }

  /** Submit one or more messages for delivery (POST /messages). */
  async sendMessages(entries: readonly SubmissionEntry[], params: SendMessagesParams = {}): Promise<Message[]> {
    return this.request<Message[]>("POST", "/messages", {
      query: {
        "deduplication-id": params.deduplicationId,
        "auto-unicode": params.autoUnicode,
        "schedule-date": params.scheduleDate,
        "schedule-description": params.scheduleDescription,
      },
      body: entries,
    });
  }

  /** Send a single message using the simple GET interface (GET /messages/send). */
  async sendSimpleMessage(params: SimpleSendParams): Promise<Message[]> {
    if (!params.to) {
      throw new Error("to is required");
    }
    if (!params.body) {
      throw new Error("body is required");
    }
    return this.request<Message[]>("GET", "/messages/send", {
      query: { to: params.to, body: params.body, "deduplication-id": params.deduplicationId },
    });
  }

  /** Fetch a single message by id (GET /messages/{id}). */
  async getMessage(id: string): Promise<Message> {
    return this.request<Message>("GET", `/messages/${segment(id)}`);
  }

  /** List the received messages related to a sent message (GET /messages/{id}/relatedReceivedMessages). */
  async listRelatedReceivedMessages(id: string): Promise<Message[]> {
    return this.request<Message[]>("GET", `/messages/${segment(id)}/relatedReceivedMessages`);
  }

  /** Read the profile of the authenticated account (GET /profile). */
  async getProfile(): Promise<Profile> {
    return this.request<Profile>("GET", "/profile");
  }

  /** Request a pre-signed URL for an SMS attachment (POST /rmm/pre-sign-attachment). */
  async preSignAttachment(request: PreSignRequest): Promise<PreSignInfo> {
    return this.request<PreSignInfo>("POST", "/rmm/pre-sign-attachment", { body: request });
  }

  /** List the registered webhooks (GET /webhooks). */
  async listWebhooks(): Promise<Webhook[]> {
    return this.request<Webhook[]>("GET", "/webhooks");
  }

  /** Register a new webhook (POST /webhooks). */
  async createWebhook(entry: WebhookEntry): Promise<Webhook> {
    return this.request<Webhook>("POST", "/webhooks", { body: entry });
  }

  /** Read a single webhook (GET /webhooks/{id}). */
  async getWebhook(id: string): Promise<Webhook> {
    return this.request<Webhook>("GET", `/webhooks/${segment(id)}`);
  }

  /** Update an existing webhook (POST /webhooks/{id}). */
  async updateWebhook(id: string, entry: WebhookEntry): Promise<Webhook> {
    return this.request<Webhook>("POST", `/webhooks/${segment(id)}`, { body: entry });
  }

  /** Delete a webhook (DELETE /webhooks/{id}). */
  async deleteWebhook(id: string): Promise<void> {
    return this.request<void>("DELETE", `/webhooks/${segment(id)}`);
  }
}

export function createClient(options: ClientOptions = {}): BulkSmsClient {
  return new BulkSmsClient(options);
}
