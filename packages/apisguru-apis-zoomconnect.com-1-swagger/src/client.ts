/**
 * Zero-dependency TypeScript SDK for the ZoomConnect SMS API
 * (`apisguru-apis-zoomconnect.com-1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every hostile input (path parameter, query value, header, JSON body) is
 * validated by the guards in `./security` before it reaches the network.
 */
import {
  assertSafeHeader,
  assertSafePathParam,
  assertSafePayload,
  assertSafeQuery,
  isForbiddenKey,
  sanitizeMessage,
  SecurityError,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/rest/v1/account/balance", operationId: "getBalance" },
  { method: "GET", path: "/api/rest/v1/account/statistics", operationId: "getStatistics" },
  { method: "POST", path: "/api/rest/v1/account/transfer", operationId: "transfer" },
  { method: "GET", path: "/api/rest/v1/account/user", operationId: "search" },
  { method: "PUT", path: "/api/rest/v1/account/user", operationId: "create" },
  { method: "GET", path: "/api/rest/v1/account/user/{userId}", operationId: "getUser" },
  { method: "POST", path: "/api/rest/v1/account/user/{userId}", operationId: "update" },
  { method: "GET", path: "/api/rest/v1/contacts/all", operationId: "allContacts" },
  { method: "POST", path: "/api/rest/v1/contacts/create", operationId: "createContact" },
  { method: "DELETE", path: "/api/rest/v1/contacts/{contactId}", operationId: "deleteContact" },
  { method: "GET", path: "/api/rest/v1/contacts/{contactId}", operationId: "getContact" },
  { method: "POST", path: "/api/rest/v1/contacts/{contactId}", operationId: "updateContact" },
  {
    method: "GET",
    path: "/api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}",
    operationId: "removeFromGroupGet",
  },
  {
    method: "POST",
    path: "/api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}",
    operationId: "removeFromGroupPost",
  },
  {
    method: "GET",
    path: "/api/rest/v1/contacts/{contactId}/addToGroup/{groupId}",
    operationId: "addToGroupGet",
  },
  {
    method: "POST",
    path: "/api/rest/v1/contacts/{contactId}/addToGroup/{groupId}",
    operationId: "addToGroupPost",
  },
  { method: "GET", path: "/api/rest/v1/groups/all", operationId: "allGroups" },
  { method: "POST", path: "/api/rest/v1/groups/create", operationId: "createGroup" },
  { method: "DELETE", path: "/api/rest/v1/groups/{groupId}", operationId: "deleteGroup" },
  { method: "GET", path: "/api/rest/v1/groups/{groupId}", operationId: "getGroup" },
  { method: "POST", path: "/api/rest/v1/groups/{groupId}", operationId: "updateGroup" },
  {
    method: "GET",
    path: "/api/rest/v1/groups/{groupId}/addContact/{contactId}",
    operationId: "addContactGet",
  },
  {
    method: "POST",
    path: "/api/rest/v1/groups/{groupId}/addContact/{contactId}",
    operationId: "addContactPost",
  },
  {
    method: "GET",
    path: "/api/rest/v1/groups/{groupId}/removeContact/{contactId}",
    operationId: "removeContactGet",
  },
  {
    method: "POST",
    path: "/api/rest/v1/groups/{groupId}/removeContact/{contactId}",
    operationId: "removeContactPost",
  },
  { method: "GET", path: "/api/rest/v1/messages/all", operationId: "allMessages" },
  { method: "POST", path: "/api/rest/v1/messages/analyse/full", operationId: "analyse-full" },
  {
    method: "POST",
    path: "/api/rest/v1/messages/analyse/message-credit-cost",
    operationId: "analyse-message-credit-cost",
  },
  {
    method: "POST",
    path: "/api/rest/v1/messages/analyse/message-encoding",
    operationId: "analyse-message-encoding",
  },
  {
    method: "POST",
    path: "/api/rest/v1/messages/analyse/message-length",
    operationId: "analyse-message-length",
  },
  {
    method: "POST",
    path: "/api/rest/v1/messages/analyse/message-length-within-max-allowed",
    operationId: "analyse-",
  },
  {
    method: "POST",
    path: "/api/rest/v1/messages/analyse/number-of-messages",
    operationId: "analyse-number-of-messages",
  },
  { method: "DELETE", path: "/api/rest/v1/messages/{messageId}", operationId: "deleteMessage" },
  { method: "GET", path: "/api/rest/v1/messages/{messageId}", operationId: "getMessage" },
  {
    method: "POST",
    path: "/api/rest/v1/messages/{messageId}/markRead",
    operationId: "markReadPost",
  },
  {
    method: "PUT",
    path: "/api/rest/v1/messages/{messageId}/markRead",
    operationId: "markReadPut",
  },
  {
    method: "POST",
    path: "/api/rest/v1/messages/{messageId}/markUnread",
    operationId: "markUnreadPost",
  },
  {
    method: "PUT",
    path: "/api/rest/v1/messages/{messageId}/markUnread",
    operationId: "markUnreadPut",
  },
  { method: "GET", path: "/api/rest/v1/sms/send", operationId: "sendGet" },
  { method: "POST", path: "/api/rest/v1/sms/send", operationId: "sendPost" },
  { method: "GET", path: "/api/rest/v1/sms/send-bulk", operationId: "sendBulkGet" },
  { method: "POST", path: "/api/rest/v1/sms/send-bulk", operationId: "sendBulkPost" },
  { method: "GET", path: "/api/rest/v1/sms/send-url-parameters", operationId: "sendUrlParametersGet" },
  { method: "POST", path: "/api/rest/v1/sms/send-url-parameters", operationId: "sendUrlParametersPost" },
  { method: "GET", path: "/api/rest/v1/sms/send-url/{token}", operationId: "sendUrlGet" },
  { method: "POST", path: "/api/rest/v1/sms/send-url/{token}", operationId: "sendUrlPost" },
  { method: "GET", path: "/api/rest/v1/templates/all", operationId: "allTemplates" },
  { method: "DELETE", path: "/api/rest/v1/templates/{templateId}", operationId: "deleteTemplate" },
  { method: "GET", path: "/api/rest/v1/templates/{templateId}", operationId: "getTemplate" },
  { method: "GET", path: "/api/rest/v1/voice/all", operationId: "allVoiceMessages" },
  { method: "POST", path: "/api/rest/v1/voice/single-audio", operationId: "single-audio" },
  { method: "POST", path: "/api/rest/v1/voice/single-text", operationId: "single-text" },
  { method: "DELETE", path: "/api/rest/v1/voice/{messageId}", operationId: "deleteVoiceMessage" },
  { method: "GET", path: "/api/rest/v1/voice/{messageId}", operationId: "getVoiceMessage" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload accepted by request bodies. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Parameters accepted by {@link OrchidClient.getStatistics}. */
export interface StatisticsParams {
  from?: string;
  to?: string;
  userEmailAddress?: string;
  campaign?: string;
  includeRefundedAndOptout?: boolean;
  calculateCreditValue?: boolean;
}

/** Parameters accepted by {@link OrchidClient.listMessages}. */
export interface MessagesParams {
  pageSize?: number;
  page?: number;
  type?: string;
  status?: string;
  fromDateTimeSent?: string;
  toDateTimeSent?: string;
  fromDateTimeReceived?: string;
  toDateTimeReceived?: string;
  fromNumber?: string;
  toNumber?: string;
  message?: string;
  campaign?: string;
  dataField?: string;
  deleted?: boolean;
  read?: boolean;
  repliesToMessageId?: string;
}

/** Parameters accepted by {@link OrchidClient.listVoiceMessages}. */
export interface VoiceMessagesParams {
  pageSize?: number;
  page?: number;
  status?: string;
  fromDateTimeSent?: string;
  toDateTimeSent?: string;
  toNumber?: string;
  message?: string;
  campaign?: string;
  dataField?: string;
  deleted?: boolean;
}

/** Parameters accepted by the URL-parameter send endpoints. */
export interface SendUrlParamsParams {
  recipientNumber: string;
  message: string;
  dateToSend?: string;
  campaign?: string;
  dataField?: string;
}

/** Parameters accepted by the token URL send endpoints. */
export interface SendUrlSendParams extends SendUrlParamsParams {
  token: string;
}

/** Parameters accepted by {@link OrchidClient.sendSingleAudio}. */
export interface SingleAudioParams {
  recipientNumber: string;
  campaign?: string;
  dataField?: string;
  retryCount?: number;
  retryMinimumInterval?: number;
  retryMaximumInterval?: number;
  file: Blob | File;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Account email address sent as the `email` header. */
  email?: string;
  /** REST API token sent as the `token` header. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://www.zoomconnect.com/app";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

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

function fillPath(path: string, params: Record<string, string | number>): string {
  return path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathParam(name, value));
  });
}

/**
 * Typed client for the ZoomConnect SMS API.
 *
 * @example
 * const client = new OrchidClient({ email, token });
 * const balance = await client.getBalance();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly email: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.email = options.email;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Known secrets, used to scrub error messages before they escape. */
  private secrets(): readonly string[] {
    const list: string[] = [];
    if (this.token !== undefined) list.push(this.token);
    if (this.email !== undefined) list.push(this.email);
    for (const [key, value] of Object.entries(this.headers)) {
      if (/(token|key|secret|password|auth)/i.test(key)) list.push(value);
    }
    return list;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects a path that escapes the configured origin (absolute URLs,
   * protocol-relative `//host` paths, `../` traversal) and any query parameter
   * carrying CRLF or a prototype-polluting name.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
      throw new SecurityError("Path must be a single-slash absolute path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin || url.host !== new URL(base).host) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(new URL(base).pathname)) {
      throw new SecurityError("URL path escapes the configured base path");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isForbiddenKey(key)) {
        throw new SecurityError(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQuery(key, String(value)));
      }
    }
    return url;
  }

  /** `GET /api/rest/v1/account/balance` — account credit balance. */
  async getBalance(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/account/balance", {}, undefined, options);
  }

  /** `GET /api/rest/v1/account/statistics` — statistics report. */
  async getStatistics(params: StatisticsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/account/statistics", { ...params }, undefined, options);
  }

  /** `POST /api/rest/v1/account/transfer` — transfer credits between users. */
  async transfer(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/account/transfer", {}, body, options);
  }

  /** `GET /api/rest/v1/account/user` — find a user by email address. */
  async searchUser(searchEmail: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/account/user", { searchEmail }, undefined, options);
  }

  /** `PUT /api/rest/v1/account/user` — create a sub-account. */
  async createUser(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/api/rest/v1/account/user", {}, body, options);
  }

  /** `GET /api/rest/v1/account/user/{userId}` — get a user by id. */
  async getUser(userId: number, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/account/user/{userId}", { userId });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `POST /api/rest/v1/account/user/{userId}` — update a sub-account. */
  async updateUser(userId: number, body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/account/user/{userId}", { userId });
    return this.request("POST", path, {}, body, options);
  }

  /** `GET /api/rest/v1/contacts/all` — all contacts. */
  async listContacts(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/contacts/all", {}, undefined, options);
  }

  /** `POST /api/rest/v1/contacts/create` — create a contact. */
  async createContact(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/contacts/create", {}, body, options);
  }

  /** `DELETE /api/rest/v1/contacts/{contactId}` — delete a contact. */
  async deleteContact(contactId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/contacts/{contactId}", { contactId });
    return this.request("DELETE", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/contacts/{contactId}` — single contact details. */
  async getContact(contactId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/contacts/{contactId}", { contactId });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `POST /api/rest/v1/contacts/{contactId}` — update a contact. */
  async updateContact(contactId: string, body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/contacts/{contactId}", { contactId });
    return this.request("POST", path, {}, body, options);
  }

  /** `GET /api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}`. */
  async removeContactFromGroupGet(
    contactId: string,
    groupId: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path = fillPath("/api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}", { contactId, groupId });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `POST /api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}`. */
  async removeContactFromGroupPost(
    contactId: string,
    groupId: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path = fillPath("/api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}", { contactId, groupId });
    return this.request("POST", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/contacts/{contactId}/addToGroup/{groupId}`. */
  async addContactToGroupGet(contactId: string, groupId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/contacts/{contactId}/addToGroup/{groupId}", { contactId, groupId });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `POST /api/rest/v1/contacts/{contactId}/addToGroup/{groupId}`. */
  async addContactToGroupPost(contactId: string, groupId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/contacts/{contactId}/addToGroup/{groupId}", { contactId, groupId });
    return this.request("POST", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/groups/all` — all groups. */
  async listGroups(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/groups/all", {}, undefined, options);
  }

  /** `POST /api/rest/v1/groups/create` — create a group. */
  async createGroup(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/groups/create", {}, body, options);
  }

  /** `DELETE /api/rest/v1/groups/{groupId}` — delete a group. */
  async deleteGroup(groupId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/groups/{groupId}", { groupId });
    return this.request("DELETE", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/groups/{groupId}` — single group details. */
  async getGroup(groupId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/groups/{groupId}", { groupId });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `POST /api/rest/v1/groups/{groupId}` — update a group. */
  async updateGroup(groupId: string, body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/groups/{groupId}", { groupId });
    return this.request("POST", path, {}, body, options);
  }

  /** `GET /api/rest/v1/groups/{groupId}/addContact/{contactId}`. */
  async addGroupContactGet(groupId: string, contactId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/groups/{groupId}/addContact/{contactId}", { groupId, contactId });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `POST /api/rest/v1/groups/{groupId}/addContact/{contactId}`. */
  async addGroupContactPost(groupId: string, contactId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/groups/{groupId}/addContact/{contactId}", { groupId, contactId });
    return this.request("POST", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/groups/{groupId}/removeContact/{contactId}`. */
  async removeGroupContactGet(groupId: string, contactId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/groups/{groupId}/removeContact/{contactId}", { groupId, contactId });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `POST /api/rest/v1/groups/{groupId}/removeContact/{contactId}`. */
  async removeGroupContactPost(groupId: string, contactId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/groups/{groupId}/removeContact/{contactId}", { groupId, contactId });
    return this.request("POST", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/messages/all` — all messages. */
  async listMessages(params: MessagesParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/messages/all", { ...params }, undefined, options);
  }

  /** `POST /api/rest/v1/messages/analyse/full` — full message analysis. */
  async analyseFull(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/messages/analyse/full", {}, body, options);
  }

  /** `POST /api/rest/v1/messages/analyse/message-credit-cost`. */
  async analyseMessageCreditCost(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/messages/analyse/message-credit-cost", {}, body, options);
  }

  /** `POST /api/rest/v1/messages/analyse/message-encoding`. */
  async analyseMessageEncoding(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/messages/analyse/message-encoding", {}, body, options);
  }

  /** `POST /api/rest/v1/messages/analyse/message-length`. */
  async analyseMessageLength(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/messages/analyse/message-length", {}, body, options);
  }

  /** `POST /api/rest/v1/messages/analyse/message-length-within-max-allowed`. */
  async analyseMessageLengthWithinMaxAllowed(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "POST",
      "/api/rest/v1/messages/analyse/message-length-within-max-allowed",
      {},
      body,
      options
    );
  }

  /** `POST /api/rest/v1/messages/analyse/number-of-messages`. */
  async analyseNumberOfMessages(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/messages/analyse/number-of-messages", {}, body, options);
  }

  /** `DELETE /api/rest/v1/messages/{messageId}` — delete a message. */
  async deleteMessage(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/messages/{messageId}", { messageId });
    return this.request("DELETE", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/messages/{messageId}` — single message details. */
  async getMessage(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/messages/{messageId}", { messageId });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `POST /api/rest/v1/messages/{messageId}/markRead`. */
  async markMessageReadPost(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/messages/{messageId}/markRead", { messageId });
    return this.request("POST", path, {}, undefined, options);
  }

  /** `PUT /api/rest/v1/messages/{messageId}/markRead`. */
  async markMessageReadPut(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/messages/{messageId}/markRead", { messageId });
    return this.request("PUT", path, {}, undefined, options);
  }

  /** `POST /api/rest/v1/messages/{messageId}/markUnread`. */
  async markMessageUnreadPost(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/messages/{messageId}/markUnread", { messageId });
    return this.request("POST", path, {}, undefined, options);
  }

  /** `PUT /api/rest/v1/messages/{messageId}/markUnread`. */
  async markMessageUnreadPut(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/messages/{messageId}/markUnread", { messageId });
    return this.request("PUT", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/sms/send` — example payload for sending one message. */
  async getSendExample(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/sms/send", {}, undefined, options);
  }

  /** `POST /api/rest/v1/sms/send` — send a single message. */
  async sendSms(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/sms/send", {}, body, options);
  }

  /** `GET /api/rest/v1/sms/send-bulk` — example payload for bulk sending. */
  async getSendBulkExample(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/sms/send-bulk", {}, undefined, options);
  }

  /** `POST /api/rest/v1/sms/send-bulk` — send multiple messages in one transaction. */
  async sendSmsBulk(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/sms/send-bulk", {}, body, options);
  }

  /** `GET /api/rest/v1/sms/send-url-parameters` — send via URL parameters. */
  async sendUrlParametersGet(params: SendUrlParamsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/sms/send-url-parameters", { ...params }, undefined, options);
  }

  /** `POST /api/rest/v1/sms/send-url-parameters` — send via URL parameters. */
  async sendUrlParametersPost(params: SendUrlParamsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/sms/send-url-parameters", { ...params }, undefined, options);
  }

  /** `GET /api/rest/v1/sms/send-url/{token}` — send via token URL. */
  async sendUrlGet(params: SendUrlSendParams, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/sms/send-url/{token}", { token: params.token });
    const { token: _token, ...query } = params;
    return this.request("GET", path, { ...query }, undefined, options);
  }

  /** `POST /api/rest/v1/sms/send-url/{token}` — send via token URL. */
  async sendUrlPost(params: SendUrlSendParams, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/sms/send-url/{token}", { token: params.token });
    const { token: _token, ...query } = params;
    return this.request("POST", path, { ...query }, undefined, options);
  }

  /** `GET /api/rest/v1/templates/all` — all templates. */
  async listTemplates(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/templates/all", {}, undefined, options);
  }

  /** `DELETE /api/rest/v1/templates/{templateId}` — delete a template. */
  async deleteTemplate(templateId: number, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/templates/{templateId}", { templateId });
    return this.request("DELETE", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/templates/{templateId}` — single template details. */
  async getTemplate(templateId: number, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/templates/{templateId}", { templateId });
    return this.request("GET", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/voice/all` — all voice messages. */
  async listVoiceMessages(params: VoiceMessagesParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/rest/v1/voice/all", { ...params }, undefined, options);
  }

  /** `POST /api/rest/v1/voice/single-audio` — multipart audio upload. */
  async sendSingleAudio(params: SingleAudioParams, options: RequestOptions = {}): Promise<unknown> {
    const { file, ...query } = params;
    const form = new FormData();
    form.set("file", file, "audio");
    return this.request("POST", "/api/rest/v1/voice/single-audio", { ...query }, form, options);
  }

  /** `POST /api/rest/v1/voice/single-text` — send a text voice message. */
  async sendSingleText(body: JsonValue, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/api/rest/v1/voice/single-text", {}, body, options);
  }

  /** `DELETE /api/rest/v1/voice/{messageId}` — delete a voice message. */
  async deleteVoiceMessage(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/voice/{messageId}", { messageId });
    return this.request("DELETE", path, {}, undefined, options);
  }

  /** `GET /api/rest/v1/voice/{messageId}` — single voice message details. */
  async getVoiceMessage(messageId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/api/rest/v1/voice/{messageId}", { messageId });
    return this.request("GET", path, {}, undefined, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonValue | FormData | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
    if (body !== undefined && !(body instanceof FormData)) {
      assertSafePayload(body, "request body");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertSafeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        if (this.email !== undefined) {
          headers.set("email", assertSafeHeader("email", this.email));
        }
        if (this.token !== undefined) {
          headers.set("token", assertSafeHeader("token", this.token));
        }

        let payload: BodyInit | undefined;
        if (body instanceof FormData) {
          payload = body;
        } else if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        throw new SecurityError(sanitizeMessage(message, this.secrets()));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new SecurityError(sanitizeMessage(lastError.message, this.secrets()));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After") ?? "0";
    const seconds = Number(raw);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
    }
    return Math.min(this.baseDelayMs * 2 ** attempt, MAX_RETRY_AFTER_MS);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
