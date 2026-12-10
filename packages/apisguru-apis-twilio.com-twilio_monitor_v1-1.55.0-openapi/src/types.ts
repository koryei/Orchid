/**
 * Type definitions for the Twilio Monitor API v1 resources.
 *
 * Mirrors `components.schemas` of
 * `specs/valid/apisguru-apis-twilio.com-twilio_monitor_v1-1.55.0-openapi.json`.
 */

/** The HTTP methods Twilio reports for a request that generated an alert. */
export type HttpMethod = "HEAD" | "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** A debugger alert resource (`monitor.v1.alert`). */
export interface Alert {
  account_sid?: string | null;
  alert_text?: string | null;
  api_version?: string | null;
  date_created?: string | null;
  date_generated?: string | null;
  date_updated?: string | null;
  error_code?: string | null;
  log_level?: string | null;
  more_info?: string | null;
  request_method?: HttpMethod | null;
  request_url?: string | null;
  resource_sid?: string | null;
  service_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

/** A single fetched alert including request/response diagnostics (`monitor.v1.alert-instance`). */
export interface AlertInstance extends Alert {
  request_headers?: string | null;
  request_variables?: string | null;
  response_body?: string | null;
  response_headers?: string | null;
}

/** A debugger event resource (`monitor.v1.event`). */
export interface Event {
  account_sid?: string | null;
  actor_sid?: string | null;
  actor_type?: string | null;
  description?: string | null;
  event_data?: unknown;
  event_date?: string | null;
  event_type?: string | null;
  links?: Record<string, unknown> | null;
  resource_sid?: string | null;
  resource_type?: string | null;
  sid?: string | null;
  source?: string | null;
  source_ip_address?: string | null;
  url?: string | null;
}

/** Pagination metadata returned by list operations. */
export interface ListMeta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

/** Response envelope of `ListAlert`. */
export interface ListAlertResponse {
  alerts?: Alert[];
  meta?: ListMeta;
}

/** Response envelope of `ListEvent`. */
export interface ListEventResponse {
  events?: Event[];
  meta?: ListMeta;
}

/** Filters accepted by `ListAlert`. */
export interface ListAlertParams {
  /** Only show alerts for this log-level: `error`, `warning`, `notice` or `debug`. */
  LogLevel?: string;
  /** Only include alerts that occurred on or after this GMT date/time. */
  StartDate?: string;
  /** Only include alerts that occurred on or before this GMT date/time. */
  EndDate?: string;
  /** How many resources to return in each list page (1-1000, default 50). */
  PageSize?: number;
  /** The page index, for client state. */
  Page?: number;
  /** The page token, provided by the API. */
  PageToken?: string;
}

/** Filters accepted by `ListEvent`. */
export interface ListEventParams {
  /** Only include events initiated by this actor SID. */
  ActorSid?: string;
  /** Only include events of this event type. */
  EventType?: string;
  /** Only include events that refer to this resource SID. */
  ResourceSid?: string;
  /** Only include events that originated from this IP address. */
  SourceIpAddress?: string;
  /** Only include events that occurred on or after this GMT date. */
  StartDate?: string;
  /** Only include events that occurred on or before this GMT date. */
  EndDate?: string;
  /** How many resources to return in each list page (1-1000, default 50). */
  PageSize?: number;
  /** The page index, for client state. */
  Page?: number;
  /** The page token, provided by the API. */
  PageToken?: string;
}
