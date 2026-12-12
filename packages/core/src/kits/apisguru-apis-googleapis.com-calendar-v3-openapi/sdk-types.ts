/**
 * Typed shortcut methods of the Google Calendar SDK, one per route table row.
 *
 * Arguments are positional: path parameters first (in template order), then
 * the JSON request body for body-carrying operations, then the parameter bag,
 * then the per-call {@link RequestOptions}.
 */
import type {
  AclInsertParams,
  AclListParams,
  AclRuleParams,
  CalendarListEntryParams,
  CalendarListListParams,
  ChannelStopParams,
  CommonParams,
  EventsDeleteParams,
  EventsGetParams,
  EventsImportParams,
  EventsInsertParams,
  EventsInstancesParams,
  EventsListParams,
  EventsMoveParams,
  EventsMutationParams,
  EventsQuickAddParams,
  RequestOptions,
  SettingsListParams,
} from "./params";
import type {
  Acl,
  AclRule,
  Calendar,
  CalendarList,
  CalendarListEntry,
  Channel,
  Colors,
  Event,
  Events,
  FreeBusyRequest,
  FreeBusyResponse,
  Setting,
  Settings,
} from "./models";

/** Signature of every generated shortcut method. */
export type OperationMethod = (...args: unknown[]) => Promise<unknown>;

/** Typed shortcut methods, one per route table row. */
export interface CalendarSdk {
  calendarsInsert(body?: Calendar, params?: CommonParams, options?: RequestOptions): Promise<Calendar>;
  calendarsDelete(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<void>;
  calendarsGet(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<Calendar>;
  calendarsPatch(
    calendarId: string,
    body?: Calendar,
    params?: CommonParams,
    options?: RequestOptions
  ): Promise<Calendar>;
  calendarsUpdate(
    calendarId: string,
    body?: Calendar,
    params?: CommonParams,
    options?: RequestOptions
  ): Promise<Calendar>;
  aclList(calendarId: string, params?: AclListParams, options?: RequestOptions): Promise<Acl>;
  aclInsert(
    calendarId: string,
    body?: AclRule,
    params?: AclInsertParams,
    options?: RequestOptions
  ): Promise<AclRule>;
  aclWatch(calendarId: string, body?: Channel, params?: AclListParams, options?: RequestOptions): Promise<Channel>;
  aclDelete(calendarId: string, ruleId: string, params?: CommonParams, options?: RequestOptions): Promise<void>;
  aclGet(calendarId: string, ruleId: string, params?: CommonParams, options?: RequestOptions): Promise<AclRule>;
  aclPatch(
    calendarId: string,
    ruleId: string,
    body?: AclRule,
    params?: AclRuleParams,
    options?: RequestOptions
  ): Promise<AclRule>;
  aclUpdate(
    calendarId: string,
    ruleId: string,
    body?: AclRule,
    params?: AclRuleParams,
    options?: RequestOptions
  ): Promise<AclRule>;
  calendarsClear(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<void>;
  eventsList(calendarId: string, params?: EventsListParams, options?: RequestOptions): Promise<Events>;
  eventsInsert(calendarId: string, body?: Event, params?: EventsInsertParams, options?: RequestOptions): Promise<Event>;
  eventsImport(calendarId: string, body?: Event, params?: EventsImportParams, options?: RequestOptions): Promise<Event>;
  eventsQuickAdd(calendarId: string, params: EventsQuickAddParams, options?: RequestOptions): Promise<Event>;
  eventsWatch(calendarId: string, body?: Channel, params?: EventsListParams, options?: RequestOptions): Promise<Channel>;
  eventsDelete(
    calendarId: string,
    eventId: string,
    params?: EventsDeleteParams,
    options?: RequestOptions
  ): Promise<void>;
  eventsGet(calendarId: string, eventId: string, params?: EventsGetParams, options?: RequestOptions): Promise<Event>;
  eventsPatch(
    calendarId: string,
    eventId: string,
    body?: Event,
    params?: EventsMutationParams,
    options?: RequestOptions
  ): Promise<Event>;
  eventsUpdate(
    calendarId: string,
    eventId: string,
    body?: Event,
    params?: EventsMutationParams,
    options?: RequestOptions
  ): Promise<Event>;
  eventsInstances(
    calendarId: string,
    eventId: string,
    params?: EventsInstancesParams,
    options?: RequestOptions
  ): Promise<Events>;
  eventsMove(
    calendarId: string,
    eventId: string,
    params: EventsMoveParams,
    options?: RequestOptions
  ): Promise<Event>;
  channelsStop(body?: Channel, params?: ChannelStopParams, options?: RequestOptions): Promise<void>;
  colorsGet(params?: CommonParams, options?: RequestOptions): Promise<Colors>;
  freebusyQuery(
    body?: FreeBusyRequest,
    params?: CommonParams,
    options?: RequestOptions
  ): Promise<FreeBusyResponse>;
  calendarListList(params?: CalendarListListParams, options?: RequestOptions): Promise<CalendarList>;
  calendarListInsert(
    body?: CalendarListEntry,
    params?: CalendarListEntryParams,
    options?: RequestOptions
  ): Promise<CalendarListEntry>;
  calendarListWatch(body?: Channel, params?: CalendarListListParams, options?: RequestOptions): Promise<Channel>;
  calendarListDelete(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<void>;
  calendarListGet(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<CalendarListEntry>;
  calendarListPatch(
    calendarId: string,
    body?: CalendarListEntry,
    params?: CalendarListEntryParams,
    options?: RequestOptions
  ): Promise<CalendarListEntry>;
  calendarListUpdate(
    calendarId: string,
    body?: CalendarListEntry,
    params?: CalendarListEntryParams,
    options?: RequestOptions
  ): Promise<CalendarListEntry>;
  settingsList(params?: SettingsListParams, options?: RequestOptions): Promise<Settings>;
  settingsWatch(body?: Channel, params?: SettingsListParams, options?: RequestOptions): Promise<Channel>;
  settingsGet(setting: string, params?: CommonParams, options?: RequestOptions): Promise<Setting>;
}
