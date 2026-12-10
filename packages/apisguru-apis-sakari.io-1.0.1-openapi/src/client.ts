/**
 * Zero-dependency TypeScript SDK for the Sakari Messaging REST API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  accessToken?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface QueryParams {
  readonly [key: string]: string | number | boolean | undefined;
}

export interface Pagination {
  offset?: number;
  limit?: number;
  totalCount?: number;
}

export interface ApiErrorBody {
  code?: string;
  message?: string;
}

export interface PaginatedMeta {
  pagination?: Pagination;
  success?: boolean;
  error?: ApiErrorBody;
}

export interface MobileNumber {
  number?: string;
  country?: string;
}

export interface ContactIdentifiers {
  id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobile?: MobileNumber;
}

export interface Tag {
  tag?: string;
  visible?: boolean;
}

export interface ContactRequest extends ContactIdentifiers {
  attributes?: Record<string, unknown>;
  tags?: Tag[];
}

export interface UpdatedBy {
  id?: string;
  firstName?: string;
  lastName?: string;
}

export interface Updated {
  at?: string;
  by?: UpdatedBy;
}

export interface ContactError {
  code?: string;
  description?: string;
}

export interface Contact extends ContactRequest {
  created?: Updated;
  updated?: Updated;
  error?: ContactError;
  valid?: boolean;
}

export interface ContactResponse {
  data?: Contact;
  success?: boolean;
}

export interface ContactsResponse extends PaginatedMeta {
  data?: Contact[];
}

export interface ContactUploadData {
  contacts?: Contact[];
  errors?: Contact[];
  inserted?: number;
  submitted?: number;
  success?: number;
  updated?: number;
}

export interface ContactUploadResponse {
  data?: ContactUploadData;
  success?: boolean;
}

export interface CampaignTrigger {
  code?: "M" | "S" | "FU";
}

export interface CampaignFilters {
  attributes?: string[];
  contacts?: string[];
  tags?: string[];
}

export interface CampaignRequest {
  name?: string;
  template?: string;
  trigger?: CampaignTrigger;
  filters?: CampaignFilters;
}

export interface Campaign extends CampaignRequest {
  id?: string;
}

export interface CampaignResponse {
  data?: Campaign;
  success?: boolean;
}

export interface CampaignsResponse extends PaginatedMeta {
  data?: Campaign[];
}

export interface MessageMedia {
  filename?: string;
  type?: string;
  url?: string;
}

export interface MessageConversationRef {
  id?: string;
}

export interface Message {
  id?: string;
  contact?: ContactIdentifiers;
  conversation?: MessageConversationRef;
  created?: Updated;
  updated?: Updated;
  error?: ContactError;
  media?: MessageMedia[];
  message?: string;
  outgoing?: boolean;
  phoneNumber?: string;
  price?: number;
  read?: boolean;
  segments?: number;
  status?: string;
  template?: string;
}

export interface MessageResponse {
  data?: Message;
  success?: boolean;
}

export interface MessagesResponse extends PaginatedMeta {
  data?: Message[];
}

export interface PhoneNumber {
  active?: boolean;
  country?: string;
  number?: string;
}

export interface Conversation {
  id?: string;
  closed?: boolean;
  contact?: ContactIdentifiers;
  created?: Updated;
  updated?: Updated;
  lastMessage?: Message;
  phoneNumber?: PhoneNumber;
  unread?: string[];
}

export interface ConversationResponse {
  data?: Conversation;
  success?: boolean;
}

export interface ConversationsResponse extends PaginatedMeta {
  data?: Conversation[];
}

export interface SendMessagesFilters {
  attributes?: Record<string, unknown>[];
  tags?: string[];
}

export interface SendMessagesPhoneNumberFilter {
  group?: { id?: string };
}

export interface SendMessagesRequest {
  contacts?: ContactRequest[];
  conversations?: string[];
  conversationStrategy?: string;
  filters?: SendMessagesFilters;
  media?: { url?: string }[];
  phoneNumberFilter?: SendMessagesPhoneNumberFilter;
  template?: string;
  type?: "SMS" | "MMS";
}

export interface SendMessagesData {
  estimatedPrice?: number;
  invalid?: Contact[];
  jobId?: string;
  messages?: Message[];
  requested?: number;
  valid?: number;
}

export interface SendMessagesResponse {
  data?: SendMessagesData;
}

export interface TemplateRequest {
  name?: string;
  template?: string;
  type?: "SMS" | "Web";
}

export interface Template extends TemplateRequest {
  id?: string;
}

export interface TemplateResponse {
  data?: Template;
  success?: boolean;
}

export interface TemplatesResponse extends PaginatedMeta {
  data?: Template[];
}

export interface Webhook {
  url?: string;
  eventTypes?: string[];
}

export interface WebhookResponse {
  data?: Webhook;
  success?: boolean;
}

export interface WebhooksResponse extends PaginatedMeta {
  data?: Webhook[];
}

export interface SubscribeWebhookRequest {
  url?: string;
  callbackUrl?: string;
  eventTypes?: string[];
}

export interface ShareFileData {
  expires?: string;
  link?: string;
}

export interface ShareFileResponse {
  data?: ShareFileData;
  success?: boolean;
}

export interface TokenRequest {
  grant_type?: string;
  client_id?: string;
  client_secret?: string;
}

export interface TokenResponse {
  access_token?: string;
  token_type?: string;
}

export interface EventPayload {
  accountId?: string;
  eventId?: string;
  type?: "account" | "messageStatus" | "messageIncoming";
  data?: Record<string, unknown>;
}

export interface SuccessResponse {
  success?: boolean;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/oauth2/token", operationId: "auth.token" },
  { method: "GET", path: "/v1/accounts/{accountId}/campaigns", operationId: "campaigns.fetchAll" },
  { method: "POST", path: "/v1/accounts/{accountId}/campaigns", operationId: "campaigns.create" },
  {
    method: "DELETE",
    path: "/v1/accounts/{accountId}/campaigns/{campaignId}",
    operationId: "campaigns.remove",
  },
  {
    method: "GET",
    path: "/v1/accounts/{accountId}/campaigns/{campaignId}",
    operationId: "campaigns.fetch",
  },
  {
    method: "PUT",
    path: "/v1/accounts/{accountId}/campaigns/{campaignId}",
    operationId: "campaigns.update",
  },
  { method: "GET", path: "/v1/accounts/{accountId}/contacts", operationId: "contacts.fetchAll" },
  { method: "POST", path: "/v1/accounts/{accountId}/contacts", operationId: "contacts.create" },
  {
    method: "DELETE",
    path: "/v1/accounts/{accountId}/contacts/{contactId}",
    operationId: "contacts.remove",
  },
  {
    method: "GET",
    path: "/v1/accounts/{accountId}/contacts/{contactId}",
    operationId: "contacts.fetch",
  },
  {
    method: "PUT",
    path: "/v1/accounts/{accountId}/contacts/{contactId}",
    operationId: "contacts.update",
  },
  {
    method: "GET",
    path: "/v1/accounts/{accountId}/conversations",
    operationId: "conversations.fetchAll",
  },
  {
    method: "GET",
    path: "/v1/accounts/{accountId}/conversations/{conversationId}",
    operationId: "conversations.fetch",
  },
  {
    method: "PUT",
    path: "/v1/accounts/{accountId}/conversations/{conversationId}/close",
    operationId: "conversations.close",
  },
  { method: "GET", path: "/v1/accounts/{accountId}/messages", operationId: "messages.fetchAll" },
  { method: "POST", path: "/v1/accounts/{accountId}/messages", operationId: "messages.send" },
  {
    method: "GET",
    path: "/v1/accounts/{accountId}/messages/{messageId}",
    operationId: "messages.fetch",
  },
  { method: "GET", path: "/v1/accounts/{accountId}/templates", operationId: "templates.fetchAll" },
  { method: "POST", path: "/v1/accounts/{accountId}/templates", operationId: "templates.create" },
  {
    method: "DELETE",
    path: "/v1/accounts/{accountId}/templates/{templateId}",
    operationId: "templates.remove",
  },
  {
    method: "GET",
    path: "/v1/accounts/{accountId}/templates/{templateId}",
    operationId: "templates.fetch",
  },
  {
    method: "PUT",
    path: "/v1/accounts/{accountId}/templates/{templateId}",
    operationId: "templates.update",
  },
  { method: "GET", path: "/v1/accounts/{accountId}/webhooks", operationId: "webhooks.fetchAll" },
  { method: "POST", path: "/v1/accounts/{accountId}/webhooks", operationId: "webhooks.subscribe" },
  {
    method: "DELETE",
    path: "/v1/accounts/{accountId}/webhooks/{url}",
    operationId: "webhooks.unsubscribe",
  },
  { method: "POST", path: "/v1/tools/sharefile", operationId: "tools.shareFile" },
];

const DEFAULT_BASE_URL = "https://api.sakari.io";

type Body = Record<string, unknown> | Uint8Array | undefined;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathValue(value: string | number): string {
  if (/[\r\n]/.test(String(value))) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return encodeURIComponent(String(value));
}

function buildPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathValue(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isBinary(body: Body): body is Uint8Array {
  return body instanceof Uint8Array;
}

export class SakariClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private accessToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.accessToken = options.accessToken;
  }

  setAccessToken(token: string | undefined): void {
    this.accessToken = token;
  }

  private buildHeaders(body: Body, extra: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.accessToken) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
    }
    if (body !== undefined) {
      headers.set("Content-Type", isBinary(body) ? "application/octet-stream" : "application/json");
    }
    for (const [key, value] of Object.entries(extra)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | number>,
    query: QueryParams,
    body: Body,
    headers: Record<string, string> = {}
  ): Promise<T> {
    const path = buildPath(pathTemplate, pathParams);
    const url = buildUrl(this.baseUrl, path, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const requestHeaders = this.buildHeaders(body, headers);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const init: RequestInit = { method, headers: requestHeaders, signal: controller.signal };
      if (body !== undefined) {
        init.body = (isBinary(body) ? body : JSON.stringify(body)) as BodyInit;
      }
      try {
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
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
      }
    }
    throw new ApiError("Request failed after retries", 0, undefined);
  }

  /** Get token for accessing APIs (POST /oauth2/token). */
  async authToken(body: TokenRequest): Promise<TokenResponse> {
    const result = await this.request<TokenResponse>("POST", "/oauth2/token", {}, {}, {
      ...body,
    });
    if (result.access_token) {
      this.accessToken = result.access_token;
    }
    return result;
  }

  /** Fetch campaigns (GET /v1/accounts/{accountId}/campaigns). */
  async campaignsFetchAll(
    accountId: string,
    query: { offset?: number; limit?: number; name?: string } = {}
  ): Promise<CampaignsResponse> {
    return this.request<CampaignsResponse>(
      "GET",
      "/v1/accounts/{accountId}/campaigns",
      { accountId },
      query,
      undefined
    );
  }

  /** Create campaign (POST /v1/accounts/{accountId}/campaigns). */
  async campaignsCreate(accountId: string, body: CampaignRequest): Promise<CampaignResponse> {
    return this.request<CampaignResponse>(
      "POST",
      "/v1/accounts/{accountId}/campaigns",
      { accountId },
      {},
      { ...body }
    );
  }

  /** Fetch campaign by ID (GET /v1/accounts/{accountId}/campaigns/{campaignId}). */
  async campaignsFetch(accountId: string, campaignId: string): Promise<CampaignResponse> {
    return this.request<CampaignResponse>(
      "GET",
      "/v1/accounts/{accountId}/campaigns/{campaignId}",
      { accountId, campaignId },
      {},
      undefined
    );
  }

  /** Updates a campaign (PUT /v1/accounts/{accountId}/campaigns/{campaignId}). */
  async campaignsUpdate(
    accountId: string,
    campaignId: string,
    body: CampaignRequest
  ): Promise<CampaignResponse> {
    return this.request<CampaignResponse>(
      "PUT",
      "/v1/accounts/{accountId}/campaigns/{campaignId}",
      { accountId, campaignId },
      {},
      { ...body }
    );
  }

  /** Deletes a campaign (DELETE /v1/accounts/{accountId}/campaigns/{campaignId}). */
  async campaignsRemove(accountId: string, campaignId: string): Promise<SuccessResponse> {
    return this.request<SuccessResponse>(
      "DELETE",
      "/v1/accounts/{accountId}/campaigns/{campaignId}",
      { accountId, campaignId },
      {},
      undefined
    );
  }

  /** Fetch contacts (GET /v1/accounts/{accountId}/contacts). */
  async contactsFetchAll(
    accountId: string,
    query: {
      offset?: number;
      limit?: number;
      firstName?: string;
      lastName?: string;
      mobile?: string;
      email?: string;
      tags?: string;
    } = {}
  ): Promise<ContactsResponse> {
    return this.request<ContactsResponse>(
      "GET",
      "/v1/accounts/{accountId}/contacts",
      { accountId },
      query,
      undefined
    );
  }

  /** Create contact (POST /v1/accounts/{accountId}/contacts). */
  async contactsCreate(
    accountId: string,
    body: ContactRequest | string,
    query: { mergeStrategy?: "append" | "core" | "remove" } = {}
  ): Promise<ContactsResponse | ContactUploadResponse> {
    if (typeof body === "string") {
      const url = buildUrl(
        this.baseUrl,
        buildPath("/v1/accounts/{accountId}/contacts", { accountId }),
        query
      );
      const response = await this.fetchFn(url, {
        method: "POST",
        headers: this.buildHeaders(new Uint8Array(), { "Content-Type": "text/csv" }),
        body,
      });
      const text = await response.text();
      const parsed: unknown = text.length > 0 ? JSON.parse(text) : undefined;
      if (!response.ok) {
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      }
      return parsed as ContactsResponse | ContactUploadResponse;
    }
    return this.request<ContactsResponse | ContactUploadResponse>(
      "POST",
      "/v1/accounts/{accountId}/contacts",
      { accountId },
      query,
      { ...body }
    );
  }

  /** Fetch contact by ID (GET /v1/accounts/{accountId}/contacts/{contactId}). */
  async contactsFetch(accountId: string, contactId: string): Promise<ContactResponse> {
    return this.request<ContactResponse>(
      "GET",
      "/v1/accounts/{accountId}/contacts/{contactId}",
      { accountId, contactId },
      {},
      undefined
    );
  }

  /** Updates a contact (PUT /v1/accounts/{accountId}/contacts/{contactId}). */
  async contactsUpdate(
    accountId: string,
    contactId: string,
    body: ContactRequest
  ): Promise<ContactResponse> {
    return this.request<ContactResponse>(
      "PUT",
      "/v1/accounts/{accountId}/contacts/{contactId}",
      { accountId, contactId },
      {},
      { ...body }
    );
  }

  /** Deletes a contact (DELETE /v1/accounts/{accountId}/contacts/{contactId}). */
  async contactsRemove(accountId: string, contactId: string): Promise<SuccessResponse> {
    return this.request<SuccessResponse>(
      "DELETE",
      "/v1/accounts/{accountId}/contacts/{contactId}",
      { accountId, contactId },
      {},
      undefined
    );
  }

  /** Fetch conversations (GET /v1/accounts/{accountId}/conversations). */
  async conversationsFetchAll(
    accountId: string,
    query: { offset?: number; limit?: number } = {}
  ): Promise<ConversationsResponse> {
    return this.request<ConversationsResponse>(
      "GET",
      "/v1/accounts/{accountId}/conversations",
      { accountId },
      query,
      undefined
    );
  }

  /** Fetch conversation by ID (GET /v1/accounts/{accountId}/conversations/{conversationId}). */
  async conversationsFetch(
    accountId: string,
    conversationId: string
  ): Promise<ConversationResponse> {
    return this.request<ConversationResponse>(
      "GET",
      "/v1/accounts/{accountId}/conversations/{conversationId}",
      { accountId, conversationId },
      {},
      undefined
    );
  }

  /** Closes a conversation (PUT /v1/accounts/{accountId}/conversations/{conversationId}/close). */
  async conversationsClose(
    accountId: string,
    conversationId: string
  ): Promise<ConversationResponse> {
    return this.request<ConversationResponse>(
      "PUT",
      "/v1/accounts/{accountId}/conversations/{conversationId}/close",
      { accountId, conversationId },
      {},
      undefined
    );
  }

  /** Fetch messages (GET /v1/accounts/{accountId}/messages). */
  async messagesFetchAll(
    accountId: string,
    query: { offset?: number; limit?: number; contactId?: string; conversationId?: string } = {}
  ): Promise<MessagesResponse> {
    return this.request<MessagesResponse>(
      "GET",
      "/v1/accounts/{accountId}/messages",
      { accountId },
      query,
      undefined
    );
  }

  /** Send messages (POST /v1/accounts/{accountId}/messages). */
  async messagesSend(accountId: string, body: SendMessagesRequest): Promise<SendMessagesResponse> {
    return this.request<SendMessagesResponse>(
      "POST",
      "/v1/accounts/{accountId}/messages",
      { accountId },
      {},
      { ...body }
    );
  }

  /** Fetch message by id (GET /v1/accounts/{accountId}/messages/{messageId}). */
  async messagesFetch(accountId: string, messageId: string): Promise<MessageResponse> {
    return this.request<MessageResponse>(
      "GET",
      "/v1/accounts/{accountId}/messages/{messageId}",
      { accountId, messageId },
      {},
      undefined
    );
  }

  /** Fetch templates (GET /v1/accounts/{accountId}/templates). */
  async templatesFetchAll(
    accountId: string,
    query: { offset?: number; limit?: number; name?: string } = {}
  ): Promise<TemplatesResponse> {
    return this.request<TemplatesResponse>(
      "GET",
      "/v1/accounts/{accountId}/templates",
      { accountId },
      query,
      undefined
    );
  }

  /** Create template (POST /v1/accounts/{accountId}/templates). */
  async templatesCreate(accountId: string, body: TemplateRequest): Promise<TemplatesResponse> {
    return this.request<TemplatesResponse>(
      "POST",
      "/v1/accounts/{accountId}/templates",
      { accountId },
      {},
      { ...body }
    );
  }

  /** Fetch template by ID (GET /v1/accounts/{accountId}/templates/{templateId}). */
  async templatesFetch(accountId: string, templateId: string): Promise<TemplateResponse> {
    return this.request<TemplateResponse>(
      "GET",
      "/v1/accounts/{accountId}/templates/{templateId}",
      { accountId, templateId },
      {},
      undefined
    );
  }

  /** Updates a template (PUT /v1/accounts/{accountId}/templates/{templateId}). */
  async templatesUpdate(
    accountId: string,
    templateId: string,
    body: TemplateRequest
  ): Promise<TemplateResponse> {
    return this.request<TemplateResponse>(
      "PUT",
      "/v1/accounts/{accountId}/templates/{templateId}",
      { accountId, templateId },
      {},
      { ...body }
    );
  }

  /** Deletes a template (DELETE /v1/accounts/{accountId}/templates/{templateId}). */
  async templatesRemove(accountId: string, templateId: string): Promise<SuccessResponse> {
    return this.request<SuccessResponse>(
      "DELETE",
      "/v1/accounts/{accountId}/templates/{templateId}",
      { accountId, templateId },
      {},
      undefined
    );
  }

  /** Fetch active webhooks (GET /v1/accounts/{accountId}/webhooks). */
  async webhooksFetchAll(accountId: string): Promise<WebhooksResponse> {
    return this.request<WebhooksResponse>(
      "GET",
      "/v1/accounts/{accountId}/webhooks",
      { accountId },
      {},
      undefined
    );
  }

  /** Subscribe to message events (POST /v1/accounts/{accountId}/webhooks). */
  async webhooksSubscribe(
    accountId: string,
    body: SubscribeWebhookRequest
  ): Promise<WebhookResponse> {
    return this.request<WebhookResponse>(
      "POST",
      "/v1/accounts/{accountId}/webhooks",
      { accountId },
      {},
      { ...body }
    );
  }

  /** Unsubscribe to message events (DELETE /v1/accounts/{accountId}/webhooks/{url}). */
  async webhooksUnsubscribe(accountId: string, url: string): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      "/v1/accounts/{accountId}/webhooks/{url}",
      { accountId, url },
      {},
      undefined
    );
  }

  /** Share file (POST /v1/tools/sharefile). */
  async toolsShareFile(
    file: Uint8Array,
    fileName = "upload.bin",
    mediaType = "application/octet-stream"
  ): Promise<ShareFileResponse> {
    const boundary = "----sakariSdkBoundary";
    const encoder = new TextEncoder();
    const head = encoder.encode(
      `--${boundary}\r\nContent-Disposition: form-data; name="media"; filename="${fileName}"\r\n` +
        `Content-Type: ${mediaType}\r\n\r\n`
    );
    const tail = encoder.encode(`\r\n--${boundary}--\r\n`);
    const payload = new Uint8Array(head.length + file.length + tail.length);
    payload.set(head, 0);
    payload.set(file, head.length);
    payload.set(tail, head.length + file.length);
    const url = buildUrl(this.baseUrl, "/v1/tools/sharefile", {});
    const response = await this.fetchFn(url, {
      method: "POST",
      headers: this.buildHeaders(new Uint8Array(), {
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
      }),
      body: payload,
    });
    const text = await response.text();
    const parsed: unknown = text.length > 0 ? JSON.parse(text) : undefined;
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
    }
    return parsed as ShareFileResponse;
  }
}

export function createClient(options: ClientOptions = {}): SakariClient {
  return new SakariClient(options);
}
