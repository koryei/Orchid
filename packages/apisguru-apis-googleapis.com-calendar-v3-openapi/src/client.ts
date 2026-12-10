/**
 * Zero-dependency TypeScript SDK for the Google Calendar API v3
 * (`apisguru-apis-googleapis.com-calendar-v3-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { exceedsDepth, hasControlChars, redactSecrets, stripUnsafeKeys } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Data format for the response. */
export type AltFormat = "json";

/** Guests that should receive notification e-mails. */
export type SendUpdates = "all" | "externalOnly" | "none";

/** Event type filter accepted by the events list/watch operations. */
export type EventType = "default" | "focusTime" | "outOfOffice" | "workingLocation";

/** Sort order accepted by the events list/watch operations. */
export type EventOrderBy = "startTime" | "updated";

/** Minimum access role accepted by the calendar list operations. */
export type MinAccessRole = "freeBusyReader" | "owner" | "reader" | "writer";

/** Shared query parameters accepted by every operation. */
export interface CommonParams {
  /** Data format for the response. */
  alt?: AltFormat;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key that identifies the project. */
  key?: string;
  /** OAuth 2.0 token for the current user (`oauth_token`). */
  oauthToken?: string;
  /** Return the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string representing a user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated: use `quotaUser` instead. */
  userIp?: string;
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller owned abort signal, forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Start/end descriptor of an event or of a recurring instance. */
export interface EventDateTime {
  /** Date (`yyyy-mm-dd`) for an all-day event. */
  date?: string;
  /** RFC3339 combined date-time value. */
  dateTime?: string;
  /** IANA time zone of the value. */
  timeZone?: string;
}

/** A reminder attached to an event or to a calendar defaults list. */
export interface EventReminder {
  /** Delivery method, `email` or `popup`. */
  method?: string;
  /** Minutes before the event start. */
  minutes?: number;
}

/** One attendee of an event. */
export interface EventAttendee {
  id?: string;
  email?: string;
  displayName?: string;
  organizer?: boolean;
  self?: boolean;
  resource?: boolean;
  optional?: boolean;
  responseStatus?: string;
  comment?: string;
  additionalGuests?: number;
}

/** A file attached to an event. */
export interface EventAttachment {
  fileUrl?: string;
  title?: string;
  mimeType?: string;
  iconLink?: string;
  fileId?: string;
}

/** Key identifying a conference solution. */
export interface ConferenceSolutionKey {
  type?: string;
}

/** Status of an asynchronous conference creation request. */
export interface ConferenceRequestStatus {
  statusCode?: string;
}

/** Request to create conference data for an event. */
export interface CreateConferenceRequest {
  requestId?: string;
  conferenceSolutionKey?: ConferenceSolutionKey;
  status?: ConferenceRequestStatus;
}

/** A way of joining a conference (video, phone, sip, more). */
export interface EntryPoint {
  entryPointType?: string;
  uri?: string;
  label?: string;
  pin?: string;
  accessCode?: string;
  meetingCode?: string;
  passcode?: string;
  password?: string;
  regionCode?: string;
  entryPointFeatures?: readonly string[];
}

/** Conference information attached to an event. */
export interface ConferenceData {
  conferenceId?: string;
  conferenceSolution?: { key?: ConferenceSolutionKey; name?: string; iconUri?: string };
  createRequest?: CreateConferenceRequest;
  entryPoints?: readonly EntryPoint[];
  notes?: string;
  parameters?: { addOnParameters?: { parameters?: Record<string, string> } };
  signature?: string;
}

/** Conferencing capabilities of a calendar. */
export interface ConferenceProperties {
  allowedConferenceSolutionTypes?: readonly string[];
}

/** A calendar resource. */
export interface Calendar {
  kind?: string;
  etag?: string;
  id?: string;
  summary?: string;
  description?: string;
  location?: string;
  timeZone?: string;
  conferenceProperties?: ConferenceProperties;
}

/** Scope of an access control rule. */
export interface AclScope {
  type?: string;
  value?: string;
}

/** An access control rule. */
export interface AclRule {
  kind?: string;
  etag?: string;
  id?: string;
  role?: string;
  scope?: AclScope;
}

/** Collection of access control rules. */
export interface Acl {
  kind?: string;
  etag?: string;
  nextPageToken?: string;
  nextSyncToken?: string;
  items?: readonly AclRule[];
}

/** A notification channel used by the `watch` operations. */
export interface Channel {
  kind?: string;
  id?: string;
  resourceId?: string;
  resourceUri?: string;
  token?: string;
  expiration?: string;
  type?: string;
  address?: string;
  params?: Record<string, string>;
  payload?: boolean;
}

/** A calendar entry of the authenticated user's calendar list. */
export interface CalendarListEntry {
  kind?: string;
  etag?: string;
  id?: string;
  summary?: string;
  description?: string;
  location?: string;
  timeZone?: string;
  summaryOverride?: string;
  colorId?: string;
  backgroundColor?: string;
  foregroundColor?: string;
  hidden?: boolean;
  selected?: boolean;
  accessRole?: string;
  defaultReminders?: readonly EventReminder[];
  notificationSettings?: { notifications?: readonly { type?: string; method?: string }[] };
  primary?: boolean;
  deleted?: boolean;
  conferenceProperties?: ConferenceProperties;
}

/** Collection of calendar list entries. */
export interface CalendarList {
  kind?: string;
  etag?: string;
  nextPageToken?: string;
  nextSyncToken?: string;
  items?: readonly CalendarListEntry[];
}

/** An event resource. */
export interface Event {
  kind?: string;
  etag?: string;
  id?: string;
  status?: string;
  htmlLink?: string;
  created?: string;
  updated?: string;
  summary?: string;
  description?: string;
  location?: string;
  colorId?: string;
  creator?: { id?: string; email?: string; displayName?: string; self?: boolean };
  organizer?: { id?: string; email?: string; displayName?: string; self?: boolean };
  start?: EventDateTime;
  end?: EventDateTime;
  endTimeUnspecified?: boolean;
  recurrence?: readonly string[];
  recurringEventId?: string;
  originalStartTime?: EventDateTime;
  transparency?: string;
  visibility?: string;
  iCalUID?: string;
  sequence?: number;
  attendees?: readonly EventAttendee[];
  attendeesOmitted?: boolean;
  extendedProperties?: { private?: Record<string, string>; shared?: Record<string, string> };
  hangoutLink?: string;
  conferenceData?: ConferenceData;
  anyoneCanAddSelf?: boolean;
  guestsCanInviteOthers?: boolean;
  guestsCanModify?: boolean;
  guestsCanSeeOtherGuests?: boolean;
  privateCopy?: boolean;
  locked?: boolean;
  reminders?: { useDefault?: boolean; overrides?: readonly EventReminder[] };
  source?: { url?: string; title?: string };
  attachments?: readonly EventAttachment[];
  eventType?: string;
}

/** Collection of events. */
export interface Events {
  kind?: string;
  etag?: string;
  summary?: string;
  description?: string;
  updated?: string;
  timeZone?: string;
  accessRole?: string;
  defaultReminders?: readonly EventReminder[];
  nextPageToken?: string;
  nextSyncToken?: string;
  items?: readonly Event[];
}

/** A single user setting. */
export interface Setting {
  kind?: string;
  etag?: string;
  id?: string;
  value?: string;
}

/** Collection of user settings. */
export interface Settings {
  kind?: string;
  etag?: string;
  nextPageToken?: string;
  nextSyncToken?: string;
  items?: readonly Setting[];
}

/** One colour pair of the global palette. */
export interface ColorDefinition {
  background?: string;
  foreground?: string;
}

/** Global colour definitions for calendars and events. */
export interface Colors {
  kind?: string;
  updated?: string;
  calendar?: Record<string, ColorDefinition>;
  event?: Record<string, ColorDefinition>;
}

/** A half-open time interval. */
export interface TimePeriod {
  start?: string;
  end?: string;
}

/** Error detail embedded in a free/busy expansion. */
export interface ErrorDetail {
  domain?: string;
  reason?: string;
}

/** Free/busy expansion of one calendar. */
export interface FreeBusyCalendar {
  busy?: readonly TimePeriod[];
  errors?: readonly ErrorDetail[];
}

/** Expansion of one calendar group. */
export interface FreeBusyGroup {
  calendars?: readonly string[];
  errors?: readonly ErrorDetail[];
}

/** Body of the free/busy query operation. */
export interface FreeBusyRequest {
  timeMin?: string;
  timeMax?: string;
  timeZone?: string;
  groupExpansionMax?: number;
  calendarExpansionMax?: number;
  items?: readonly { id?: string }[];
}

/** Response of the free/busy query operation. */
export interface FreeBusyResponse {
  kind?: string;
  timeMin?: string;
  timeMax?: string;
  groups?: Record<string, FreeBusyGroup>;
  calendars?: Record<string, FreeBusyCalendar>;
}

/** Parameters accepted by the ACL list/watch operations. */
export interface AclListParams extends CommonParams {
  maxResults?: number;
  pageToken?: string;
  showDeleted?: boolean;
  syncToken?: string;
}

/** Parameters accepted by the ACL insert operation. */
export interface AclInsertParams extends CommonParams {
  sendNotifications?: boolean;
}

/** Parameters accepted by the ACL patch/update operations. */
export interface AclRuleParams extends CommonParams {
  sendNotifications?: boolean;
}

/** Parameters shared by the event list/watch operations. */
export interface EventsListParams extends CommonParams {
  alwaysIncludeEmail?: boolean;
  eventTypes?: readonly EventType[];
  iCalUID?: string;
  maxAttendees?: number;
  maxResults?: number;
  orderBy?: EventOrderBy;
  pageToken?: string;
  privateExtendedProperty?: readonly string[];
  q?: string;
  sharedExtendedProperty?: readonly string[];
  showDeleted?: boolean;
  showHiddenInvitations?: boolean;
  singleEvents?: boolean;
  syncToken?: string;
  timeMax?: string;
  timeMin?: string;
  timeZone?: string;
  updatedMin?: string;
}

/** Parameters accepted by the event insert operation. */
export interface EventsInsertParams extends CommonParams {
  conferenceDataVersion?: number;
  maxAttendees?: number;
  sendNotifications?: boolean;
  sendUpdates?: SendUpdates;
  supportsAttachments?: boolean;
}

/** Parameters accepted by the event import operation. */
export interface EventsImportParams extends CommonParams {
  conferenceDataVersion?: number;
  supportsAttachments?: boolean;
}

/** Parameters accepted by the event quickAdd operation. */
export interface EventsQuickAddParams extends CommonParams {
  text: string;
  sendNotifications?: boolean;
  sendUpdates?: SendUpdates;
}

/** Parameters accepted by the event get operation. */
export interface EventsGetParams extends CommonParams {
  alwaysIncludeEmail?: boolean;
  maxAttendees?: number;
  timeZone?: string;
}

/** Parameters accepted by the event patch/update operations. */
export interface EventsMutationParams extends CommonParams {
  alwaysIncludeEmail?: boolean;
  conferenceDataVersion?: number;
  maxAttendees?: number;
  sendNotifications?: boolean;
  sendUpdates?: SendUpdates;
  supportsAttachments?: boolean;
}

/** Parameters accepted by the event instances operation. */
export interface EventsInstancesParams extends CommonParams {
  alwaysIncludeEmail?: boolean;
  maxAttendees?: number;
  maxResults?: number;
  originalStart?: string;
  pageToken?: string;
  showDeleted?: boolean;
  timeMax?: string;
  timeMin?: string;
  timeZone?: string;
}

/** Parameters accepted by the event delete operation. */
export interface EventsDeleteParams extends CommonParams {
  sendNotifications?: boolean;
  sendUpdates?: SendUpdates;
}

/** Parameters accepted by the event move operation. */
export interface EventsMoveParams extends CommonParams {
  destination: string;
  sendNotifications?: boolean;
  sendUpdates?: SendUpdates;
}

/** Parameters accepted by the calendar list list/watch operations. */
export interface CalendarListListParams extends CommonParams {
  maxResults?: number;
  minAccessRole?: MinAccessRole;
  pageToken?: string;
  showDeleted?: boolean;
  showHidden?: boolean;
  syncToken?: string;
}

/** Parameters accepted by the calendar list insert/patch/update operations. */
export interface CalendarListEntryParams extends CommonParams {
  colorRgbFormat?: boolean;
}

/** Parameters accepted by the settings list/watch operations. */
export interface SettingsListParams extends CommonParams {
  maxResults?: number;
  pageToken?: string;
  syncToken?: string;
}

/** Constructor options for {@link CalendarClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 20000). */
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://www.googleapis.com/calendar/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

/** Query parameters accepted by every operation. */
const COMMON = "alt fields key oauth_token prettyPrint quotaUser userIp";
const SEND = "sendNotifications sendUpdates";
const ACL_LIST = "maxResults pageToken showDeleted syncToken";
const CALENDAR_LIST = "maxResults minAccessRole pageToken showDeleted showHidden syncToken";
const SETTINGS_LIST = "maxResults pageToken syncToken";
const EVENT_LIST =
  "alwaysIncludeEmail eventTypes iCalUID maxAttendees maxResults orderBy pageToken privateExtendedProperty q sharedExtendedProperty showDeleted showHiddenInvitations singleEvents syncToken timeMax timeMin timeZone updatedMin";
const EVENT_MUTATION =
  "alwaysIncludeEmail conferenceDataVersion maxAttendees sendNotifications sendUpdates supportsAttachments";

/**
 * Static description of one OpenAPI operation.
 *
 * `m` is the HTTP method, `p` the path template (its `{name}` placeholders also
 * define the path parameter order), `q` the space separated extra query
 * parameters beyond {@link COMMON} and `b` whether a request body is accepted.
 */
interface RouteDef {
  readonly m: string;
  readonly p: string;
  readonly q?: string;
  readonly b?: boolean;
}

/**
 * Single source of truth for the API surface: one entry per OpenAPI operation,
 * in document order. {@link SDK_ENDPOINTS} and every typed method below derive
 * from it, so endpoint parity cannot drift.
 */
const R = {
  calendarsInsert: { m: "POST", p: "/calendars", b: true },
  calendarsDelete: { m: "DELETE", p: "/calendars/{calendarId}" },
  calendarsGet: { m: "GET", p: "/calendars/{calendarId}" },
  calendarsPatch: { m: "PATCH", p: "/calendars/{calendarId}", b: true },
  calendarsUpdate: { m: "PUT", p: "/calendars/{calendarId}", b: true },
  aclList: { m: "GET", p: "/calendars/{calendarId}/acl", q: ACL_LIST },
  aclInsert: { m: "POST", p: "/calendars/{calendarId}/acl", q: "sendNotifications", b: true },
  aclWatch: { m: "POST", p: "/calendars/{calendarId}/acl/watch", q: ACL_LIST, b: true },
  aclDelete: { m: "DELETE", p: "/calendars/{calendarId}/acl/{ruleId}" },
  aclGet: { m: "GET", p: "/calendars/{calendarId}/acl/{ruleId}" },
  aclPatch: { m: "PATCH", p: "/calendars/{calendarId}/acl/{ruleId}", q: "sendNotifications", b: true },
  aclUpdate: { m: "PUT", p: "/calendars/{calendarId}/acl/{ruleId}", q: "sendNotifications", b: true },
  calendarsClear: { m: "POST", p: "/calendars/{calendarId}/clear" },
  eventsList: { m: "GET", p: "/calendars/{calendarId}/events", q: EVENT_LIST },
  eventsInsert: {
    m: "POST",
    p: "/calendars/{calendarId}/events",
    q: "conferenceDataVersion maxAttendees sendNotifications sendUpdates supportsAttachments",
    b: true,
  },
  eventsImport: {
    m: "POST",
    p: "/calendars/{calendarId}/events/import",
    q: "conferenceDataVersion supportsAttachments",
    b: true,
  },
  eventsQuickAdd: {
    m: "POST",
    p: "/calendars/{calendarId}/events/quickAdd",
    q: "text sendNotifications sendUpdates",
  },
  eventsWatch: { m: "POST", p: "/calendars/{calendarId}/events/watch", q: EVENT_LIST, b: true },
  eventsDelete: { m: "DELETE", p: "/calendars/{calendarId}/events/{eventId}", q: SEND },
  eventsGet: {
    m: "GET",
    p: "/calendars/{calendarId}/events/{eventId}",
    q: "alwaysIncludeEmail maxAttendees timeZone",
  },
  eventsPatch: { m: "PATCH", p: "/calendars/{calendarId}/events/{eventId}", q: EVENT_MUTATION, b: true },
  eventsUpdate: { m: "PUT", p: "/calendars/{calendarId}/events/{eventId}", q: EVENT_MUTATION, b: true },
  eventsInstances: {
    m: "GET",
    p: "/calendars/{calendarId}/events/{eventId}/instances",
    q: "alwaysIncludeEmail maxAttendees maxResults originalStart pageToken showDeleted timeMax timeMin timeZone",
  },
  eventsMove: {
    m: "POST",
    p: "/calendars/{calendarId}/events/{eventId}/move",
    q: `destination ${SEND}`,
  },
  channelsStop: { m: "POST", p: "/channels/stop", b: true },
  colorsGet: { m: "GET", p: "/colors" },
  freebusyQuery: { m: "POST", p: "/freeBusy", b: true },
  calendarListList: { m: "GET", p: "/users/me/calendarList", q: CALENDAR_LIST },
  calendarListInsert: { m: "POST", p: "/users/me/calendarList", q: "colorRgbFormat", b: true },
  calendarListWatch: { m: "POST", p: "/users/me/calendarList/watch", q: CALENDAR_LIST, b: true },
  calendarListDelete: { m: "DELETE", p: "/users/me/calendarList/{calendarId}" },
  calendarListGet: { m: "GET", p: "/users/me/calendarList/{calendarId}" },
  calendarListPatch: { m: "PATCH", p: "/users/me/calendarList/{calendarId}", q: "colorRgbFormat", b: true },
  calendarListUpdate: { m: "PUT", p: "/users/me/calendarList/{calendarId}", q: "colorRgbFormat", b: true },
  settingsList: { m: "GET", p: "/users/me/settings", q: SETTINGS_LIST },
  settingsWatch: { m: "POST", p: "/users/me/settings/watch", q: SETTINGS_LIST, b: true },
  settingsGet: { m: "GET", p: "/users/me/settings/{setting}" },
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(R).map(([operationId, route]) => ({
  method: route.m,
  path: route.p,
  operationId,
}));

const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

function sanitizeHeaderName(name: string): string {
  if (name.length === 0 || !/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (hasControlChars(value)) {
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
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  if (exceedsDepth(parsed)) {
    throw new ApiError("Response payload nesting too deep", ok ? 200 : 0, undefined);
  }
  return parsed;
}

function fillPath(path: string, values: readonly string[]): string {
  let index = 0;
  return path.replace(PATH_PARAM, (_match: string, name: string): string => {
    const value = values[index++];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (hasControlChars(value)) {
      throw new Error(`Invalid control character in path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (hasControlChars(key)) {
      throw new Error("Invalid control character in query parameter name");
    }
    if (typeof value === "object") {
      for (const item of value) {
        const text = String(item);
        if (hasControlChars(text)) {
          throw new Error(`Invalid control character in query parameter: ${key}`);
        }
        url.searchParams.append(key, text);
      }
      continue;
    }
    const text = String(value);
    if (hasControlChars(text)) {
      throw new Error(`Invalid control character in query parameter: ${key}`);
    }
    url.searchParams.set(key, text);
  }
}

/** Build the query object of one call from the common and route specific keys. */
function queryOf(params: Record<string, unknown>, extra: string | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const name of `${COMMON} ${extra ?? ""}`.split(" ")) {
    if (name.length === 0) {
      continue;
    }
    const value = params[name === "oauth_token" ? "oauthToken" : name] as QueryValue;
    if (value !== undefined) {
      query[name] = value;
    }
  }
  return query;
}

/**
 * Typed client for the Google Calendar API v3.
 *
 * @example
 * const client = new CalendarClient({ headers: { Authorization: "Bearer <token>" } });
 * const events = await client.eventsList("primary", { maxResults: 10 });
 */
export class CalendarClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `POST /calendars` — creates a secondary calendar. */
  calendarsInsert(body: Calendar, params: CommonParams = {}, options: RequestOptions = {}): Promise<Calendar> {
    return this.invoke<Calendar>(R.calendarsInsert, body, params, options);
  }

  /** `DELETE /calendars/{calendarId}` — deletes a secondary calendar. */
  calendarsDelete(calendarId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.invoke<void>(R.calendarsDelete, calendarId, params, options);
  }

  /** `GET /calendars/{calendarId}` — returns metadata for a calendar. */
  calendarsGet(calendarId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Calendar> {
    return this.invoke<Calendar>(R.calendarsGet, calendarId, params, options);
  }

  /** `PATCH /calendars/{calendarId}` — updates a calendar using patch semantics. */
  calendarsPatch(
    calendarId: string,
    body: Calendar,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Calendar> {
    return this.invoke<Calendar>(R.calendarsPatch, calendarId, body, params, options);
  }

  /** `PUT /calendars/{calendarId}` — updates a calendar. */
  calendarsUpdate(
    calendarId: string,
    body: Calendar,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Calendar> {
    return this.invoke<Calendar>(R.calendarsUpdate, calendarId, body, params, options);
  }

  /** `POST /calendars/{calendarId}/clear` — clears a primary calendar. */
  calendarsClear(calendarId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.invoke<void>(R.calendarsClear, calendarId, params, options);
  }

  /** `GET /calendars/{calendarId}/acl` — lists the ACL rules of a calendar. */
  aclList(calendarId: string, params: AclListParams = {}, options: RequestOptions = {}): Promise<Acl> {
    return this.invoke<Acl>(R.aclList, calendarId, params, options);
  }

  /** `POST /calendars/{calendarId}/acl` — creates an ACL rule. */
  aclInsert(
    calendarId: string,
    body: AclRule,
    params: AclInsertParams = {},
    options: RequestOptions = {}
  ): Promise<AclRule> {
    return this.invoke<AclRule>(R.aclInsert, calendarId, body, params, options);
  }

  /** `POST /calendars/{calendarId}/acl/watch` — watches ACL resources. */
  aclWatch(calendarId: string, body: Channel, params: AclListParams = {}, options: RequestOptions = {}): Promise<Channel> {
    return this.invoke<Channel>(R.aclWatch, calendarId, body, params, options);
  }

  /** `DELETE /calendars/{calendarId}/acl/{ruleId}` — deletes an ACL rule. */
  aclDelete(calendarId: string, ruleId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.invoke<void>(R.aclDelete, calendarId, ruleId, params, options);
  }

  /** `GET /calendars/{calendarId}/acl/{ruleId}` — returns an ACL rule. */
  aclGet(calendarId: string, ruleId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<AclRule> {
    return this.invoke<AclRule>(R.aclGet, calendarId, ruleId, params, options);
  }

  /** `PATCH /calendars/{calendarId}/acl/{ruleId}` — updates an ACL rule using patch semantics. */
  aclPatch(
    calendarId: string,
    ruleId: string,
    body: AclRule,
    params: AclRuleParams = {},
    options: RequestOptions = {}
  ): Promise<AclRule> {
    return this.invoke<AclRule>(R.aclPatch, calendarId, ruleId, body, params, options);
  }

  /** `PUT /calendars/{calendarId}/acl/{ruleId}` — updates an ACL rule. */
  aclUpdate(
    calendarId: string,
    ruleId: string,
    body: AclRule,
    params: AclRuleParams = {},
    options: RequestOptions = {}
  ): Promise<AclRule> {
    return this.invoke<AclRule>(R.aclUpdate, calendarId, ruleId, body, params, options);
  }

  /** `GET /calendars/{calendarId}/events` — returns events on a calendar. */
  eventsList(calendarId: string, params: EventsListParams = {}, options: RequestOptions = {}): Promise<Events> {
    return this.invoke<Events>(R.eventsList, calendarId, params, options);
  }

  /** `POST /calendars/{calendarId}/events` — creates an event. */
  eventsInsert(
    calendarId: string,
    body: Event,
    params: EventsInsertParams = {},
    options: RequestOptions = {}
  ): Promise<Event> {
    return this.invoke<Event>(R.eventsInsert, calendarId, body, params, options);
  }

  /** `POST /calendars/{calendarId}/events/import` — imports an event. */
  eventsImport(
    calendarId: string,
    body: Event,
    params: EventsImportParams = {},
    options: RequestOptions = {}
  ): Promise<Event> {
    return this.invoke<Event>(R.eventsImport, calendarId, body, params, options);
  }

  /** `POST /calendars/{calendarId}/events/quickAdd` — creates an event from a text string. */
  eventsQuickAdd(calendarId: string, params: EventsQuickAddParams, options: RequestOptions = {}): Promise<Event> {
    return this.invoke<Event>(R.eventsQuickAdd, calendarId, params, options);
  }

  /** `POST /calendars/{calendarId}/events/watch` — watches Events resources. */
  eventsWatch(
    calendarId: string,
    body: Channel,
    params: EventsListParams = {},
    options: RequestOptions = {}
  ): Promise<Channel> {
    return this.invoke<Channel>(R.eventsWatch, calendarId, body, params, options);
  }

  /** `DELETE /calendars/{calendarId}/events/{eventId}` — deletes an event. */
  eventsDelete(
    calendarId: string,
    eventId: string,
    params: EventsDeleteParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.invoke<void>(R.eventsDelete, calendarId, eventId, params, options);
  }

  /** `GET /calendars/{calendarId}/events/{eventId}` — returns an event. */
  eventsGet(
    calendarId: string,
    eventId: string,
    params: EventsGetParams = {},
    options: RequestOptions = {}
  ): Promise<Event> {
    return this.invoke<Event>(R.eventsGet, calendarId, eventId, params, options);
  }

  /** `PATCH /calendars/{calendarId}/events/{eventId}` — updates an event using patch semantics. */
  eventsPatch(
    calendarId: string,
    eventId: string,
    body: Event,
    params: EventsMutationParams = {},
    options: RequestOptions = {}
  ): Promise<Event> {
    return this.invoke<Event>(R.eventsPatch, calendarId, eventId, body, params, options);
  }

  /** `PUT /calendars/{calendarId}/events/{eventId}` — updates an event. */
  eventsUpdate(
    calendarId: string,
    eventId: string,
    body: Event,
    params: EventsMutationParams = {},
    options: RequestOptions = {}
  ): Promise<Event> {
    return this.invoke<Event>(R.eventsUpdate, calendarId, eventId, body, params, options);
  }

  /** `GET /calendars/{calendarId}/events/{eventId}/instances` — returns recurring event instances. */
  eventsInstances(
    calendarId: string,
    eventId: string,
    params: EventsInstancesParams = {},
    options: RequestOptions = {}
  ): Promise<Events> {
    return this.invoke<Events>(R.eventsInstances, calendarId, eventId, params, options);
  }

  /** `POST /calendars/{calendarId}/events/{eventId}/move` — moves an event to another calendar. */
  eventsMove(
    calendarId: string,
    eventId: string,
    params: EventsMoveParams,
    options: RequestOptions = {}
  ): Promise<Event> {
    return this.invoke<Event>(R.eventsMove, calendarId, eventId, params, options);
  }

  /** `POST /channels/stop` — stops watching resources through a channel. */
  channelsStop(body: Channel, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.invoke<void>(R.channelsStop, body, params, options);
  }

  /** `GET /colors` — returns the colour definitions for calendars and events. */
  colorsGet(params: CommonParams = {}, options: RequestOptions = {}): Promise<Colors> {
    return this.invoke<Colors>(R.colorsGet, params, options);
  }

  /** `POST /freeBusy` — returns free/busy information for a set of calendars. */
  freebusyQuery(
    body: FreeBusyRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<FreeBusyResponse> {
    return this.invoke<FreeBusyResponse>(R.freebusyQuery, body, params, options);
  }

  /** `GET /users/me/calendarList` — returns the calendars on the user's calendar list. */
  calendarListList(params: CalendarListListParams = {}, options: RequestOptions = {}): Promise<CalendarList> {
    return this.invoke<CalendarList>(R.calendarListList, params, options);
  }

  /** `POST /users/me/calendarList` — inserts an existing calendar into the user's calendar list. */
  calendarListInsert(
    body: CalendarListEntry,
    params: CalendarListEntryParams = {},
    options: RequestOptions = {}
  ): Promise<CalendarListEntry> {
    return this.invoke<CalendarListEntry>(R.calendarListInsert, body, params, options);
  }

  /** `POST /users/me/calendarList/watch` — watches CalendarList resources. */
  calendarListWatch(
    body: Channel,
    params: CalendarListListParams = {},
    options: RequestOptions = {}
  ): Promise<Channel> {
    return this.invoke<Channel>(R.calendarListWatch, body, params, options);
  }

  /** `DELETE /users/me/calendarList/{calendarId}` — removes a calendar from the user's calendar list. */
  calendarListDelete(calendarId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.invoke<void>(R.calendarListDelete, calendarId, params, options);
  }

  /** `GET /users/me/calendarList/{calendarId}` — returns a calendar from the user's calendar list. */
  calendarListGet(
    calendarId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<CalendarListEntry> {
    return this.invoke<CalendarListEntry>(R.calendarListGet, calendarId, params, options);
  }

  /** `PATCH /users/me/calendarList/{calendarId}` — updates a calendar list entry using patch semantics. */
  calendarListPatch(
    calendarId: string,
    body: CalendarListEntry,
    params: CalendarListEntryParams = {},
    options: RequestOptions = {}
  ): Promise<CalendarListEntry> {
    return this.invoke<CalendarListEntry>(R.calendarListPatch, calendarId, body, params, options);
  }

  /** `PUT /users/me/calendarList/{calendarId}` — updates a calendar list entry. */
  calendarListUpdate(
    calendarId: string,
    body: CalendarListEntry,
    params: CalendarListEntryParams = {},
    options: RequestOptions = {}
  ): Promise<CalendarListEntry> {
    return this.invoke<CalendarListEntry>(R.calendarListUpdate, calendarId, body, params, options);
  }

  /** `GET /users/me/settings` — returns all user settings for the authenticated user. */
  settingsList(params: SettingsListParams = {}, options: RequestOptions = {}): Promise<Settings> {
    return this.invoke<Settings>(R.settingsList, params, options);
  }

  /** `POST /users/me/settings/watch` — watches Settings resources. */
  settingsWatch(body: Channel, params: SettingsListParams = {}, options: RequestOptions = {}): Promise<Channel> {
    return this.invoke<Channel>(R.settingsWatch, body, params, options);
  }

  /** `GET /users/me/settings/{setting}` — returns a single user setting. */
  settingsGet(setting: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Setting> {
    return this.invoke<Setting>(R.settingsGet, setting, params, options);
  }

  /**
   * Positional dispatch of a route: path parameters first (in template order),
   * then the optional request body, then the query parameters and options.
   */
  private invoke<T>(route: RouteDef, ...args: unknown[]): Promise<T> {
    let index = 0;
    const pathParams: string[] = [];
    for (let count = route.p.match(PATH_PARAM)?.length ?? 0; count > 0; count -= 1) {
      pathParams.push(args[index++] as string);
    }
    const body = route.b ? args[index++] : undefined;
    const params = (args[index] ?? {}) as Record<string, unknown>;
    const options = (args[index + 1] ?? {}) as RequestOptions;
    return this.call<T>(route.m, route.p, pathParams, queryOf(params, route.q), body, options);
  }

  /**
   * Perform one HTTP request with timeout, retry and abort support.
   *
   * Exposed so callers can reach any endpoint of the API, including ones added
   * upstream after this SDK was generated.
   */
  async call<T>(
    method: string,
    path: string,
    pathParams: readonly string[] = [],
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(path, pathParams), query);
    const payload = body === undefined ? undefined : JSON.stringify(stripUnsafeKeys(body));
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal, body: payload };
        const response = await this.fetchFn(url, init);
        const text = await readLimitedBody(response, MAX_RESPONSE_BYTES);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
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
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Read a response body, aborting once it exceeds `limit` bytes. */
async function readLimitedBody(response: Response, limit: number): Promise<string> {
  const stream = response.body;
  if (!stream) {
    return "";
  }
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new ApiError("Response body exceeds size limit", response.status, undefined);
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  return text + decoder.decode();
}

/** Convenience factory mirroring `new CalendarClient(options)`. */
export function createClient(options: ClientOptions = {}): CalendarClient {
  return new CalendarClient(options);
}
