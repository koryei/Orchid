/**
 * Zero-dependency TypeScript SDK for the Google Mirror API
 * (`apisguru-apis-googleapis.com-mirror-v1-openapi`).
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
  {
    method: "POST",
    path: "/accounts/{userToken}/{accountType}/{accountName}",
    operationId: "mirror.accounts.insert",
  },
  { method: "GET", path: "/contacts", operationId: "mirror.contacts.list" },
  { method: "POST", path: "/contacts", operationId: "mirror.contacts.insert" },
  { method: "DELETE", path: "/contacts/{id}", operationId: "mirror.contacts.delete" },
  { method: "GET", path: "/contacts/{id}", operationId: "mirror.contacts.get" },
  { method: "PATCH", path: "/contacts/{id}", operationId: "mirror.contacts.patch" },
  { method: "PUT", path: "/contacts/{id}", operationId: "mirror.contacts.update" },
  { method: "GET", path: "/locations", operationId: "mirror.locations.list" },
  { method: "GET", path: "/locations/{id}", operationId: "mirror.locations.get" },
  { method: "GET", path: "/settings/{id}", operationId: "mirror.settings.get" },
  { method: "GET", path: "/subscriptions", operationId: "mirror.subscriptions.list" },
  { method: "POST", path: "/subscriptions", operationId: "mirror.subscriptions.insert" },
  { method: "DELETE", path: "/subscriptions/{id}", operationId: "mirror.subscriptions.delete" },
  { method: "PUT", path: "/subscriptions/{id}", operationId: "mirror.subscriptions.update" },
  { method: "GET", path: "/timeline", operationId: "mirror.timeline.list" },
  { method: "POST", path: "/timeline", operationId: "mirror.timeline.insert" },
  { method: "DELETE", path: "/timeline/{id}", operationId: "mirror.timeline.delete" },
  { method: "GET", path: "/timeline/{id}", operationId: "mirror.timeline.get" },
  { method: "PATCH", path: "/timeline/{id}", operationId: "mirror.timeline.patch" },
  { method: "PUT", path: "/timeline/{id}", operationId: "mirror.timeline.update" },
  {
    method: "GET",
    path: "/timeline/{itemId}/attachments",
    operationId: "mirror.timeline.attachments.list",
  },
  {
    method: "POST",
    path: "/timeline/{itemId}/attachments",
    operationId: "mirror.timeline.attachments.insert",
  },
  {
    method: "DELETE",
    path: "/timeline/{itemId}/attachments/{attachmentId}",
    operationId: "mirror.timeline.attachments.delete",
  },
  {
    method: "GET",
    path: "/timeline/{itemId}/attachments/{attachmentId}",
    operationId: "mirror.timeline.attachments.get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** An account credential stored by the Android Account Manager. */
export interface AuthToken {
  authToken?: string;
  type?: string;
}

/** Opaque key/value pair shipped with an account. */
export interface UserData {
  key?: string;
  value?: string;
}

/** Represents an account passed into the Account Manager on Glass. */
export interface Account {
  authTokens?: readonly AuthToken[];
  features?: readonly string[];
  password?: string;
  userData?: readonly UserData[];
}

/** Media content, such as a photo, that can be attached to a timeline item. */
export interface Attachment {
  contentType?: string;
  contentUrl?: string;
  id?: string;
  isProcessingContent?: boolean;
}

/** A list of Attachments returned by the attachments collection. */
export interface AttachmentsListResponse {
  items?: readonly Attachment[];
  kind?: string;
}

/** A single menu command that is part of a Contact. */
export interface Command {
  type?: string;
}

/** A person or group that can be used as a creator or a contact. */
export interface Contact {
  acceptCommands?: readonly Command[];
  acceptTypes?: readonly string[];
  displayName?: string;
  id?: string;
  imageUrls?: readonly string[];
  kind?: string;
  phoneNumber?: string;
  priority?: number;
  sharingFeatures?: readonly string[];
  source?: string;
  speakableName?: string;
  type?: string;
}

/** A list of Contacts returned by the contacts collection. */
export interface ContactsListResponse {
  items?: readonly Contact[];
  kind?: string;
}

/** A geographic location that can be associated with a timeline item. */
export interface Location {
  accuracy?: number;
  address?: string;
  displayName?: string;
  id?: string;
  kind?: string;
  latitude?: number;
  longitude?: number;
  timestamp?: string;
}

/** A list of Locations returned by the locations collection. */
export interface LocationsListResponse {
  items?: readonly Location[];
  kind?: string;
}

/** A single value that is part of a MenuItem. */
export interface MenuValue {
  displayName?: string;
  iconUrl?: string;
  state?: string;
}

/** A custom menu item that can be presented to the user by a timeline item. */
export interface MenuItem {
  action?: string;
  contextual_command?: string;
  id?: string;
  payload?: string;
  removeWhenSelected?: boolean;
  values?: readonly MenuValue[];
}

/** An action taken by the user that triggered a notification. */
export interface UserAction {
  payload?: string;
  type?: string;
}

/** A notification delivered by the API. */
export interface Notification {
  collection?: string;
  itemId?: string;
  operation?: string;
  userActions?: readonly UserAction[];
  userToken?: string;
  verifyToken?: string;
}

/** Controls how notifications for a timeline item are presented to the user. */
export interface NotificationConfig {
  deliveryTime?: string;
  level?: string;
}

/** A setting for Glass. */
export interface Setting {
  id?: string;
  kind?: string;
  value?: string;
}

/** A subscription to events on a collection. */
export interface Subscription {
  callbackUrl?: string;
  collection?: string;
  id?: string;
  kind?: string;
  notification?: Notification;
  operation?: readonly string[];
  updated?: string;
  userToken?: string;
  verifyToken?: string;
}

/** A list of Subscriptions returned by the subscription collection. */
export interface SubscriptionsListResponse {
  items?: readonly Subscription[];
  kind?: string;
}

/** Each item in the user's timeline. */
export interface TimelineItem {
  attachments?: readonly Attachment[];
  bundleId?: string;
  canonicalUrl?: string;
  created?: string;
  creator?: Contact;
  displayTime?: string;
  etag?: string;
  html?: string;
  id?: string;
  inReplyTo?: string;
  isBundleCover?: boolean;
  isDeleted?: boolean;
  isPinned?: boolean;
  kind?: string;
  location?: Location;
  menuItems?: readonly MenuItem[];
  notification?: NotificationConfig;
  pinScore?: number;
  recipients?: readonly Contact[];
  selfLink?: string;
  sourceItemId?: string;
  speakableText?: string;
  speakableType?: string;
  text?: string;
  title?: string;
  updated?: string;
}

/** A list of timeline items returned by the timeline collection. */
export interface TimelineListResponse {
  items?: readonly TimelineItem[];
  kind?: string;
  nextPageToken?: string;
}

/** Query parameters accepted by `GET /timeline`. */
export interface TimelineListQuery {
  bundleId?: string;
  includeDeleted?: boolean;
  maxResults?: number;
  orderBy?: "displayTime" | "writeTime";
  pageToken?: string;
  pinnedOnly?: boolean;
  sourceItemId?: string;
}

/** Common Google API query parameters shared by every operation. */
export interface CommonParams {
  alt?: "json";
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
}

/** Per-call options. */
export interface CallOptions extends CommonParams {
  signal?: AbortSignal;
}

/** Per-call options for operations that carry a request body. */
export interface BodyCallOptions extends CallOptions {
  contentType?: string;
}

/** Constructor options for {@link MirrorClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Common query parameters applied to every request. */
  defaults?: CommonParams;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/mirror/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const COMMON_PARAM_KEYS = [
  "alt",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "userIp",
] as const;

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const name of COMMON_PARAM_KEYS) {
    const value = params[name];
    if (value !== undefined) {
      query[name] = value;
    }
  }
  return query;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the Google Mirror API.
 *
 * @example
 * const client = new MirrorClient({ accessToken: token });
 * const timeline = await client.listTimeline({ maxResults: 10 });
 */
export class MirrorClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly defaults: CommonParams;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.defaults = options.defaults ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /accounts/{userToken}/{accountType}/{accountName}` - inserts a new account. */
  async insertAccount(
    userToken: string,
    accountType: string,
    accountName: string,
    account: Account,
    options: BodyCallOptions = {}
  ): Promise<Account> {
    return this.request<Account>(
      "POST",
      "/accounts/{userToken}/{accountType}/{accountName}",
      { userToken, accountType, accountName },
      account,
      options
    );
  }

  /** `GET /contacts` - retrieves a list of contacts for the authenticated user. */
  async listContacts(options: CallOptions = {}): Promise<ContactsListResponse> {
    return this.request<ContactsListResponse>("GET", "/contacts", {}, undefined, options);
  }

  /** `POST /contacts` - inserts a new contact. */
  async insertContact(contact: Contact, options: BodyCallOptions = {}): Promise<Contact> {
    return this.request<Contact>("POST", "/contacts", {}, contact, options);
  }

  /** `DELETE /contacts/{id}` - deletes a contact. */
  async deleteContact(id: string, options: CallOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/contacts/{id}", { id }, undefined, options);
  }

  /** `GET /contacts/{id}` - gets a single contact by ID. */
  async getContact(id: string, options: CallOptions = {}): Promise<Contact> {
    return this.request<Contact>("GET", "/contacts/{id}", { id }, undefined, options);
  }

  /** `PATCH /contacts/{id}` - updates a contact in place with patch semantics. */
  async patchContact(id: string, contact: Contact, options: BodyCallOptions = {}): Promise<Contact> {
    return this.request<Contact>("PATCH", "/contacts/{id}", { id }, contact, options);
  }

  /** `PUT /contacts/{id}` - updates a contact in place. */
  async updateContact(id: string, contact: Contact, options: BodyCallOptions = {}): Promise<Contact> {
    return this.request<Contact>("PUT", "/contacts/{id}", { id }, contact, options);
  }

  /** `GET /locations` - retrieves a list of locations for the user. */
  async listLocations(options: CallOptions = {}): Promise<LocationsListResponse> {
    return this.request<LocationsListResponse>("GET", "/locations", {}, undefined, options);
  }

  /** `GET /locations/{id}` - gets a single location by ID. */
  async getLocation(id: string, options: CallOptions = {}): Promise<Location> {
    return this.request<Location>("GET", "/locations/{id}", { id }, undefined, options);
  }

  /** `GET /settings/{id}` - gets a single setting by ID (`locale` or `timezone`). */
  async getSetting(id: string, options: CallOptions = {}): Promise<Setting> {
    return this.request<Setting>("GET", "/settings/{id}", { id }, undefined, options);
  }

  /** `GET /subscriptions` - retrieves a list of subscriptions. */
  async listSubscriptions(options: CallOptions = {}): Promise<SubscriptionsListResponse> {
    return this.request<SubscriptionsListResponse>(
      "GET",
      "/subscriptions",
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions` - creates a new subscription. */
  async insertSubscription(
    subscription: Subscription,
    options: BodyCallOptions = {}
  ): Promise<Subscription> {
    return this.request<Subscription>("POST", "/subscriptions", {}, subscription, options);
  }

  /** `DELETE /subscriptions/{id}` - deletes a subscription. */
  async deleteSubscription(id: string, options: CallOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/subscriptions/{id}", { id }, undefined, options);
  }

  /** `PUT /subscriptions/{id}` - updates an existing subscription in place. */
  async updateSubscription(
    id: string,
    subscription: Subscription,
    options: BodyCallOptions = {}
  ): Promise<Subscription> {
    return this.request<Subscription>(
      "PUT",
      "/subscriptions/{id}",
      { id },
      subscription,
      options
    );
  }

  /** `GET /timeline` - retrieves a list of timeline items, optionally filtered. */
  async listTimeline(
    query: TimelineListQuery = {},
    options: CallOptions = {}
  ): Promise<TimelineListResponse> {
    return this.request<TimelineListResponse>(
      "GET",
      "/timeline",
      {},
      undefined,
      options,
      { ...query }
    );
  }

  /** `POST /timeline` - inserts a new item into the timeline. */
  async insertTimelineItem(
    item: TimelineItem,
    options: BodyCallOptions = {}
  ): Promise<TimelineItem> {
    return this.request<TimelineItem>("POST", "/timeline", {}, item, options);
  }

  /** `DELETE /timeline/{id}` - deletes a timeline item. */
  async deleteTimelineItem(id: string, options: CallOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/timeline/{id}", { id }, undefined, options);
  }

  /** `GET /timeline/{id}` - gets a single timeline item by ID. */
  async getTimelineItem(id: string, options: CallOptions = {}): Promise<TimelineItem> {
    return this.request<TimelineItem>("GET", "/timeline/{id}", { id }, undefined, options);
  }

  /** `PATCH /timeline/{id}` - updates a timeline item in place with patch semantics. */
  async patchTimelineItem(
    id: string,
    item: TimelineItem,
    options: BodyCallOptions = {}
  ): Promise<TimelineItem> {
    return this.request<TimelineItem>("PATCH", "/timeline/{id}", { id }, item, options);
  }

  /** `PUT /timeline/{id}` - updates a timeline item in place. */
  async updateTimelineItem(
    id: string,
    item: TimelineItem,
    options: BodyCallOptions = {}
  ): Promise<TimelineItem> {
    return this.request<TimelineItem>("PUT", "/timeline/{id}", { id }, item, options);
  }

  /** `GET /timeline/{itemId}/attachments` - lists attachments of a timeline item. */
  async listAttachments(
    itemId: string,
    options: CallOptions = {}
  ): Promise<AttachmentsListResponse> {
    return this.request<AttachmentsListResponse>(
      "GET",
      "/timeline/{itemId}/attachments",
      { itemId },
      undefined,
      options
    );
  }

  /** `POST /timeline/{itemId}/attachments` - adds a new attachment to a timeline item. */
  async insertAttachment(
    itemId: string,
    attachment: Attachment,
    options: BodyCallOptions = {}
  ): Promise<Attachment> {
    return this.request<Attachment>(
      "POST",
      "/timeline/{itemId}/attachments",
      { itemId },
      attachment,
      options
    );
  }

  /** `DELETE /timeline/{itemId}/attachments/{attachmentId}` - deletes an attachment. */
  async deleteAttachment(
    itemId: string,
    attachmentId: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      "/timeline/{itemId}/attachments/{attachmentId}",
      { itemId, attachmentId },
      undefined,
      options
    );
  }

  /** `GET /timeline/{itemId}/attachments/{attachmentId}` - retrieves one attachment. */
  async getAttachment(
    itemId: string,
    attachmentId: string,
    options: CallOptions = {}
  ): Promise<Attachment> {
    return this.request<Attachment>(
      "GET",
      "/timeline/{itemId}/attachments/{attachmentId}",
      { itemId, attachmentId },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: CallOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const query = { ...commonQuery(this.defaults), ...commonQuery(options), ...extraQuery };
    const url = this.buildUrl(path, pathParams, query);
    const contentType = (options as BodyCallOptions).contentType ?? "application/json";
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", contentType);
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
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

/** Convenience factory mirroring `new MirrorClient(options)`. */
export function createClient(options: ClientOptions = {}): MirrorClient {
  return new MirrorClient(options);
}
