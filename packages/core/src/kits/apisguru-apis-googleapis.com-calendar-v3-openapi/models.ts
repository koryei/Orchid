/**
 * Data model of the Google Calendar API v3: single resources.
 *
 * Collection and composite resources (`Event`, `Events`, `Colors`, ...) live
 * in `./models-collections` and are re-exported here.
 */

export type * from "./models-collections";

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
