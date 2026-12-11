/**
 * Request parameter types of the Google Calendar API v3 SDK. Each interface
 * extends {@link CommonParams} and mirrors the query parameters (and, for
 * mutation operations, the optional JSON body) of its operations.
 */
import type {
  AclRule,
  Calendar,
  CalendarListEntry,
  Channel,
  Event,
  FreeBusyRequest,
} from "./models";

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

/** Body-carrying parameters of the calendar insert operation. */
export interface CalendarInsertParams extends CommonParams {
  calendar?: Calendar;
}

/** Body-carrying parameters of the calendar patch/update operations. */
export interface CalendarMutationParams extends CommonParams {
  calendar?: Calendar;
}

/** Parameters accepted by the ACL list/watch operations. */
export interface AclListParams extends CommonParams {
  maxResults?: number;
  pageToken?: string;
  showDeleted?: boolean;
  syncToken?: string;
  /** Notification channel, used by the watch operation. */
  channel?: Channel;
}

/** Parameters accepted by the ACL insert operation. */
export interface AclInsertParams extends CommonParams {
  sendNotifications?: boolean;
  aclRule?: AclRule;
}

/** Parameters accepted by the ACL patch/update operations. */
export interface AclRuleParams extends CommonParams {
  sendNotifications?: boolean;
  aclRule?: AclRule;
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
  /** Notification channel, used by the watch operation. */
  channel?: Channel;
}

/** Parameters accepted by the event insert operation. */
export interface EventsInsertParams extends CommonParams {
  conferenceDataVersion?: number;
  maxAttendees?: number;
  sendNotifications?: boolean;
  sendUpdates?: SendUpdates;
  supportsAttachments?: boolean;
  event?: Event;
}

/** Parameters accepted by the event import operation. */
export interface EventsImportParams extends CommonParams {
  conferenceDataVersion?: number;
  supportsAttachments?: boolean;
  event?: Event;
}

/** Parameters accepted by the event quickAdd operation. */
export interface EventsQuickAddParams extends CommonParams {
  /** Text describing the event, e.g. `Lunch with Jane at 12:00`. */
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
  event?: Event;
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
  /** Identifier of the calendar the event is moved to. */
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
  /** Notification channel, used by the watch operation. */
  channel?: Channel;
}

/** Parameters accepted by the calendar list insert/patch/update operations. */
export interface CalendarListEntryParams extends CommonParams {
  colorRgbFormat?: boolean;
  calendarListEntry?: CalendarListEntry;
}

/** Parameters accepted by the settings list/watch operations. */
export interface SettingsListParams extends CommonParams {
  maxResults?: number;
  pageToken?: string;
  syncToken?: string;
  /** Notification channel, used by the watch operation. */
  channel?: Channel;
}

/** Parameters accepted by the free/busy query operation. */
export interface FreeBusyParams extends CommonParams {
  freeBusyRequest?: FreeBusyRequest;
}

/** Parameters accepted by the channel stop operation. */
export interface ChannelStopParams extends CommonParams {
  channel?: Channel;
}
