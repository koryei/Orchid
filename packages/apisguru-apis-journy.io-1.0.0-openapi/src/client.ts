/**
 * Zero-dependency TypeScript SDK for the journy.io API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/accounts", operationId: "deleteAccount" },
  { method: "POST", path: "/accounts/upsert", operationId: "upsertAccount" },
  { method: "POST", path: "/accounts/users/add", operationId: "addUserToAccount" },
  { method: "POST", path: "/accounts/users/remove", operationId: "removeUserFromAccount" },
  { method: "GET", path: "/events", operationId: "getEvents" },
  { method: "POST", path: "/events", operationId: "trackJourneyEvent" },
  { method: "POST", path: "/link", operationId: "link" },
  { method: "GET", path: "/properties/accounts", operationId: "getAccountProperties" },
  { method: "GET", path: "/properties/users", operationId: "getUserProperties" },
  { method: "GET", path: "/segments/accounts", operationId: "getAccountSegments" },
  { method: "GET", path: "/segments/users", operationId: "getUserSegments" },
  { method: "POST", path: "/track", operationId: "trackEvent" },
  { method: "GET", path: "/tracking/snippet", operationId: "getTrackingSnippet" },
  { method: "DELETE", path: "/users", operationId: "deleteUser" },
  { method: "POST", path: "/users/upsert", operationId: "upsertUser" },
  { method: "GET", path: "/validate", operationId: "getValidity" },
];

export type PropertyValue = string | number | boolean | string[] | null;
export type Properties = Record<string, PropertyValue>;
export type Metadata = Record<string, string | number | boolean>;

export interface AccountIdentification {
  accountId?: string;
  domain?: string;
}

export interface UserIdentification {
  userId?: string;
  email?: string;
}

export interface EventIdentification {
  account?: AccountIdentification;
  user?: UserIdentification;
}

export interface IdentificationPayload<TIdentification> {
  identification: TIdentification;
}

export interface AccountPayload {
  identification: AccountIdentification;
  properties?: Properties;
}

export interface UserPayload {
  identification: UserIdentification;
  properties?: Properties;
}

export interface AccountUsersPayload {
  account: AccountIdentification;
  users: Array<{ identification: UserIdentification }>;
}

export interface LinkPayload {
  deviceId: string;
  identification: UserIdentification;
}

export interface EventPayload {
  identification: EventIdentification;
  name: string;
  metadata?: Metadata;
  triggeredAt?: string;
}

export interface TrackingSnippetParams {
  domain: string;
}

export interface Meta {
  requestId: string;
  status: number;
}

export interface ApiMessage {
  meta?: Meta;
  message?: string;
}

export interface UpsertMessage extends ApiMessage {
  rejected?: Record<string, string>;
}

export interface EventSummary {
  id: string;
  name: string;
  group: { id: string; name: string };
}

export interface EventList {
  meta?: Meta;
  data: EventSummary[];
}

export interface PropertySummary {
  name: string;
  label: string;
  isComputed: boolean;
  group?: { id: string; name: string };
}

export interface PropertyList {
  meta?: Meta;
  data: PropertySummary[];
}

export interface SegmentSummary {
  id: string;
  name: string;
}

export interface SegmentList {
  meta?: Meta;
  data: SegmentSummary[];
}

export interface TrackingSnippet {
  domain: string;
  snippet: string;
}

export interface TrackingSnippetResult {
  meta?: Meta;
  data: TrackingSnippet;
}

export interface ApiKeyDetails {
  permissions: string[];
}

export interface ValidityResult {
  meta?: Meta;
  data: ApiKeyDetails;
}

export interface ClientOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface RequestOptions {
  query?: Record<string, string | undefined>;
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://api.journy.io";
const RETRYABLE_STATUSES: readonly number[] = [429, 502, 503, 504];

function resolveUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined> = {}
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (path.includes("..")) {
    throw new Error("Path traversal is not allowed");
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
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

function parseJson(text: string): { parsed: boolean; value: unknown } {
  if (text.length === 0) {
    return { parsed: true, value: undefined };
  }
  try {
    return { parsed: true, value: JSON.parse(text) as unknown };
  } catch {
    return { parsed: false, value: text };
  }
}

function errorMessage(status: number, body: unknown): string {
  if (body !== null && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return `HTTP ${status}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class JournyClient {
  private readonly apiKey: string | undefined;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = header === null ? 0 : Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async send(method: string, path: string, options: RequestOptions = {}): Promise<unknown> {
    const url = resolveUrl(this.baseUrl, path, options.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined) {
      headers.set("X-Api-Key", sanitizeHeaderValue(this.apiKey));
    }
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      init.body = JSON.stringify(options.body);
    }

    let lastError: unknown = new Error("Request failed");
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { ...init, signal: controller.signal });
        const text = await response.text();
        const body = parseJson(text);
        if (response.ok) {
          if (!body.parsed) {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
          }
          return body.value;
        }
        if (RETRYABLE_STATUSES.includes(response.status) && attempt < this.maxRetries) {
          await delay(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(errorMessage(response.status, body.value), response.status, body.value);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const result = await this.send(method, path, options);
    return result as T;
  }

  /** Delete an account (DELETE /accounts). */
  deleteAccount(payload: IdentificationPayload<AccountIdentification>): Promise<ApiMessage> {
    return this.request<ApiMessage>("DELETE", "/accounts", { body: payload });
  }

  /** Create or update an account (POST /accounts/upsert). */
  upsertAccount(payload: AccountPayload): Promise<UpsertMessage> {
    return this.request<UpsertMessage>("POST", "/accounts/upsert", { body: payload });
  }

  /** Add users to an account (POST /accounts/users/add). */
  addUserToAccount(payload: AccountUsersPayload): Promise<ApiMessage> {
    return this.request<ApiMessage>("POST", "/accounts/users/add", { body: payload });
  }

  /** Remove users from an account (POST /accounts/users/remove). */
  async removeUserFromAccount(payload: AccountUsersPayload): Promise<void> {
    await this.send("POST", "/accounts/users/remove", { body: payload });
  }

  /** List events (GET /events). */
  getEvents(): Promise<EventList> {
    return this.request<EventList>("GET", "/events");
  }

  /** Track an event through the deprecated endpoint (POST /events). */
  trackJourneyEvent(payload: EventPayload): Promise<ApiMessage> {
    return this.request<ApiMessage>("POST", "/events", { body: payload });
  }

  /** Link web activity to a user (POST /link). */
  link(payload: LinkPayload): Promise<ApiMessage> {
    return this.request<ApiMessage>("POST", "/link", { body: payload });
  }

  /** List account properties (GET /properties/accounts). */
  getAccountProperties(): Promise<PropertyList> {
    return this.request<PropertyList>("GET", "/properties/accounts");
  }

  /** List user properties (GET /properties/users). */
  getUserProperties(): Promise<PropertyList> {
    return this.request<PropertyList>("GET", "/properties/users");
  }

  /** List account segments (GET /segments/accounts). */
  getAccountSegments(): Promise<SegmentList> {
    return this.request<SegmentList>("GET", "/segments/accounts");
  }

  /** List user segments (GET /segments/users). */
  getUserSegments(): Promise<SegmentList> {
    return this.request<SegmentList>("GET", "/segments/users");
  }

  /** Track an event for a user or an account (POST /track). */
  trackEvent(payload: EventPayload): Promise<ApiMessage> {
    return this.request<ApiMessage>("POST", "/track", { body: payload });
  }

  /** Get the tracking snippet for a website (GET /tracking/snippet). */
  getTrackingSnippet(params: TrackingSnippetParams): Promise<TrackingSnippetResult> {
    return this.request<TrackingSnippetResult>("GET", "/tracking/snippet", {
      query: { domain: params.domain },
    });
  }

  /** Delete a user (DELETE /users). */
  deleteUser(payload: IdentificationPayload<UserIdentification>): Promise<ApiMessage> {
    return this.request<ApiMessage>("DELETE", "/users", { body: payload });
  }

  /** Create or update a user (POST /users/upsert). */
  upsertUser(payload: UserPayload): Promise<UpsertMessage> {
    return this.request<UpsertMessage>("POST", "/users/upsert", { body: payload });
  }

  /** Validate the API key and read its permissions (GET /validate). */
  getValidity(): Promise<ValidityResult> {
    return this.request<ValidityResult>("GET", "/validate");
  }
}

export function createClient(options: ClientOptions = {}): JournyClient {
  return new JournyClient(options);
}
