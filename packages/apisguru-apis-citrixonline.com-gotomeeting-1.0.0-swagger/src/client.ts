import {
  maskSecret,
  sanitizeHeader,
  sanitizePathValue,
  sanitizePayload,
  sanitizeQueryValue,
} from "./guard";

/**
 * Zero-dependency TypeScript SDK for the GoToMeeting API
 * (`apisguru-apis-citrixonline.com-gotomeeting-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The operation table below is the single source of truth: the exported
 * endpoint manifest, the typed surface and every request function are derived
 * from it, so the minified bundle stays tiny without losing an operation.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `operationId` → `METHOD /path` for 100% of the OpenAPI operations. */
const ROUTES: Readonly<Record<string, string>> = {
  getGroups: "GET /groups",
  getGroupAttendees: "GET /groups/{groupKey}/attendees",
  getGroupHistoricalMeetings: "GET /groups/{groupKey}/historicalMeetings",
  getGroupMeetings: "GET /groups/{groupKey}/meetings",
  getGroupOrganizers: "GET /groups/{groupKey}/organizers",
  createGroupOrganizer: "POST /groups/{groupKey}/organizers",
  getGroupUpcomingMeetings: "GET /groups/{groupKey}/upcomingMeetings",
  getHistoricalMeetings: "GET /historicalMeetings",
  getMeetings: "GET /meetings",
  createMeeting: "POST /meetings",
  deleteMeeting: "DELETE /meetings/{meetingId}",
  getMeeting: "GET /meetings/{meetingId}",
  updateMeeting: "PUT /meetings/{meetingId}",
  getMeetingAttendees: "GET /meetings/{meetingId}/attendees",
  startMeeting: "GET /meetings/{meetingId}/start",
  deleteOrganizerByEmail: "DELETE /organizers",
  getOrganizers: "GET /organizers",
  createOrganizer: "POST /organizers",
  deleteOrganizer: "DELETE /organizers/{organizerKey}",
  getOrganizer: "GET /organizers/{organizerKey}",
  updateOrganizer: "PUT /organizers/{organizerKey}",
  getOrganizerAttendees: "GET /organizers/{organizerKey}/attendees",
  getOrganizerHistoricalMeetings: "GET /organizers/{organizerKey}/historicalMeetings",
  getOrganizerMeetings: "GET /organizers/{organizerKey}/meetings",
  getOrganizerUpcomingMeetings: "GET /organizers/{organizerKey}/upcomingMeetings",
  getUpcomingMeetings: "GET /upcomingMeetings",
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(ROUTES).map(
  ([operationId, route]): EndpointSpec => {
    const cut = route.indexOf(" ");
    return { method: route.slice(0, cut), path: route.slice(cut + 1), operationId };
  }
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters of one operation: path placeholders, query keys and `body`. */
export type Params = Record<string, unknown>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** The meeting type. */
export type MeetingType = "immediate" | "recurring" | "scheduled";

/** The meeting status, i.e. whether the meeting is running or not. */
export type MeetingStatus = "ACTIVE" | "INACTIVE";

/** Product a GoToMeeting organizer can be provisioned for. */
export type Product = "G2M" | "G2T" | "G2W" | "OPENVOICE";

/** Status of an organizer or group. */
export type Status = "active" | "suspended";

/** Describes a collection of organizers categorized by department or job function. */
export interface Group {
  groupkey: number;
  groupName: string;
  parentKey: number;
  status: Status;
  numOrganizers: number;
}

/** Describes an organizer. */
export interface Organizer {
  lastName: string;
  groupId: number;
  groupName: string;
  status: Status;
  email: string;
  organizerKey: number;
  firstName: string;
  products: Product[];
  maxNumAttendeesAllowed: number;
}

/** Describes an organizer within a specified group. */
export interface OrganizerByGroup extends Organizer {}

/** Describes a newly created organizer. */
export interface OrganizerShort {
  key: number;
  email: string;
}

/** Describes the information required to create an organizer. */
export interface OrganizerReq {
  organizerEmail: string;
  firstName: string;
  lastName: string;
  productType: Product;
}

/** Describes the status of an organizer. */
export interface OrganizerStatus {
  productType?: Product;
  status?: "suspended";
}

/** Describes an attendee of a meeting instance held by an organizer within a group. */
export interface AttendeeByGroup {
  attendeeEmail: string;
  attendeeName: string;
  conferenceCallInfo: string;
  duration: number;
  email: string;
  endTime: string;
  firstName: string;
  groupName: string;
  joinTime: string;
  lastName: string;
  leaveTime: string;
  meetingId: string;
  meetingInstanceKey: number;
  meetingType: MeetingType;
  numAttendees: number;
  organizerKey: string;
  organizerkey: number;
  startTime: string;
  subject: string;
}

/** Describes an attendee of a specified meeting instance. */
export interface AttendeeByMeeting {
  attendeeEmail: string;
  attendeeName: string;
  conferenceCallInfo: string;
  duration: number;
  email: string;
  endTime: string;
  firstName: string;
  groupName: string;
  joinTime: string;
  lastName: string;
  leaveTime: string;
  meetingId: number;
  meetingInstanceKey: number;
  meetingType: MeetingType;
  name: string;
  numAttendees: number;
  organizerkey: number;
  startTime: string;
  subject: string;
}

/** Describes an attendee of a meeting instance held by a specified organizer. */
export interface AttendeeByOrganizer extends AttendeeByMeeting {
  newMeetingId: string;
}

/** Describes a historical meeting within specified dates. */
export interface HistoricalMeeting {
  startTime: string;
  lastName: string;
  duration: string;
  numAttendees: string;
  accountKey: string;
  email: string;
  sessionId: string;
  subject: string;
  locale: string;
  organizerKey: string;
  meetingId: string;
  meetingType: MeetingType;
  firstName: string;
  endTime: string;
  conferenceCallInfo: string;
}

/** Describes a historical meeting within specified dates for a specified group. */
export interface HistoricalMeetingByGroup {
  startTime: string;
  lastName: string;
  duration: string;
  numAttendees: string;
  accountKey: string;
  email: string;
  subject: string;
  locale: string;
  organizerKey: string;
  meetingId: string;
  meetingType: MeetingType;
  firstName: string;
  endTime: string;
  groupName: string;
}

/** Describes past meeting instance(s) held by an organizer within a specified group. */
export interface HistoryMeetingByGroup {
  lastName: string;
  groupName: string;
  numAttendees: number;
  subject: string;
  endTime: string;
  conferenceCallInfo: string;
  organizerkey: number;
  startTime: string;
  meetingInstanceKey: number;
  duration: string;
  email: string;
  organizerKey: string;
  meetingId: string;
  meetingType: MeetingType;
  firstName: string;
}

/** Describes a given meeting. */
export interface MeetingById {
  createTime: string;
  passwordRequired: boolean;
  status: MeetingStatus;
  subject: string;
  endTime: string;
  conferenceCallInfo: string;
  startTime: string;
  duration: number;
  maxParticipants: number;
  meetingId: number;
  meetingKey: number;
  meetingType: MeetingType;
  uniqueMeetingId: number;
}

/** Describes a meeting scheduled by a specified organizer. */
export interface MeetingByOrganizer {
  startTime: string;
  createTime: string;
  meetingid: number;
  maxParticipants: number;
  passwordRequired: boolean;
  status: MeetingStatus;
  subject: string;
  meetingType: MeetingType;
  endTime: string;
  uniqueMeetingId: number;
  conferenceCallInfo: string;
}

/** Describes a newly created meeting. */
export interface MeetingCreated {
  joinURL: string;
  meetingid: number;
  maxParticipants: number;
  uniqueMeetingId: number;
  conferenceCallInfo: string;
}

/** Describes a unique past meeting instance. */
export interface MeetingHistory {
  lastName: string;
  groupName: string;
  numAttendees: number;
  passwordRequired: boolean;
  status: string;
  subject: string;
  endTime: string;
  date: string;
  conferenceCallInfo: string;
  startTime: string;
  organizerkey: string;
  meetingInstanceKey: number;
  newOrganizerKey: string;
  duration: number;
  newMeetingId: string;
  sessionId: number;
  email: string;
  meetingId: number;
  organizerKey: string;
  meetingKey: number;
  meetingType: MeetingType;
  firstName: string;
  uniqueMeetingId: number;
}

/** Describes the information required to create a meeting. */
export interface MeetingReqCreate {
  subject: string;
  starttime: string;
  endtime: string;
  passwordrequired: boolean;
  conferencecallinfo: string;
  timezonekey: string;
  meetingtype: MeetingType;
}

/** Describes the information required to update a meeting. */
export interface MeetingReqUpdate extends MeetingReqCreate {}

/** Describes a scheduled meeting. */
export interface MeetingScheduled {
  startTime: string;
  createTime: string;
  meetingid: number;
  maxParticipants: number;
  passwordRequired: boolean;
  status: MeetingStatus;
  subject: string;
  meetingType: MeetingType;
  endTime: string;
  uniqueMeetingId: number;
  conferenceCallInfo: string;
}

/** Describes a meeting scheduled by an organizer within a specified group. */
export interface ScheduledMeetingByGroup {
  organizerkey: number;
  attendees: string;
  lastName: string;
  groupName: string;
  passwordRequired: boolean;
  email: string;
  subject: string;
  meetingId: string;
  organizerKey: string;
  meetingType: MeetingType;
  firstName: string;
  conferenceCallInfo: string;
}

/** Host URL that can be used to start a meeting. */
export interface StartUrl {
  hostURL: string;
}

/** Describes an upcoming meeting. */
export interface UpcomingMeeting {
  startTime: string;
  lastName: string;
  accountKey: string;
  passwordRequired: boolean;
  email: string;
  status: MeetingStatus;
  subject: string;
  locale: string;
  organizerKey: string;
  meetingId: string;
  meetingType: MeetingType;
  firstName: string;
  endTime: string;
  conferenceCallInfo: string;
}

/** Describes an upcoming meeting of a group. */
export interface UpcomingMeetingByGroup {
  startTime: string;
  lastName: string;
  accountKey: string;
  passwordRequired: boolean;
  email: string;
  subject: string;
  locale: string;
  organizerKey: string;
  meetingId: string;
  meetingType: MeetingType;
  firstName: string;
  endTime: string;
  groupName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent in the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://api.citrixonline.com/G2M/rest";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 60_000;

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

function fillPath(template: string, params: Params): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizePathValue(key, String(value));
  });
}

function retryAfterDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed surface of {@link OrchidClient}: one method per OpenAPI operation.
 * This is a type-only declaration, so it costs nothing in the bundle; the
 * runtime implementations are generated from the operation table.
 */
export interface OrchidClient {
  /** `GET /groups` */
  getGroups(o?: RequestOptions): Promise<Group[]>;
  /** `GET /groups/{groupKey}/attendees` */
  getGroupAttendees(p: { groupKey: number; startDate?: string; endDate?: string }, o?: RequestOptions): Promise<AttendeeByGroup[]>;
  /** `GET /groups/{groupKey}/historicalMeetings` */
  getGroupHistoricalMeetings(p: { groupKey: number; startDate: string; endDate: string }, o?: RequestOptions): Promise<HistoricalMeetingByGroup[]>;
  /** `GET /groups/{groupKey}/meetings` */
  getGroupMeetings(p: { groupKey: number; history: boolean; startDate: string; endDate: string }, o?: RequestOptions): Promise<HistoryMeetingByGroup[]>;
  /** `GET /groups/{groupKey}/organizers` */
  getGroupOrganizers(p: { groupKey: number }, o?: RequestOptions): Promise<OrganizerByGroup[]>;
  /** `POST /groups/{groupKey}/organizers` */
  createGroupOrganizer(p: { groupKey: number; body: OrganizerReq }, o?: RequestOptions): Promise<OrganizerShort[]>;
  /** `GET /groups/{groupKey}/upcomingMeetings` */
  getGroupUpcomingMeetings(p: { groupKey: number }, o?: RequestOptions): Promise<UpcomingMeetingByGroup[]>;
  /** `GET /historicalMeetings` */
  getHistoricalMeetings(p: { startDate: string; endDate: string }, o?: RequestOptions): Promise<HistoricalMeeting[]>;
  /** `GET /meetings` */
  getMeetings(p?: { history?: boolean; startDate?: string; endDate?: string }, o?: RequestOptions): Promise<MeetingHistory[]>;
  /** `POST /meetings` */
  createMeeting(p: { body: MeetingReqCreate }, o?: RequestOptions): Promise<MeetingCreated[]>;
  /** `DELETE /meetings/{meetingId}` */
  deleteMeeting(p: { meetingId: number }, o?: RequestOptions): Promise<void>;
  /** `GET /meetings/{meetingId}` */
  getMeeting(p: { meetingId: number }, o?: RequestOptions): Promise<MeetingById[]>;
  /** `PUT /meetings/{meetingId}` */
  updateMeeting(p: { meetingId: number; body: MeetingReqUpdate }, o?: RequestOptions): Promise<void>;
  /** `GET /meetings/{meetingId}/attendees` */
  getMeetingAttendees(p: { meetingId: number }, o?: RequestOptions): Promise<AttendeeByMeeting[]>;
  /** `GET /meetings/{meetingId}/start` */
  startMeeting(p: { meetingId: number }, o?: RequestOptions): Promise<StartUrl>;
  /** `DELETE /organizers` */
  deleteOrganizerByEmail(p: { email: string }, o?: RequestOptions): Promise<void>;
  /** `GET /organizers` */
  getOrganizers(p?: { email?: string }, o?: RequestOptions): Promise<Organizer[]>;
  /** `POST /organizers` */
  createOrganizer(p: { body: OrganizerReq }, o?: RequestOptions): Promise<OrganizerShort[]>;
  /** `DELETE /organizers/{organizerKey}` */
  deleteOrganizer(p: { organizerKey: number }, o?: RequestOptions): Promise<void>;
  /** `GET /organizers/{organizerKey}` */
  getOrganizer(p: { organizerKey: number }, o?: RequestOptions): Promise<Organizer[]>;
  /** `PUT /organizers/{organizerKey}` */
  updateOrganizer(p: { organizerKey: number; body: OrganizerStatus }, o?: RequestOptions): Promise<void>;
  /** `GET /organizers/{organizerKey}/attendees` */
  getOrganizerAttendees(p: { organizerKey: number; startDate: string; endDate: string }, o?: RequestOptions): Promise<AttendeeByOrganizer[]>;
  /** `GET /organizers/{organizerKey}/historicalMeetings` */
  getOrganizerHistoricalMeetings(p: { organizerKey: number; startDate: string; endDate: string }, o?: RequestOptions): Promise<HistoricalMeeting[]>;
  /** `GET /organizers/{organizerKey}/meetings` */
  getOrganizerMeetings(p: { organizerKey: number; scheduled?: boolean; history?: boolean; startDate?: string; endDate?: string }, o?: RequestOptions): Promise<MeetingByOrganizer[]>;
  /** `GET /organizers/{organizerKey}/upcomingMeetings` */
  getOrganizerUpcomingMeetings(p: { organizerKey: number }, o?: RequestOptions): Promise<UpcomingMeeting[]>;
  /** `GET /upcomingMeetings` */
  getUpcomingMeetings(o?: RequestOptions): Promise<UpcomingMeeting[]>;
}

/**
 * Typed client for the GoToMeeting API.
 *
 * Hardened against hostile input: URLs are origin-pinned (SSRF), path
 * parameters refuse traversal sequences, payloads drop prototype-polluting
 * keys, header values refuse CRLF injection, OAuth refreshes are single-flight,
 * and error messages never echo the access token.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOTOMEETING_TOKEN });
 * const groups = await client.getGroups();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /**
   * Refresh the OAuth access token. Concurrent callers share a single
   * in-flight refresh, so a token race can never trigger duplicate refreshes
   * or hand out a half-written token.
   */
  async refreshAccessToken(exchange: () => Promise<string>): Promise<string> {
    if (this.refreshPromise === null) {
      this.refreshPromise = exchange().finally((): void => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  /** Number of in-flight token refreshes (always 0 or 1, even under a race). */
  get pendingRefreshes(): number {
    return this.refreshPromise === null ? 0 : 1;
  }

  /**
   * Dispatch one operation by `operationId`. A `body` key is serialized as the
   * JSON request body; every other key fills a path placeholder or, when the
   * route has no such placeholder, becomes a query parameter.
   */
  async call<T>(operationId: string, params: Params, options: RequestOptions): Promise<T> {
    const route = ROUTES[operationId] ?? "";
    const cut = route.indexOf(" ");
    const template = route.slice(cut + 1);
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(params)) {
      if (key !== "body" && !template.includes(`{${key}}`)) {
        query[key] = value as QueryValue;
      }
    }
    return this.request<T>(route.slice(0, cut), fillPath(template, params), {
      query,
      body: params.body,
      signal: options.signal,
    });
  }

  private buildHeaders(body: unknown): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      const [name, safeValue] = sanitizeHeader(key, value);
      headers.set(name, safeValue);
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      const [, token] = sanitizeHeader("Authorization", this.accessToken);
      headers.set("Authorization", token);
    }
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private maskedMessage(message: string): string {
    return maskSecret(message, this.accessToken);
  }

  private async request<T>(
    method: string,
    path: string,
    init: { query?: Record<string, QueryValue>; body?: unknown; signal?: AbortSignal } = {}
  ): Promise<T> {
    const aborted = (): boolean => init.signal?.aborted === true;
    if (aborted()) {
      throw new Error(`Request aborted before dispatch: ${method} ${path}`);
    }
    const url = this.buildUrl(path, init.query);
    const payload = init.body === undefined ? undefined : sanitizePayload(init.body);
    const serialized = payload === undefined ? undefined : JSON.stringify(payload);
    const headers = this.buildHeaders(payload);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (aborted()) {
        throw new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: serialized,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryAfterDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          this.maskedMessage(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (aborted()) {
          throw new Error(`Request aborted: ${method} ${path}`);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (this.accessToken !== undefined && error instanceof Error) {
          throw new Error(this.maskedMessage(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** True when a value is a per-call options bag rather than operation params. */
function isOptions(value: unknown): value is RequestOptions {
  return (
    typeof value === "object" &&
    value !== null &&
    "signal" in value &&
    Object.keys(value).length === 1
  );
}

/** Attach the real implementation of every operation to the prototype. */
for (const operationId of Object.keys(ROUTES)) {
  Object.defineProperty(OrchidClient.prototype, operationId, {
    value: function dispatch(
      this: OrchidClient,
      params?: Params,
      options?: RequestOptions
    ): Promise<unknown> {
      return isOptions(params)
        ? this.call(operationId, {}, params)
        : this.call(operationId, params ?? {}, options ?? {});
    },
    writable: true,
    configurable: true,
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
