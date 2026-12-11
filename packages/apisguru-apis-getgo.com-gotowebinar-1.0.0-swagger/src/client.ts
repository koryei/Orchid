/**
 * Zero-dependency TypeScript SDK for the GoToWebinar API
 * (`apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is declared once in the compact `ROUTES` table, which drives
 * both the exported `SDK_ENDPOINTS` manifest and the generated client methods.
 *
 * The client is hardened against hostile input: path parameters can never
 * escape their segment, request URLs can never leave the configured origin or
 * base path, header values reject control characters, request payloads reject
 * prototype-polluting keys and unbounded depth, OAuth refreshes are
 * single-flight, and access tokens never leak into error messages.
 */
import {
  ApiError,
  SecurityError,
  assertSafePayload,
  buildQuery,
  fillPath,
  parseBody,
  redactUnknown,
  retryDelayMs,
  sanitizeHeaderValue,
  sleep,
  type Params,
  type QueryValue,
} from "./security";

export { ApiError, SecurityError };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted in a path segment. */
export type PathValue = string | number;

export type { QueryValue };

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
  /**
   * Single-flight OAuth refresh hook, invoked at most once per concurrent
   * burst of `401` responses. The returned token replaces the current one.
   */
  refreshAccessToken?: () => Promise<string | undefined>;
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

/** Shared path prefixes keeping the route table compact. */
const ORGANIZER = "/organizers/{organizerKey}";
const WEBINAR = `${ORGANIZER}/webinars/{webinarKey}`;
const SESSION = `${WEBINAR}/sessions/{sessionKey}`;
const ATTENDEE = `${SESSION}/attendees/{registrantKey}`;

type Route = readonly [method: string, path: string, operationId: string];

/** Single source of truth: `[method, path, operationId]` for every OpenAPI operation. */
const ROUTES: readonly Route[] = [
  ["GET", "/accounts/{accountKey}/webinars", "getAllAccountWebinars"],
  ["GET", `${ORGANIZER}/historicalWebinars`, "getHistoricalWebinars"],
  ["GET", `${ORGANIZER}/sessions`, "getOrganizerSessions"],
  ["GET", `${ORGANIZER}/upcomingWebinars`, "getUpcomingWebinars"],
  ["GET", `${ORGANIZER}/webinars`, "getAllWebinars"],
  ["POST", `${ORGANIZER}/webinars`, "createWebinar"],
  ["DELETE", WEBINAR, "cancelWebinar"],
  ["GET", WEBINAR, "getWebinar"],
  ["PUT", WEBINAR, "updateWebinar"],
  ["GET", `${WEBINAR}/attendees`, "getAttendeesForAllWebinarSessions"],
  ["GET", `${WEBINAR}/audio`, "getAudioInformation"],
  ["POST", `${WEBINAR}/audio`, "updateAudioInformation"],
  ["GET", `${WEBINAR}/coorganizers`, "getCoorganizers"],
  ["POST", `${WEBINAR}/coorganizers`, "createCoorganizers"],
  ["DELETE", `${WEBINAR}/coorganizers/{coorganizerKey}`, "deleteCoorganizer"],
  ["POST", `${WEBINAR}/coorganizers/{coorganizerKey}/resendInvitation`, "resendCoorganizerInvitation"],
  ["GET", `${WEBINAR}/meetingtimes`, "getWebinarMeetingTimes"],
  ["GET", `${WEBINAR}/panelists`, "getPanelists"],
  ["POST", `${WEBINAR}/panelists`, "createPanelists"],
  ["DELETE", `${WEBINAR}/panelists/{panelistKey}`, "deleteWebinarPanelist"],
  ["POST", `${WEBINAR}/panelists/{panelistKey}/resendInvitation`, "resendPanelistInvitation"],
  ["GET", `${WEBINAR}/performance`, "getPerformanceForAllWebinarSessions"],
  ["GET", `${WEBINAR}/registrants`, "getAllRegistrantsForWebinar"],
  ["POST", `${WEBINAR}/registrants`, "createRegistrant"],
  ["GET", `${WEBINAR}/registrants/fields`, "getRegistrationFields"],
  ["DELETE", `${WEBINAR}/registrants/{registrantKey}`, "deleteRegistrant"],
  ["GET", `${WEBINAR}/registrants/{registrantKey}`, "getRegistrant"],
  ["GET", `${WEBINAR}/sessions`, "getAllSessions"],
  ["GET", SESSION, "getWebinarSession"],
  ["GET", `${SESSION}/attendees`, "getAttendees"],
  ["GET", `${SESSION}/attendees/{registrantKey}`, "getAttendee"],
  ["GET", `${ATTENDEE}/polls`, "getAttendeePollAnswers"],
  ["GET", `${ATTENDEE}/questions`, "getAttendeeQuestions"],
  ["GET", `${ATTENDEE}/surveys`, "getAttendeeSurveyAnswers"],
  ["GET", `${SESSION}/performance`, "getPerformance"],
  ["GET", `${SESSION}/polls`, "getPolls"],
  ["GET", `${SESSION}/questions`, "getQuestions"],
  ["GET", `${SESSION}/surveys`, "getSurveys"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Typed surface generated for every route of {@link SDK_ENDPOINTS}. */
export interface OrchidApi {
  getAllAccountWebinars(
    params: AccountPath & DateRangeQuery & { readonly page?: number; readonly size?: number },
    options?: RequestOptions
  ): Promise<AccountWebinarsResponse>;
  getHistoricalWebinars(params: OrganizerPath & DateRangeQuery, options?: RequestOptions): Promise<HistoricalWebinar[]>;
  getOrganizerSessions(params: OrganizerPath & DateRangeQuery, options?: RequestOptions): Promise<Session[]>;
  getUpcomingWebinars(params: OrganizerPath, options?: RequestOptions): Promise<UpcomingWebinar[]>;
  getAllWebinars(params: OrganizerPath, options?: RequestOptions): Promise<Webinar[]>;
  createWebinar(
    params: OrganizerPath & { readonly body: WebinarReqCreate },
    options?: RequestOptions
  ): Promise<CreatedWebinar>;
  cancelWebinar(
    params: WebinarPath & { readonly sendCancellationEmails?: boolean },
    options?: RequestOptions
  ): Promise<void>;
  getWebinar(params: WebinarPath, options?: RequestOptions): Promise<WebinarByKey>;
  updateWebinar(
    params: WebinarPath & { readonly notifyParticipants?: boolean; readonly body: WebinarReqUpdate },
    options?: RequestOptions
  ): Promise<void>;
  getAttendeesForAllWebinarSessions(params: WebinarPath, options?: RequestOptions): Promise<Attendee[]>;
  getAudioInformation(params: WebinarPath, options?: RequestOptions): Promise<Audio>;
  updateAudioInformation(
    params: WebinarPath & { readonly notifyParticipants?: boolean; readonly body: AudioUpdate },
    options?: RequestOptions
  ): Promise<void>;
  getCoorganizers(params: WebinarPath, options?: RequestOptions): Promise<Coorganizer[]>;
  createCoorganizers(
    params: WebinarPath & { readonly body: readonly CoorganizerReqCreate[] },
    options?: RequestOptions
  ): Promise<Coorganizer[]>;
  deleteCoorganizer(params: CoorganizerPath & { readonly external?: boolean }, options?: RequestOptions): Promise<void>;
  resendCoorganizerInvitation(
    params: CoorganizerPath & { readonly external?: boolean },
    options?: RequestOptions
  ): Promise<void>;
  getWebinarMeetingTimes(params: WebinarPath, options?: RequestOptions): Promise<DateTimeRange[]>;
  getPanelists(params: WebinarPath, options?: RequestOptions): Promise<Panelist[]>;
  createPanelists(
    params: WebinarPath & { readonly body: readonly PanelistReqCreate[] },
    options?: RequestOptions
  ): Promise<CreatedPanelist[]>;
  deleteWebinarPanelist(params: PanelistPath, options?: RequestOptions): Promise<void>;
  resendPanelistInvitation(params: PanelistPath, options?: RequestOptions): Promise<void>;
  getPerformanceForAllWebinarSessions(
    params: WebinarPath,
    options?: RequestOptions
  ): Promise<Record<string, SessionPerformance>>;
  getAllRegistrantsForWebinar(params: WebinarPath, options?: RequestOptions): Promise<Registrant[]>;
  createRegistrant(
    params: WebinarPath & {
      readonly body: RegistrantFields;
      readonly accept?: string;
      readonly resendConfirmation?: boolean;
    },
    options?: RequestOptions
  ): Promise<RegistrantCreated>;
  getRegistrationFields(params: WebinarPath, options?: RequestOptions): Promise<RegistrationFields>;
  deleteRegistrant(params: RegistrantPath, options?: RequestOptions): Promise<void>;
  getRegistrant(params: RegistrantPath, options?: RequestOptions): Promise<RegistrantDetailed>;
  getAllSessions(params: WebinarPath, options?: RequestOptions): Promise<Session[]>;
  getWebinarSession(params: SessionPath, options?: RequestOptions): Promise<Attendee[]>;
  getAttendees(params: SessionPath, options?: RequestOptions): Promise<Attendee[]>;
  getAttendee(params: AttendeePath, options?: RequestOptions): Promise<Registrant>;
  getAttendeePollAnswers(params: AttendeePath, options?: RequestOptions): Promise<PollAnswer[]>;
  getAttendeeQuestions(params: AttendeePath, options?: RequestOptions): Promise<AttendeeQuestion[]>;
  getAttendeeSurveyAnswers(params: AttendeePath, options?: RequestOptions): Promise<PollAnswer[]>;
  getPerformance(params: SessionPath, options?: RequestOptions): Promise<SessionPerformance>;
  getPolls(params: SessionPath, options?: RequestOptions): Promise<Poll[]>;
  getQuestions(params: SessionPath, options?: RequestOptions): Promise<AttendeeQuestion[]>;
  getSurveys(params: SessionPath, options?: RequestOptions): Promise<Poll[]>;
}

type Caller = (params: Params, options?: RequestOptions) => Promise<unknown>;

const DEFAULT_BASE_URL = "https://api.getgo.com/G2W/rest";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

/**
 * Typed client for the GoToWebinar API.
 *
 * Every method of {@link OrchidApi} is generated from the `ROUTES` table, so the
 * typed surface and the SDK manifest can never drift apart.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOTOWEBINAR_TOKEN });
 * const webinars = await client.getUpcomingWebinars({ organizerKey: 123456789 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly refreshHook: (() => Promise<string | undefined>) | undefined;
  private refreshInFlight: Promise<string | undefined> | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  static {
    const api = OrchidClient.prototype as unknown as Record<string, Caller>;
    for (const [method, path, operationId] of ROUTES) {
      api[operationId] = function request(
        this: OrchidClient,
        params: Params,
        options: RequestOptions = {}
      ): Promise<unknown> {
        return this.send(method, path, params, options);
      };
    }
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.refreshHook = options.refreshAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin, same-base-path URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || /^\/[a-z][a-z0-9+.-]*:/i.test(relative)) {
      throw new SecurityError("Invalid path: absolute URL rejected (SSRF blocked)");
    }
    if (/(?:^|\/)\.\.(?:\/|$)/.test(relative) || /[\u0000-\u001f\u007f]/.test(relative)) {
      throw new SecurityError("Invalid path: traversal rejected");
    }
    let origin: URL;
    try {
      origin = new URL(base);
    } catch {
      throw new SecurityError("Invalid base URL");
    }
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${origin.protocol}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin.origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    const prefix = origin.pathname.endsWith("/") ? origin.pathname : `${origin.pathname}/`;
    if (prefix !== "/" && !`${url.pathname}/`.startsWith(prefix)) {
      throw new SecurityError("URL escaped the configured base path (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Single-flight OAuth refresh: concurrent callers share one in-flight
   * refresh so a token can never be refreshed (or rotated) twice at once.
   */
  private refreshToken(): Promise<string | undefined> {
    if (this.refreshHook === undefined) {
      return Promise.resolve(undefined);
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = this.refreshHook()
        .then((token) => {
          if (token !== undefined) {
            sanitizeHeaderValue(token);
            this.accessToken = token;
          }
          return token;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  private async send<T>(method: string, pathTemplate: string, params: Params, options: RequestOptions): Promise<T> {
    if (params.body !== undefined) {
      assertSafePayload(params.body);
    }
    const path = fillPath(pathTemplate, params);
    const query = buildQuery(params);
    for (const match of pathTemplate.matchAll(/\{(\w+)\}/g)) {
      const name = match[1];
      if (name !== undefined) delete query[name];
    }
    const url = this.buildUrl(path, query);
    const body = params.body;
    const hasBody = body !== undefined;
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal !== undefined) {
        if (options.signal.aborted) {
          controller.abort();
        } else {
          options.signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        const setAll = (source: Readonly<Record<string, string>>): void => {
          for (const [key, value] of Object.entries(source)) {
            headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
          }
        };
        setAll(this.headers);
        setAll(options.headers ?? {});
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        if (typeof params.accept === "string") {
          headers.set("Accept", sanitizeHeaderValue(params.accept));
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
        const status = response.status;
        const ok = status >= 200 && status < 300;

        if (status === 401 && !refreshed && this.refreshHook !== undefined) {
          refreshed = true;
          await this.refreshToken();
          attempt -= 1;
          continue;
        }

        if (ok) {
          return parseBody(text, true) as T;
        }

        const parsed = parseBody(text, false);

        if (RETRYABLE_STATUS.includes(status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(response.headers, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, redactUnknown(parsed, this.accessToken));
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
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
}

/** The generated method surface merged into {@link OrchidClient}. */
export interface OrchidClient extends OrchidApi {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
