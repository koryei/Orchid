/**
 * Zero-dependency TypeScript SDK for the Twilio Proxy API (v1, 1.55.0).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. No runtime npm dependencies.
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

/** Configuration for {@link ProxyClient}. */
export interface ProxyClientConfig {
  baseUrl?: string;
  accountSid?: string;
  authToken?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ProxyApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ProxyApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://proxy.twilio.com";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

type QueryValue = string | number | boolean | undefined | null;
type QueryParams = Record<string, QueryValue>;
type FormFields = Record<string, unknown>;

interface CallParams {
  path?: Record<string, string>;
  query?: QueryParams;
  form?: FormFields;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return 50 * 2 ** attempt;
}

function fillPath(template: string, values: Record<string, string> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values === undefined ? undefined : values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function toQueryString(params: QueryParams | undefined): string {
  if (params === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    search.append(key, String(value));
  }
  const encoded = search.toString();
  return encoded.length === 0 ? "" : `?${encoded}`;
}

function toFormBody(fields: FormFields): string {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        form.append(key, typeof item === "string" ? item : JSON.stringify(item));
      }
    } else {
      form.append(key, typeof value === "string" ? value : JSON.stringify(value));
    }
  }
  return form.toString();
}

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export type GeoMatchLevel = "area-code" | "overlay" | "radius" | "country";
export type NumberSelectionBehavior = "avoid-sticky" | "prefer-sticky";
export type SessionMode = "message-only" | "voice-only" | "voice-and-message";
export type SessionStatus = "open" | "in-progress" | "closed" | "failed" | "unknown";
export type InteractionType = "message" | "voice" | "unknown";
export type InteractionResourceStatus =
  | "accepted"
  | "answered"
  | "busy"
  | "canceled"
  | "completed"
  | "deleted"
  | "delivered"
  | "delivery-unknown"
  | "failed"
  | "in-progress"
  | "initiated"
  | "no-answer"
  | "queued"
  | "received"
  | "receiving"
  | "ringing"
  | "scheduled"
  | "sending"
  | "sent"
  | "undelivered"
  | "unknown";

// ---------------------------------------------------------------------------
// Resources
// ---------------------------------------------------------------------------

export interface ListMeta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

export interface Service {
  account_sid?: string | null;
  callback_url?: string | null;
  chat_instance_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  default_ttl?: number | null;
  geo_match_level?: GeoMatchLevel | null;
  intercept_callback_url?: string | null;
  links?: JsonObject | null;
  number_selection_behavior?: NumberSelectionBehavior | null;
  out_of_session_callback_url?: string | null;
  sid?: string | null;
  unique_name?: string | null;
  url?: string | null;
}

export interface PhoneNumberCapabilities {
  fax?: boolean;
  mms?: boolean;
  sms?: boolean;
  voice?: boolean;
}

export interface PhoneNumber {
  account_sid?: string | null;
  capabilities?: PhoneNumberCapabilities | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  in_use?: number | null;
  is_reserved?: boolean | null;
  iso_country?: string | null;
  phone_number?: string | null;
  service_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

export interface Session {
  account_sid?: string | null;
  closed_reason?: string | null;
  date_created?: string | null;
  date_ended?: string | null;
  date_expiry?: string | null;
  date_last_interaction?: string | null;
  date_started?: string | null;
  date_updated?: string | null;
  links?: JsonObject | null;
  mode?: SessionMode | null;
  service_sid?: string | null;
  sid?: string | null;
  status?: SessionStatus | null;
  ttl?: number | null;
  unique_name?: string | null;
  url?: string | null;
}

export interface Interaction {
  account_sid?: string | null;
  data?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  inbound_participant_sid?: string | null;
  inbound_resource_sid?: string | null;
  inbound_resource_status?: InteractionResourceStatus | null;
  inbound_resource_type?: string | null;
  inbound_resource_url?: string | null;
  outbound_participant_sid?: string | null;
  outbound_resource_sid?: string | null;
  outbound_resource_status?: InteractionResourceStatus | null;
  outbound_resource_type?: string | null;
  outbound_resource_url?: string | null;
  service_sid?: string | null;
  session_sid?: string | null;
  sid?: string | null;
  type?: InteractionType | null;
  url?: string | null;
}

export interface Participant {
  account_sid?: string | null;
  date_created?: string | null;
  date_deleted?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  identifier?: string | null;
  links?: JsonObject | null;
  proxy_identifier?: string | null;
  proxy_identifier_sid?: string | null;
  service_sid?: string | null;
  session_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

export interface MessageInteraction {
  account_sid?: string | null;
  data?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  inbound_participant_sid?: string | null;
  inbound_resource_sid?: string | null;
  inbound_resource_status?: InteractionResourceStatus | null;
  inbound_resource_type?: string | null;
  inbound_resource_url?: string | null;
  outbound_participant_sid?: string | null;
  outbound_resource_sid?: string | null;
  outbound_resource_status?: InteractionResourceStatus | null;
  outbound_resource_type?: string | null;
  outbound_resource_url?: string | null;
  participant_sid?: string | null;
  service_sid?: string | null;
  session_sid?: string | null;
  sid?: string | null;
  type?: InteractionType | null;
  url?: string | null;
}

export interface ShortCode {
  account_sid?: string | null;
  capabilities?: PhoneNumberCapabilities | null;
  date_created?: string | null;
  date_updated?: string | null;
  is_reserved?: boolean | null;
  iso_country?: string | null;
  service_sid?: string | null;
  short_code?: string | null;
  sid?: string | null;
  url?: string | null;
}

// ---------------------------------------------------------------------------
// List responses
// ---------------------------------------------------------------------------

export interface ServiceList {
  meta?: ListMeta;
  services?: Service[];
}

export interface PhoneNumberList {
  meta?: ListMeta;
  phone_numbers?: PhoneNumber[];
}

export interface SessionList {
  meta?: ListMeta;
  sessions?: Session[];
}

export interface InteractionList {
  meta?: ListMeta;
  interactions?: Interaction[];
}

export interface ParticipantList {
  meta?: ListMeta;
  participants?: Participant[];
}

export interface MessageInteractionList {
  meta?: ListMeta;
  interactions?: MessageInteraction[];
}

export interface ShortCodeList {
  meta?: ListMeta;
  short_codes?: ShortCode[];
}

// ---------------------------------------------------------------------------
// Request payloads
// ---------------------------------------------------------------------------

export interface PageParams {
  pageSize?: number;
  page?: number;
  pageToken?: string;
}

export interface CreateServiceRequest {
  UniqueName: string;
  CallbackUrl?: string;
  ChatInstanceSid?: string;
  DefaultTtl?: number;
  GeoMatchLevel?: GeoMatchLevel;
  InterceptCallbackUrl?: string;
  NumberSelectionBehavior?: NumberSelectionBehavior;
  OutOfSessionCallbackUrl?: string;
}

export interface UpdateServiceRequest {
  CallbackUrl?: string;
  ChatInstanceSid?: string;
  DefaultTtl?: number;
  GeoMatchLevel?: GeoMatchLevel;
  InterceptCallbackUrl?: string;
  NumberSelectionBehavior?: NumberSelectionBehavior;
  OutOfSessionCallbackUrl?: string;
  UniqueName?: string;
}

export interface CreatePhoneNumberRequest {
  IsReserved?: boolean;
  PhoneNumber?: string;
  Sid?: string;
}

export interface UpdatePhoneNumberRequest {
  IsReserved?: boolean;
}

export interface CreateSessionRequest {
  DateExpiry?: string;
  Mode?: SessionMode;
  Participants?: unknown[];
  Status?: SessionStatus;
  Ttl?: number;
  UniqueName?: string;
}

export interface UpdateSessionRequest {
  DateExpiry?: string;
  Status?: SessionStatus;
  Ttl?: number;
}

export interface CreateParticipantRequest {
  Identifier: string;
  FriendlyName?: string;
  ProxyIdentifier?: string;
  ProxyIdentifierSid?: string;
}

export interface CreateMessageInteractionRequest {
  Body?: string;
  MediaUrl?: string[];
}

export interface CreateShortCodeRequest {
  Sid: string;
}

export interface UpdateShortCodeRequest {
  IsReserved?: boolean;
}

// ---------------------------------------------------------------------------
// Endpoint manifest
// ---------------------------------------------------------------------------

/** Every (method, path) pair exposed by this SDK: 100% of the OpenAPI spec. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/v1/Services", operationId: "ListService" },
  { method: "POST", path: "/v1/Services", operationId: "CreateService" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/PhoneNumbers", operationId: "ListPhoneNumber" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/PhoneNumbers", operationId: "CreatePhoneNumber" },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}",
    operationId: "DeletePhoneNumber",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}",
    operationId: "FetchPhoneNumber",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}",
    operationId: "UpdatePhoneNumber",
  },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Sessions", operationId: "ListSession" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Sessions", operationId: "CreateSession" },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions",
    operationId: "ListInteraction",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid}",
    operationId: "DeleteInteraction",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid}",
    operationId: "FetchInteraction",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants",
    operationId: "ListParticipant",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants",
    operationId: "CreateParticipant",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions",
    operationId: "ListMessageInteraction",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions",
    operationId: "CreateMessageInteraction",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions/{Sid}",
    operationId: "FetchMessageInteraction",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid}",
    operationId: "DeleteParticipant",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid}",
    operationId: "FetchParticipant",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Sessions/{Sid}",
    operationId: "DeleteSession",
  },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Sessions/{Sid}", operationId: "FetchSession" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Sessions/{Sid}", operationId: "UpdateSession" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/ShortCodes", operationId: "ListShortCode" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/ShortCodes", operationId: "CreateShortCode" },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}",
    operationId: "DeleteShortCode",
  },
  { method: "GET", path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}", operationId: "FetchShortCode" },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}",
    operationId: "UpdateShortCode",
  },
  { method: "DELETE", path: "/v1/Services/{Sid}", operationId: "DeleteService" },
  { method: "GET", path: "/v1/Services/{Sid}", operationId: "FetchService" },
  { method: "POST", path: "/v1/Services/{Sid}", operationId: "UpdateService" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

/**
 * Client for the Twilio Proxy API v1.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in {@link ProxyClient.request} so every endpoint method stays a
 * one-liner.
 */
export class ProxyClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;

  constructor(config: ProxyClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.accountSid = config.accountSid;
    this.authToken = config.authToken;
  }

  /** Resolves an endpoint path (plus optional query) against the base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}${toQueryString(query)}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  private async request<T>(method: string, template: string, params: CallParams = {}): Promise<T> {
    const path = fillPath(template, params.path);
    const url = this.buildUrl(path, params.query);
    const formBody = params.form === undefined ? undefined : toFormBody(params.form);
    const external = params.signal ?? this.signal;
    let lastError: unknown = new Error(`Request failed: ${method} ${path}`);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (this.accountSid !== undefined && this.authToken !== undefined) {
          headers.set("Authorization", `Basic ${btoa(`${this.accountSid}:${this.authToken}`)}`);
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, value);
        }
        if (formBody !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: formBody,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ProxyApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ProxyApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  // -- Services ------------------------------------------------------------

  listServices(params: PageParams = {}, options?: RequestOptions): Promise<ServiceList> {
    return this.request("GET", "/v1/Services", {
      query: { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  createService(body: CreateServiceRequest, options?: RequestOptions): Promise<Service> {
    return this.request("POST", "/v1/Services", {
      form: { ...body },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  fetchService(sid: string, options?: RequestOptions): Promise<Service> {
    return this.request("GET", "/v1/Services/{Sid}", {
      path: { Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  updateService(sid: string, body: UpdateServiceRequest, options?: RequestOptions): Promise<Service> {
    return this.request("POST", "/v1/Services/{Sid}", {
      path: { Sid: sid },
      form: { ...body },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  deleteService(sid: string, options?: RequestOptions): Promise<void> {
    return this.request("DELETE", "/v1/Services/{Sid}", {
      path: { Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  // -- Phone numbers -------------------------------------------------------

  listPhoneNumbers(
    serviceSid: string,
    params: PageParams = {},
    options?: RequestOptions
  ): Promise<PhoneNumberList> {
    return this.request("GET", "/v1/Services/{ServiceSid}/PhoneNumbers", {
      path: { ServiceSid: serviceSid },
      query: { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  createPhoneNumber(
    serviceSid: string,
    body: CreatePhoneNumberRequest = {},
    options?: RequestOptions
  ): Promise<PhoneNumber> {
    return this.request("POST", "/v1/Services/{ServiceSid}/PhoneNumbers", {
      path: { ServiceSid: serviceSid },
      form: { ...body },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  fetchPhoneNumber(serviceSid: string, sid: string, options?: RequestOptions): Promise<PhoneNumber> {
    return this.request("GET", "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}", {
      path: { ServiceSid: serviceSid, Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  updatePhoneNumber(
    serviceSid: string,
    sid: string,
    body: UpdatePhoneNumberRequest = {},
    options?: RequestOptions
  ): Promise<PhoneNumber> {
    return this.request("POST", "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}", {
      path: { ServiceSid: serviceSid, Sid: sid },
      form: { ...body },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  deletePhoneNumber(serviceSid: string, sid: string, options?: RequestOptions): Promise<void> {
    return this.request("DELETE", "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}", {
      path: { ServiceSid: serviceSid, Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  // -- Sessions ------------------------------------------------------------

  listSessions(
    serviceSid: string,
    params: PageParams = {},
    options?: RequestOptions
  ): Promise<SessionList> {
    return this.request("GET", "/v1/Services/{ServiceSid}/Sessions", {
      path: { ServiceSid: serviceSid },
      query: { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  createSession(
    serviceSid: string,
    body: CreateSessionRequest = {},
    options?: RequestOptions
  ): Promise<Session> {
    return this.request("POST", "/v1/Services/{ServiceSid}/Sessions", {
      path: { ServiceSid: serviceSid },
      form: { ...body },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  fetchSession(serviceSid: string, sid: string, options?: RequestOptions): Promise<Session> {
    return this.request("GET", "/v1/Services/{ServiceSid}/Sessions/{Sid}", {
      path: { ServiceSid: serviceSid, Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  updateSession(
    serviceSid: string,
    sid: string,
    body: UpdateSessionRequest = {},
    options?: RequestOptions
  ): Promise<Session> {
    return this.request("POST", "/v1/Services/{ServiceSid}/Sessions/{Sid}", {
      path: { ServiceSid: serviceSid, Sid: sid },
      form: { ...body },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  deleteSession(serviceSid: string, sid: string, options?: RequestOptions): Promise<void> {
    return this.request("DELETE", "/v1/Services/{ServiceSid}/Sessions/{Sid}", {
      path: { ServiceSid: serviceSid, Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  // -- Interactions --------------------------------------------------------

  listInteractions(
    serviceSid: string,
    sessionSid: string,
    params: PageParams = {},
    options?: RequestOptions
  ): Promise<InteractionList> {
    return this.request("GET", "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions", {
      path: { ServiceSid: serviceSid, SessionSid: sessionSid },
      query: { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  fetchInteraction(
    serviceSid: string,
    sessionSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<Interaction> {
    return this.request("GET", "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid}", {
      path: { ServiceSid: serviceSid, SessionSid: sessionSid, Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  deleteInteraction(
    serviceSid: string,
    sessionSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.request(
      "DELETE",
      "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid}",
      {
        path: { ServiceSid: serviceSid, SessionSid: sessionSid, Sid: sid },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  // -- Participants --------------------------------------------------------

  listParticipants(
    serviceSid: string,
    sessionSid: string,
    params: PageParams = {},
    options?: RequestOptions
  ): Promise<ParticipantList> {
    return this.request("GET", "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants", {
      path: { ServiceSid: serviceSid, SessionSid: sessionSid },
      query: { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  createParticipant(
    serviceSid: string,
    sessionSid: string,
    body: CreateParticipantRequest,
    options?: RequestOptions
  ): Promise<Participant> {
    return this.request("POST", "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants", {
      path: { ServiceSid: serviceSid, SessionSid: sessionSid },
      form: { ...body },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  fetchParticipant(
    serviceSid: string,
    sessionSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<Participant> {
    return this.request("GET", "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid}", {
      path: { ServiceSid: serviceSid, SessionSid: sessionSid, Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  deleteParticipant(
    serviceSid: string,
    sessionSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.request(
      "DELETE",
      "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid}",
      {
        path: { ServiceSid: serviceSid, SessionSid: sessionSid, Sid: sid },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  // -- Message interactions ------------------------------------------------

  listMessageInteractions(
    serviceSid: string,
    sessionSid: string,
    participantSid: string,
    params: PageParams = {},
    options?: RequestOptions
  ): Promise<MessageInteractionList> {
    return this.request(
      "GET",
      "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions",
      {
        path: { ServiceSid: serviceSid, SessionSid: sessionSid, ParticipantSid: participantSid },
        query: { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  createMessageInteraction(
    serviceSid: string,
    sessionSid: string,
    participantSid: string,
    body: CreateMessageInteractionRequest = {},
    options?: RequestOptions
  ): Promise<MessageInteraction> {
    return this.request(
      "POST",
      "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions",
      {
        path: { ServiceSid: serviceSid, SessionSid: sessionSid, ParticipantSid: participantSid },
        form: { ...body },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  fetchMessageInteraction(
    serviceSid: string,
    sessionSid: string,
    participantSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<MessageInteraction> {
    return this.request(
      "GET",
      "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions/{Sid}",
      {
        path: {
          ServiceSid: serviceSid,
          SessionSid: sessionSid,
          ParticipantSid: participantSid,
          Sid: sid,
        },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  // -- Short codes ---------------------------------------------------------

  listShortCodes(
    serviceSid: string,
    params: PageParams = {},
    options?: RequestOptions
  ): Promise<ShortCodeList> {
    return this.request("GET", "/v1/Services/{ServiceSid}/ShortCodes", {
      path: { ServiceSid: serviceSid },
      query: { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  createShortCode(
    serviceSid: string,
    body: CreateShortCodeRequest,
    options?: RequestOptions
  ): Promise<ShortCode> {
    return this.request("POST", "/v1/Services/{ServiceSid}/ShortCodes", {
      path: { ServiceSid: serviceSid },
      form: { ...body },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  fetchShortCode(serviceSid: string, sid: string, options?: RequestOptions): Promise<ShortCode> {
    return this.request("GET", "/v1/Services/{ServiceSid}/ShortCodes/{Sid}", {
      path: { ServiceSid: serviceSid, Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  updateShortCode(
    serviceSid: string,
    sid: string,
    body: UpdateShortCodeRequest = {},
    options?: RequestOptions
  ): Promise<ShortCode> {
    return this.request("POST", "/v1/Services/{ServiceSid}/ShortCodes/{Sid}", {
      path: { ServiceSid: serviceSid, Sid: sid },
      form: { ...body },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  deleteShortCode(serviceSid: string, sid: string, options?: RequestOptions): Promise<void> {
    return this.request("DELETE", "/v1/Services/{ServiceSid}/ShortCodes/{Sid}", {
      path: { ServiceSid: serviceSid, Sid: sid },
      headers: options?.headers,
      signal: options?.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ProxyClientConfig = {}): ProxyClient {
  return new ProxyClient(config);
}
