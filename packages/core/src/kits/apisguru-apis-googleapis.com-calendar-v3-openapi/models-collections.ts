import type {
  ConferenceData,
  ConferenceProperties,
  EventAttachment,
  EventAttendee,
  EventDateTime,
  EventReminder,
} from "./models";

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
