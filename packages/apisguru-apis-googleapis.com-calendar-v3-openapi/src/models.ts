/**
 * Data model of the Google Calendar API v3, as accepted and returned by the
 * zero-dependency SDK. Every interface is structural and fully optional, the
 * shape follows the OpenAPI document.
 */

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
