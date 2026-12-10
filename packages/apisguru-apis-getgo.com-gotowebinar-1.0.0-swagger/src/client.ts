/**
 * Zero-dependency TypeScript SDK for the GoToWebinar API
 * (`apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger`).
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
  { method: "GET", path: "/accounts/{accountKey}/webinars", operationId: "getAllAccountWebinars" },
  { method: "GET", path: "/organizers/{organizerKey}/historicalWebinars", operationId: "getHistoricalWebinars" },
  { method: "GET", path: "/organizers/{organizerKey}/sessions", operationId: "getOrganizerSessions" },
  { method: "GET", path: "/organizers/{organizerKey}/upcomingWebinars", operationId: "getUpcomingWebinars" },
  { method: "GET", path: "/organizers/{organizerKey}/webinars", operationId: "getAllWebinars" },
  { method: "POST", path: "/organizers/{organizerKey}/webinars", operationId: "createWebinar" },
  { method: "DELETE", path: "/organizers/{organizerKey}/webinars/{webinarKey}", operationId: "cancelWebinar" },
  { method: "GET", path: "/organizers/{organizerKey}/webinars/{webinarKey}", operationId: "getWebinar" },
  { method: "PUT", path: "/organizers/{organizerKey}/webinars/{webinarKey}", operationId: "updateWebinar" },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/attendees",
    operationId: "getAttendeesForAllWebinarSessions",
  },
  { method: "GET", path: "/organizers/{organizerKey}/webinars/{webinarKey}/audio", operationId: "getAudioInformation" },
  {
    method: "POST",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/audio",
    operationId: "updateAudioInformation",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers",
    operationId: "getCoorganizers",
  },
  {
    method: "POST",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers",
    operationId: "createCoorganizers",
  },
  {
    method: "DELETE",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}",
    operationId: "deleteCoorganizer",
  },
  {
    method: "POST",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}/resendInvitation",
    operationId: "resendCoorganizerInvitation",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/meetingtimes",
    operationId: "getWebinarMeetingTimes",
  },
  { method: "GET", path: "/organizers/{organizerKey}/webinars/{webinarKey}/panelists", operationId: "getPanelists" },
  {
    method: "POST",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/panelists",
    operationId: "createPanelists",
  },
  {
    method: "DELETE",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}",
    operationId: "deleteWebinarPanelist",
  },
  {
    method: "POST",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}/resendInvitation",
    operationId: "resendPanelistInvitation",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/performance",
    operationId: "getPerformanceForAllWebinarSessions",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants",
    operationId: "getAllRegistrantsForWebinar",
  },
  {
    method: "POST",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants",
    operationId: "createRegistrant",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants/fields",
    operationId: "getRegistrationFields",
  },
  {
    method: "DELETE",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants/{registrantKey}",
    operationId: "deleteRegistrant",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants/{registrantKey}",
    operationId: "getRegistrant",
  },
  { method: "GET", path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions", operationId: "getAllSessions" },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}",
    operationId: "getWebinarSession",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees",
    operationId: "getAttendees",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}",
    operationId: "getAttendee",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/polls",
    operationId: "getAttendeePollAnswers",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/questions",
    operationId: "getAttendeeQuestions",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/surveys",
    operationId: "getAttendeeSurveyAnswers",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/performance",
    operationId: "getPerformance",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/polls",
    operationId: "getPolls",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/questions",
    operationId: "getQuestions",
  },
  {
    method: "GET",
    path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/surveys",
    operationId: "getSurveys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted in a path segment. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Cancels the in-flight request (and pending retries). */
  readonly signal?: AbortSignal;
  /** Extra headers merged over the client-level headers for this call only. */
  readonly headers?: Record<string, string>;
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

/** Path parameters identifying one account. */
export interface AccountPath {
  readonly accountKey: PathValue;
}

/** Path parameters identifying the webinars of one organizer. */
export interface OrganizerPath {
  readonly organizerKey: PathValue;
}

/** Path parameters identifying one webinar of an organizer. */
export interface WebinarPath extends OrganizerPath {
  readonly webinarKey: PathValue;
}

/** Path parameters identifying one session of a webinar. */
export interface SessionPath extends WebinarPath {
  readonly sessionKey: PathValue;
}

/** Path parameters identifying one registrant of a webinar. */
export interface RegistrantPath extends WebinarPath {
  readonly registrantKey: PathValue;
}

/** Path parameters identifying one attendee of a webinar session. */
export interface AttendeePath extends SessionPath {
  readonly registrantKey: PathValue;
}

/** Path parameters identifying one co-organizer of a webinar. */
export interface CoorganizerPath extends WebinarPath {
  readonly coorganizerKey: PathValue;
}

/** Path parameters identifying one panelist of a webinar. */
export interface PanelistPath extends WebinarPath {
  readonly panelistKey: PathValue;
}

/** A required datetime range filter in ISO8601 UTC format. */
export interface DateRangeQuery {
  /** Start of the datetime range, e.g. 2015-07-13T10:00:00Z. */
  readonly fromTime: string;
  /** End of the datetime range, e.g. 2015-07-13T22:00:00Z. */
  readonly toTime: string;
}

/** A pair of timestamps delimiting a webinar session. */
export interface DateTimeRange {
  readonly startTime?: string;
  readonly endTime?: string;
}

/** A scheduled webinar. */
export interface Webinar {
  readonly webinarKey?: number;
  readonly webinarID?: string;
  readonly subject?: string;
  readonly description?: string;
  readonly times?: readonly DateTimeRange[];
  readonly timeZone?: string;
  readonly organizerKey?: number;
  readonly registrationUrl?: string;
  readonly inSession?: boolean;
  readonly numberOfRegistrants?: number;
}

/** A webinar scheduled for the future. */
export interface UpcomingWebinar {
  readonly webinarKey?: number;
  readonly webinarID?: string;
  readonly subject?: string;
  readonly description?: string;
  readonly times?: readonly DateTimeRange[];
  readonly timeZone?: string;
  readonly organizerKey?: number;
  readonly registrationUrl?: string;
  readonly inSession?: boolean;
}

/** A completed webinar. */
export interface HistoricalWebinar {
  readonly webinarKey?: number;
  readonly webinarID?: string;
  readonly subject?: string;
  readonly description?: string;
  readonly times?: readonly DateTimeRange[];
  readonly timeZone?: string;
  readonly organizerKey?: number;
}

/** A webinar of an account within a date range. */
export interface AccountWebinar {
  readonly webinarKey?: string;
  readonly webinarID?: string;
  readonly subject?: string;
  readonly description?: string;
  readonly times?: readonly DateTimeRange[];
  readonly timeZone?: string;
  readonly organizerKey?: string;
  readonly registrationUrl?: string;
  readonly impromptu?: boolean;
  readonly isPasswordProtected?: boolean;
  readonly type?: string;
}

/** Pagination metadata of a paged collection. */
export interface PageInfo {
  readonly number?: number;
  readonly size?: number;
  readonly totalElements?: number;
  readonly totalPages?: number;
}

/** Response of the account webinar listing. */
export interface AccountWebinarsResponse {
  readonly _embedded?: { readonly webinars?: readonly AccountWebinar[] };
  readonly page?: PageInfo;
}

/** The identifier of a newly created webinar. */
export interface CreatedWebinar {
  readonly webinarKey?: string;
}

/** Full webinar details. */
export interface WebinarByKey {
  readonly webinarKey?: number;
  readonly webinarID?: string;
  readonly subject?: string;
  readonly description?: string;
  readonly times?: readonly DateTimeRange[];
  readonly timeZone?: string;
  readonly organizerKey?: number;
  readonly registrationUrl?: string;
  readonly inSession?: boolean;
  readonly numberOfRegistrants?: number;
  readonly numberOfOpenedInvitations?: number;
  readonly numberOfRegistrationLinkClicks?: number;
}

/** A completed webinar session. */
export interface Session {
  readonly sessionKey?: number;
  readonly webinarKey?: number;
  readonly webinarID?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly registrantsAttended?: number;
}

/** One join/leave interval of an attendee. */
export interface Attendance {
  readonly joinTime?: string;
  readonly leaveTime?: string;
}

/** An attendee of a webinar session. */
export interface Attendee {
  readonly registrantKey?: number;
  readonly sessionKey?: number;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly attendanceTimeInSeconds?: number;
  readonly attendance?: readonly Attendance[];
}

/** How attendees connect to the audio conference. */
export type AudioType = "PSTN" | "VOIP" | "Hybrid" | "Private";

/** Audio/conferencing information of a webinar. */
export interface Audio {
  readonly type?: AudioType;
  readonly confCallNumbers?: Readonly<Record<string, unknown>>;
  readonly privateInfo?: Readonly<Record<string, unknown>>;
}

/** Audio settings to apply to a webinar. */
export interface AudioUpdate {
  readonly type: AudioType;
  readonly privateInfo?: {
    readonly attendee: string;
    readonly organizer?: string;
    readonly panelist?: string;
  };
  readonly pstnInfo?: {
    readonly tollCountries?: readonly string[];
    readonly tollFreeCountries?: readonly string[];
  };
}

/** A co-organizer of a webinar. */
export interface Coorganizer {
  readonly memberKey?: string;
  readonly givenName?: string;
  readonly surname?: string;
  readonly email?: string;
  readonly joinLink?: string;
  readonly external?: boolean;
}

/** A co-organizer to create for a webinar. */
export interface CoorganizerReqCreate {
  readonly external: boolean;
  readonly organizerKey?: string;
  readonly givenName?: string;
  readonly email?: string;
}

/** A webinar panelist. */
export interface Panelist {
  readonly panelistId?: number;
  readonly name?: string;
  readonly email?: string;
  readonly joinLink?: string;
  readonly firstName?: string;
  readonly lastName?: string;
}

/** A panelist to create for a webinar. */
export interface PanelistReqCreate {
  readonly name: string;
  readonly email: string;
}

/** A newly created panelist. */
export interface CreatedPanelist {
  readonly name?: string;
  readonly email?: string;
  readonly joinLink?: string;
  readonly panelistKey?: string;
}

/** Attendance metrics of a webinar session. */
export interface AttendanceStatistics {
  readonly registrantCount?: number;
  readonly percentageAttendance?: number;
  readonly averageInterestRating?: number;
  readonly averageAttentiveness?: number;
  readonly averageAttendanceTimeSeconds?: number;
}

/** Poll and survey metrics of a webinar session. */
export interface PollsAndSurveysStatistics {
  readonly pollCount?: number;
  readonly surveyCount?: number;
  readonly questionsAsked?: number;
  readonly percentagePollsCompleted?: number;
  readonly percentageSurveysCompleted?: number;
}

/** Performance details of one webinar session. */
export interface SessionPerformance {
  readonly attendance?: AttendanceStatistics;
  readonly pollsAndSurveys?: PollsAndSurveysStatistics;
}

/** One response option of a poll or survey. */
export interface PollResponse {
  readonly text?: string;
  readonly percentage?: number;
}

/** A poll or survey with its collated responses. */
export interface Poll {
  readonly question?: string;
  readonly numberOfResponses?: number;
  readonly responses?: readonly PollResponse[];
}

/** An answer given by an attendee to a poll or survey. */
export interface PollAnswer {
  readonly question?: string;
  readonly answer?: string;
}

/** An answer to an attendee question and the organizer that gave it. */
export interface AnswerToAttendeeQuestion {
  readonly answer?: string;
  readonly answeredBy?: string;
}

/** A question asked by an attendee during a session. */
export interface AttendeeQuestion {
  readonly question?: string;
  readonly askedBy?: string;
  readonly answers?: readonly AnswerToAttendeeQuestion[];
}

/** A webinar registrant. */
export interface Registrant {
  readonly registrantKey?: number;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly registrationDate?: string;
  readonly status?: string;
  readonly joinUrl?: string;
  readonly timeZone?: string;
}

/** A newly created registrant. */
export interface RegistrantCreated {
  readonly registrantKey?: number;
  readonly joinUrl?: string;
}

/** Answer to a custom registration question. */
export interface CustomAnswers {
  readonly question?: string;
  readonly answer?: string;
}

/** A registrant with every registration field. */
export interface RegistrantDetailed {
  readonly registrantKey?: number;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly registrationDate?: string;
  readonly status?: string;
  readonly joinUrl?: string;
  readonly timeZone?: string;
  readonly responses?: readonly CustomAnswers[];
  readonly unsubscribed?: boolean;
  readonly type?: string;
}

/** A completed registration question response. */
export interface RegistrantQAResponse {
  readonly questionKey: number;
  readonly answerKey?: number;
  readonly responseText?: string;
}

/** Registration details of a new registrant. */
export interface RegistrantFields {
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly address?: string;
  readonly city?: string;
  readonly country?: string;
  readonly industry?: string;
  readonly jobTitle?: string;
  readonly numberOfEmployees?: string;
  readonly organization?: string;
  readonly phone?: string;
  readonly purchasingRole?: string;
  readonly purchasingTimeFrame?: string;
  readonly questionsAndComments?: string;
  readonly state?: string;
  readonly zipCode?: string;
  readonly source?: string;
  readonly responses?: readonly RegistrantQAResponse[];
}

/** A default registration field. */
export interface RegistrationField {
  readonly field?: string;
  readonly required?: boolean;
  readonly maxSize?: number;
  readonly answers?: readonly string[];
}

/** An answer to a multiple-choice registration question. */
export interface RegistrationAnswer {
  readonly answer?: string;
  readonly answerKey?: number;
}

/** A custom registration question. */
export interface RegistrationQuestion {
  readonly questionKey?: number;
  readonly question?: string;
  readonly required?: boolean;
  readonly type?: string;
  readonly maxSize?: number;
  readonly answers?: readonly RegistrationAnswer[];
}

/** The fields of a webinar registration form. */
export interface RegistrationFields {
  readonly questions?: readonly RegistrationQuestion[];
  readonly fields?: readonly RegistrationField[];
}

/** Payload creating a webinar. */
export interface WebinarReqCreate {
  readonly subject: string;
  readonly times: readonly DateTimeRange[];
  readonly description?: string;
  readonly timeZone?: string;
  readonly isPasswordProtected?: boolean;
  readonly type?: string;
}

/** Payload updating a webinar. */
export interface WebinarReqUpdate {
  readonly subject?: string;
  readonly description?: string;
  readonly timeZone?: string;
  readonly locale?: string;
  readonly times?: readonly DateTimeRange[];
}

const DEFAULT_BASE_URL = "https://api.getgo.com/G2W/rest";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, params: object): string {
  const values = new Map<string, unknown>(Object.entries(params));
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values.get(name);
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the GoToWebinar API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOTOWEBINAR_TOKEN });
 * const webinars = await client.getUpcomingWebinars({ organizerKey: 123456789 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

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
    if (relative.startsWith("//") || /^\/[a-z][a-z0-9+.-]*:/i.test(relative)) {
      throw new Error("Invalid path: absolute URL rejected (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /accounts/{accountKey}/webinars` — webinars of an account within a date range. */
  async getAllAccountWebinars(
    params: AccountPath & DateRangeQuery & { readonly page?: number; readonly size?: number },
    options: RequestOptions = {}
  ): Promise<AccountWebinarsResponse> {
    return this.send<AccountWebinarsResponse>(
      "GET",
      "/accounts/{accountKey}/webinars",
      params,
      { fromTime: params.fromTime, toTime: params.toTime, page: params.page, size: params.size },
      undefined,
      options
    );
  }

  /** `GET /organizers/{organizerKey}/historicalWebinars` — completed webinars of an organizer. */
  async getHistoricalWebinars(
    params: OrganizerPath & DateRangeQuery,
    options: RequestOptions = {}
  ): Promise<HistoricalWebinar[]> {
    return this.send<HistoricalWebinar[]>(
      "GET",
      "/organizers/{organizerKey}/historicalWebinars",
      params,
      { fromTime: params.fromTime, toTime: params.toTime },
      undefined,
      options
    );
  }

  /** `GET /organizers/{organizerKey}/sessions` — completed sessions of all webinars of an organizer. */
  async getOrganizerSessions(params: OrganizerPath & DateRangeQuery, options: RequestOptions = {}): Promise<Session[]> {
    return this.send<Session[]>(
      "GET",
      "/organizers/{organizerKey}/sessions",
      params,
      { fromTime: params.fromTime, toTime: params.toTime },
      undefined,
      options
    );
  }

  /** `GET /organizers/{organizerKey}/upcomingWebinars` — webinars scheduled for the future. */
  async getUpcomingWebinars(params: OrganizerPath, options: RequestOptions = {}): Promise<UpcomingWebinar[]> {
    return this.send<UpcomingWebinar[]>(
      "GET",
      "/organizers/{organizerKey}/upcomingWebinars",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET /organizers/{organizerKey}/webinars` — every webinar of an organizer. */
  async getAllWebinars(params: OrganizerPath, options: RequestOptions = {}): Promise<Webinar[]> {
    return this.send<Webinar[]>("GET", "/organizers/{organizerKey}/webinars", params, {}, undefined, options);
  }

  /** `POST /organizers/{organizerKey}/webinars` — create a single session, series or sequence webinar. */
  async createWebinar(
    params: OrganizerPath & { readonly body: WebinarReqCreate },
    options: RequestOptions = {}
  ): Promise<CreatedWebinar> {
    return this.send<CreatedWebinar>("POST", "/organizers/{organizerKey}/webinars", params, {}, params.body, options);
  }

  /** `DELETE /organizers/{organizerKey}/webinars/{webinarKey}` — cancel a webinar. */
  async cancelWebinar(
    params: WebinarPath & { readonly sendCancellationEmails?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      "/organizers/{organizerKey}/webinars/{webinarKey}",
      params,
      { sendCancellationEmails: params.sendCancellationEmails },
      undefined,
      options
    );
  }

  /** `GET /organizers/{organizerKey}/webinars/{webinarKey}` — details of one webinar. */
  async getWebinar(params: WebinarPath, options: RequestOptions = {}): Promise<WebinarByKey> {
    return this.send<WebinarByKey>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}",
      params,
      {},
      undefined,
      options
    );
  }

  /** `PUT /organizers/{organizerKey}/webinars/{webinarKey}` — update a webinar. */
  async updateWebinar(
    params: WebinarPath & { readonly notifyParticipants?: boolean; readonly body: WebinarReqUpdate },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "PUT",
      "/organizers/{organizerKey}/webinars/{webinarKey}",
      params,
      { notifyParticipants: params.notifyParticipants },
      params.body,
      options
    );
  }

  /** `GET .../webinars/{webinarKey}/attendees` — attendees of all sessions of a webinar. */
  async getAttendeesForAllWebinarSessions(params: WebinarPath, options: RequestOptions = {}): Promise<Attendee[]> {
    return this.send<Attendee[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/attendees",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../webinars/{webinarKey}/audio` — audio/conferencing information. */
  async getAudioInformation(params: WebinarPath, options: RequestOptions = {}): Promise<Audio> {
    return this.send<Audio>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/audio",
      params,
      {},
      undefined,
      options
    );
  }

  /** `POST .../webinars/{webinarKey}/audio` — update audio/conferencing settings. */
  async updateAudioInformation(
    params: WebinarPath & { readonly notifyParticipants?: boolean; readonly body: AudioUpdate },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "POST",
      "/organizers/{organizerKey}/webinars/{webinarKey}/audio",
      params,
      { notifyParticipants: params.notifyParticipants },
      params.body,
      options
    );
  }

  /** `GET .../webinars/{webinarKey}/coorganizers` — co-organizers of a webinar. */
  async getCoorganizers(params: WebinarPath, options: RequestOptions = {}): Promise<Coorganizer[]> {
    return this.send<Coorganizer[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers",
      params,
      {},
      undefined,
      options
    );
  }

  /** `POST .../webinars/{webinarKey}/coorganizers` — create co-organizers. */
  async createCoorganizers(
    params: WebinarPath & { readonly body: readonly CoorganizerReqCreate[] },
    options: RequestOptions = {}
  ): Promise<Coorganizer[]> {
    return this.send<Coorganizer[]>(
      "POST",
      "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers",
      params,
      {},
      params.body,
      options
    );
  }

  /** `DELETE .../coorganizers/{coorganizerKey}` — delete one co-organizer. */
  async deleteCoorganizer(
    params: CoorganizerPath & { readonly external?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}",
      params,
      { external: params.external },
      undefined,
      options
    );
  }

  /** `POST .../coorganizers/{coorganizerKey}/resendInvitation` — resend the invitation email. */
  async resendCoorganizerInvitation(
    params: CoorganizerPath & { readonly external?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "POST",
      "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}/resendInvitation",
      params,
      { external: params.external },
      undefined,
      options
    );
  }

  /** `GET .../webinars/{webinarKey}/meetingtimes` — meeting times of a webinar. */
  async getWebinarMeetingTimes(params: WebinarPath, options: RequestOptions = {}): Promise<DateTimeRange[]> {
    return this.send<DateTimeRange[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/meetingtimes",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../webinars/{webinarKey}/panelists` — panelists of a webinar. */
  async getPanelists(params: WebinarPath, options: RequestOptions = {}): Promise<Panelist[]> {
    return this.send<Panelist[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/panelists",
      params,
      {},
      undefined,
      options
    );
  }

  /** `POST .../webinars/{webinarKey}/panelists` — create panelists. */
  async createPanelists(
    params: WebinarPath & { readonly body: readonly PanelistReqCreate[] },
    options: RequestOptions = {}
  ): Promise<CreatedPanelist[]> {
    return this.send<CreatedPanelist[]>(
      "POST",
      "/organizers/{organizerKey}/webinars/{webinarKey}/panelists",
      params,
      {},
      params.body,
      options
    );
  }

  /** `DELETE .../panelists/{panelistKey}` — remove a webinar panelist. */
  async deleteWebinarPanelist(params: PanelistPath, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "DELETE",
      "/organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}",
      params,
      {},
      undefined,
      options
    );
  }

  /** `POST .../panelists/{panelistKey}/resendInvitation` — resend the panelist invitation. */
  async resendPanelistInvitation(params: PanelistPath, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "POST",
      "/organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}/resendInvitation",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../webinars/{webinarKey}/performance` — performance of all sessions of a webinar. */
  async getPerformanceForAllWebinarSessions(
    params: WebinarPath,
    options: RequestOptions = {}
  ): Promise<Record<string, SessionPerformance>> {
    return this.send<Record<string, SessionPerformance>>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/performance",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../webinars/{webinarKey}/registrants` — all registrants of a webinar. */
  async getAllRegistrantsForWebinar(params: WebinarPath, options: RequestOptions = {}): Promise<Registrant[]> {
    return this.send<Registrant[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/registrants",
      params,
      {},
      undefined,
      options
    );
  }

  /** `POST .../webinars/{webinarKey}/registrants` — register an attendee for a webinar. */
  async createRegistrant(
    params: WebinarPath & {
      readonly body: RegistrantFields;
      readonly accept?: string;
      readonly resendConfirmation?: boolean;
    },
    options: RequestOptions = {}
  ): Promise<RegistrantCreated> {
    const headers: Record<string, string> = { ...options.headers };
    if (params.accept !== undefined) {
      headers["Accept"] = params.accept;
    }
    return this.send<RegistrantCreated>(
      "POST",
      "/organizers/{organizerKey}/webinars/{webinarKey}/registrants",
      params,
      { resendConfirmation: params.resendConfirmation },
      params.body,
      { ...options, headers }
    );
  }

  /** `GET .../registrants/fields` — required, optional and custom registration fields. */
  async getRegistrationFields(params: WebinarPath, options: RequestOptions = {}): Promise<RegistrationFields> {
    return this.send<RegistrationFields>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/registrants/fields",
      params,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../registrants/{registrantKey}` — remove a registrant. */
  async deleteRegistrant(params: RegistrantPath, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "DELETE",
      "/organizers/{organizerKey}/webinars/{webinarKey}/registrants/{registrantKey}",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../registrants/{registrantKey}` — registration details of one registrant. */
  async getRegistrant(params: RegistrantPath, options: RequestOptions = {}): Promise<RegistrantDetailed> {
    return this.send<RegistrantDetailed>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/registrants/{registrantKey}",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../webinars/{webinarKey}/sessions` — details of all past sessions of a webinar. */
  async getAllSessions(params: WebinarPath, options: RequestOptions = {}): Promise<Session[]> {
    return this.send<Session[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../sessions/{sessionKey}` — attendance details of one ended session. */
  async getWebinarSession(params: SessionPath, options: RequestOptions = {}): Promise<Attendee[]> {
    return this.send<Attendee[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../sessions/{sessionKey}/attendees` — attendees of one session. */
  async getAttendees(params: SessionPath, options: RequestOptions = {}): Promise<Attendee[]> {
    return this.send<Attendee[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../attendees/{registrantKey}` — details of one attendee. */
  async getAttendee(params: AttendeePath, options: RequestOptions = {}): Promise<Registrant> {
    return this.send<Registrant>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../attendees/{registrantKey}/polls` — poll answers of one attendee. */
  async getAttendeePollAnswers(params: AttendeePath, options: RequestOptions = {}): Promise<PollAnswer[]> {
    return this.send<PollAnswer[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/polls",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../attendees/{registrantKey}/questions` — questions asked by one attendee. */
  async getAttendeeQuestions(params: AttendeePath, options: RequestOptions = {}): Promise<AttendeeQuestion[]> {
    return this.send<AttendeeQuestion[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/questions",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../attendees/{registrantKey}/surveys` — survey answers of one attendee. */
  async getAttendeeSurveyAnswers(params: AttendeePath, options: RequestOptions = {}): Promise<PollAnswer[]> {
    return this.send<PollAnswer[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/surveys",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../sessions/{sessionKey}/performance` — performance details of one session. */
  async getPerformance(params: SessionPath, options: RequestOptions = {}): Promise<SessionPerformance> {
    return this.send<SessionPerformance>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/performance",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../sessions/{sessionKey}/polls` — collated poll results of one session. */
  async getPolls(params: SessionPath, options: RequestOptions = {}): Promise<Poll[]> {
    return this.send<Poll[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/polls",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../sessions/{sessionKey}/questions` — questions and answers of one session. */
  async getQuestions(params: SessionPath, options: RequestOptions = {}): Promise<AttendeeQuestion[]> {
    return this.send<AttendeeQuestion[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/questions",
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET .../sessions/{sessionKey}/surveys` — surveys of one session. */
  async getSurveys(params: SessionPath, options: RequestOptions = {}): Promise<Poll[]> {
    return this.send<Poll[]>(
      "GET",
      "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/surveys",
      params,
      {},
      undefined,
      options
    );
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, query);
    const hasBody = body !== undefined;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.accessToken));
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
