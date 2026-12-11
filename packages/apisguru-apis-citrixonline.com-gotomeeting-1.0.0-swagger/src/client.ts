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
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/groups", operationId: "getGroups" },
  { method: "GET", path: "/groups/{groupKey}/attendees", operationId: "getGroupAttendees" },
  { method: "GET", path: "/groups/{groupKey}/historicalMeetings", operationId: "getGroupHistoricalMeetings" },
  { method: "GET", path: "/groups/{groupKey}/meetings", operationId: "getGroupMeetings" },
  { method: "GET", path: "/groups/{groupKey}/organizers", operationId: "getGroupOrganizers" },
  { method: "POST", path: "/groups/{groupKey}/organizers", operationId: "createGroupOrganizer" },
  { method: "GET", path: "/groups/{groupKey}/upcomingMeetings", operationId: "getGroupUpcomingMeetings" },
  { method: "GET", path: "/historicalMeetings", operationId: "getHistoricalMeetings" },
  { method: "GET", path: "/meetings", operationId: "getMeetings" },
  { method: "POST", path: "/meetings", operationId: "createMeeting" },
  { method: "DELETE", path: "/meetings/{meetingId}", operationId: "deleteMeeting" },
  { method: "GET", path: "/meetings/{meetingId}", operationId: "getMeeting" },
  { method: "PUT", path: "/meetings/{meetingId}", operationId: "updateMeeting" },
  { method: "GET", path: "/meetings/{meetingId}/attendees", operationId: "getMeetingAttendees" },
  { method: "GET", path: "/meetings/{meetingId}/start", operationId: "startMeeting" },
  { method: "DELETE", path: "/organizers", operationId: "deleteOrganizerByEmail" },
  { method: "GET", path: "/organizers", operationId: "getOrganizers" },
  { method: "POST", path: "/organizers", operationId: "createOrganizer" },
  { method: "DELETE", path: "/organizers/{organizerKey}", operationId: "deleteOrganizer" },
  { method: "GET", path: "/organizers/{organizerKey}", operationId: "getOrganizer" },
  { method: "PUT", path: "/organizers/{organizerKey}", operationId: "updateOrganizer" },
  { method: "GET", path: "/organizers/{organizerKey}/attendees", operationId: "getOrganizerAttendees" },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/historicalMeetings",
    operationId: "getOrganizerHistoricalMeetings",
  },
  { method: "GET", path: "/organizers/{organizerKey}/meetings", operationId: "getOrganizerMeetings" },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/upcomingMeetings",
    operationId: "getOrganizerUpcomingMeetings",
  },
  { method: "GET", path: "/upcomingMeetings", operationId: "getUpcomingMeetings" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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
export interface OrganizerByGroup {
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
export interface AttendeeByOrganizer {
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
  newMeetingId: string;
  numAttendees: number;
  organizerkey: number;
  startTime: string;
  subject: string;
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
export interface MeetingReqUpdate {
  subject: string;
  starttime: string;
  endtime: string;
  passwordrequired: boolean;
  conferencecallinfo: string;
  timezonekey: string;
  meetingtype: MeetingType;
}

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

function fillPath(template: string, params: Record<string, string | number>): string {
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

  /** `GET /groups` — list all groups of the account. */
  async getGroups(options: RequestOptions = {}): Promise<Group[]> {
    return this.request<Group[]>("GET", "/groups", { signal: options.signal });
  }

  /** `GET /groups/{groupKey}/attendees` — attendees of all meetings in a group. */
  async getGroupAttendees(
    params: { groupKey: number; startDate?: string; endDate?: string },
    options: RequestOptions = {}
  ): Promise<AttendeeByGroup[]> {
    return this.request<AttendeeByGroup[]>(
      "GET",
      fillPath("/groups/{groupKey}/attendees", { groupKey: params.groupKey }),
      { query: { startDate: params.startDate, endDate: params.endDate }, signal: options.signal }
    );
  }

  /** `GET /groups/{groupKey}/historicalMeetings` — historical meetings of a group. */
  async getGroupHistoricalMeetings(
    params: { groupKey: number; startDate: string; endDate: string },
    options: RequestOptions = {}
  ): Promise<HistoricalMeetingByGroup[]> {
    return this.request<HistoricalMeetingByGroup[]>(
      "GET",
      fillPath("/groups/{groupKey}/historicalMeetings", { groupKey: params.groupKey }),
      { query: { startDate: params.startDate, endDate: params.endDate }, signal: options.signal }
    );
  }

  /** `GET /groups/{groupKey}/meetings` — deprecated grouped meeting history. */
  async getGroupMeetings(
    params: { groupKey: number; history: boolean; startDate: string; endDate: string },
    options: RequestOptions = {}
  ): Promise<HistoryMeetingByGroup[]> {
    return this.request<HistoryMeetingByGroup[]>(
      "GET",
      fillPath("/groups/{groupKey}/meetings", { groupKey: params.groupKey }),
      {
        query: { history: params.history, startDate: params.startDate, endDate: params.endDate },
        signal: options.signal,
      }
    );
  }

  /** `GET /groups/{groupKey}/organizers` — organizers of a group. */
  async getGroupOrganizers(
    params: { groupKey: number },
    options: RequestOptions = {}
  ): Promise<OrganizerByGroup[]> {
    return this.request<OrganizerByGroup[]>(
      "GET",
      fillPath("/groups/{groupKey}/organizers", { groupKey: params.groupKey }),
      { signal: options.signal }
    );
  }

  /** `POST /groups/{groupKey}/organizers` — create an organizer inside a group. */
  async createGroupOrganizer(
    params: { groupKey: number; body: OrganizerReq },
    options: RequestOptions = {}
  ): Promise<OrganizerShort[]> {
    return this.request<OrganizerShort[]>(
      "POST",
      fillPath("/groups/{groupKey}/organizers", { groupKey: params.groupKey }),
      { body: params.body, signal: options.signal }
    );
  }

  /** `GET /groups/{groupKey}/upcomingMeetings` — upcoming meetings of a group. */
  async getGroupUpcomingMeetings(
    params: { groupKey: number },
    options: RequestOptions = {}
  ): Promise<UpcomingMeetingByGroup[]> {
    return this.request<UpcomingMeetingByGroup[]>(
      "GET",
      fillPath("/groups/{groupKey}/upcomingMeetings", { groupKey: params.groupKey }),
      { signal: options.signal }
    );
  }

  /** `GET /historicalMeetings` — historical meetings of the authenticated organizer. */
  async getHistoricalMeetings(
    params: { startDate: string; endDate: string },
    options: RequestOptions = {}
  ): Promise<HistoricalMeeting[]> {
    return this.request<HistoricalMeeting[]>("GET", "/historicalMeetings", {
      query: { startDate: params.startDate, endDate: params.endDate },
      signal: options.signal,
    });
  }

  /** `GET /meetings` — deprecated meeting history of the authenticated organizer. */
  async getMeetings(
    params: { history?: boolean; startDate?: string; endDate?: string } = {},
    options: RequestOptions = {}
  ): Promise<MeetingHistory[]> {
    return this.request<MeetingHistory[]>("GET", "/meetings", {
      query: { history: params.history, startDate: params.startDate, endDate: params.endDate },
      signal: options.signal,
    });
  }

  /** `POST /meetings` — create a meeting. */
  async createMeeting(
    params: { body: MeetingReqCreate },
    options: RequestOptions = {}
  ): Promise<MeetingCreated[]> {
    return this.request<MeetingCreated[]>("POST", "/meetings", {
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /meetings/{meetingId}` — delete a meeting. */
  async deleteMeeting(params: { meetingId: number }, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath("/meetings/{meetingId}", { meetingId: params.meetingId }), {
      signal: options.signal,
    });
  }

  /** `GET /meetings/{meetingId}` — meeting details. */
  async getMeeting(params: { meetingId: number }, options: RequestOptions = {}): Promise<MeetingById[]> {
    return this.request<MeetingById[]>(
      "GET",
      fillPath("/meetings/{meetingId}", { meetingId: params.meetingId }),
      { signal: options.signal }
    );
  }

  /** `PUT /meetings/{meetingId}` — update a meeting. */
  async updateMeeting(
    params: { meetingId: number; body: MeetingReqUpdate },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", fillPath("/meetings/{meetingId}", { meetingId: params.meetingId }), {
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /meetings/{meetingId}/attendees` — attendees of a historical meeting. */
  async getMeetingAttendees(
    params: { meetingId: number },
    options: RequestOptions = {}
  ): Promise<AttendeeByMeeting[]> {
    return this.request<AttendeeByMeeting[]>(
      "GET",
      fillPath("/meetings/{meetingId}/attendees", { meetingId: params.meetingId }),
      { signal: options.signal }
    );
  }

  /** `GET /meetings/{meetingId}/start` — host URL to start a meeting. */
  async startMeeting(params: { meetingId: number }, options: RequestOptions = {}): Promise<StartUrl> {
    return this.request<StartUrl>(
      "GET",
      fillPath("/meetings/{meetingId}/start", { meetingId: params.meetingId }),
      { signal: options.signal }
    );
  }

  /** `DELETE /organizers` — delete an organizer by email address. */
  async deleteOrganizerByEmail(params: { email: string }, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/organizers", {
      query: { email: params.email },
      signal: options.signal,
    });
  }

  /** `GET /organizers` — one organizer by email, or all organizers. */
  async getOrganizers(params: { email?: string } = {}, options: RequestOptions = {}): Promise<Organizer[]> {
    return this.request<Organizer[]>("GET", "/organizers", {
      query: { email: params.email },
      signal: options.signal,
    });
  }

  /** `POST /organizers` — create an organizer. */
  async createOrganizer(
    params: { body: OrganizerReq },
    options: RequestOptions = {}
  ): Promise<OrganizerShort[]> {
    return this.request<OrganizerShort[]>("POST", "/organizers", {
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /organizers/{organizerKey}` — delete an organizer by key. */
  async deleteOrganizer(params: { organizerKey: number }, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/organizers/{organizerKey}", { organizerKey: params.organizerKey }),
      { signal: options.signal }
    );
  }

  /** `GET /organizers/{organizerKey}` — organizer details. */
  async getOrganizer(params: { organizerKey: number }, options: RequestOptions = {}): Promise<Organizer[]> {
    return this.request<Organizer[]>(
      "GET",
      fillPath("/organizers/{organizerKey}", { organizerKey: params.organizerKey }),
      { signal: options.signal }
    );
  }

  /** `PUT /organizers/{organizerKey}` — update organizer products/status. */
  async updateOrganizer(
    params: { organizerKey: number; body: OrganizerStatus },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      fillPath("/organizers/{organizerKey}", { organizerKey: params.organizerKey }),
      { body: params.body, signal: options.signal }
    );
  }

  /** `GET /organizers/{organizerKey}/attendees` — attendees of an organizer's meetings. */
  async getOrganizerAttendees(
    params: { organizerKey: number; startDate: string; endDate: string },
    options: RequestOptions = {}
  ): Promise<AttendeeByOrganizer[]> {
    return this.request<AttendeeByOrganizer[]>(
      "GET",
      fillPath("/organizers/{organizerKey}/attendees", { organizerKey: params.organizerKey }),
      { query: { startDate: params.startDate, endDate: params.endDate }, signal: options.signal }
    );
  }

  /** `GET /organizers/{organizerKey}/historicalMeetings` — historical meetings of an organizer. */
  async getOrganizerHistoricalMeetings(
    params: { organizerKey: number; startDate: string; endDate: string },
    options: RequestOptions = {}
  ): Promise<HistoricalMeeting[]> {
    return this.request<HistoricalMeeting[]>(
      "GET",
      fillPath("/organizers/{organizerKey}/historicalMeetings", { organizerKey: params.organizerKey }),
      { query: { startDate: params.startDate, endDate: params.endDate }, signal: options.signal }
    );
  }

  /** `GET /organizers/{organizerKey}/meetings` — deprecated meetings by organizer. */
  async getOrganizerMeetings(
    params: {
      organizerKey: number;
      scheduled?: boolean;
      history?: boolean;
      startDate?: string;
      endDate?: string;
    },
    options: RequestOptions = {}
  ): Promise<MeetingByOrganizer[]> {
    return this.request<MeetingByOrganizer[]>(
      "GET",
      fillPath("/organizers/{organizerKey}/meetings", { organizerKey: params.organizerKey }),
      {
        query: {
          scheduled: params.scheduled,
          history: params.history,
          startDate: params.startDate,
          endDate: params.endDate,
        },
        signal: options.signal,
      }
    );
  }

  /** `GET /organizers/{organizerKey}/upcomingMeetings` — upcoming meetings of an organizer. */
  async getOrganizerUpcomingMeetings(
    params: { organizerKey: number },
    options: RequestOptions = {}
  ): Promise<UpcomingMeeting[]> {
    return this.request<UpcomingMeeting[]>(
      "GET",
      fillPath("/organizers/{organizerKey}/upcomingMeetings", { organizerKey: params.organizerKey }),
      { signal: options.signal }
    );
  }

  /** `GET /upcomingMeetings` — upcoming meetings of the authenticated organizer. */
  async getUpcomingMeetings(options: RequestOptions = {}): Promise<UpcomingMeeting[]> {
    return this.request<UpcomingMeeting[]>("GET", "/upcomingMeetings", { signal: options.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
