/**
 * Types for the Twilio Bulkexports v1 REST API (1.55.0).
 *
 * Every interface mirrors a `components.schemas` entry or a request body of
 * `specs/valid/apisguru-apis-twilio.com-twilio_bulkexports_v1-1.55.0-openapi.json`.
 */

/** `bulkexports.v1.export` - an Export resource such as Messages or Calls. */
export interface ExportResource {
  /** Dictionary of URL links to nested resources of this Export. */
  readonly links?: Record<string, unknown> | null;
  /** The type of communication: Messages, Calls, Conferences or Participants. */
  readonly resource_type?: string | null;
  /** The URL of this resource. */
  readonly url?: string | null;
}

/** `bulkexports.v1.export.day` - one UTC day of exported data. */
export interface ExportDay {
  /** ISO 8601 date when the resource was created. */
  readonly create_date?: string | null;
  /** ISO 8601 date of the resources in the file, for a UTC day. */
  readonly day?: string | null;
  /** Friendly name specified when creating the job. */
  readonly friendly_name?: string | null;
  /** The type of communication covered by this day. */
  readonly resource_type?: string | null;
  /** Size of the day's data file in bytes. */
  readonly size?: number | null;
}

/** `bulkexports.v1.export.day-instance` - a temporary redirect to a day's file. */
export interface ExportDayInstance {
  readonly redirect_to?: string | null;
}

/** `bulkexports.v1.export.export_custom_job` - an on-demand export job. */
export interface ExportCustomJob {
  /** Status breakdown grouped by `status`, with counts and day lists. */
  readonly details?: unknown;
  /** Optional email notified on completion. */
  readonly email?: string | null;
  /** The end day of the export. */
  readonly end_day?: string | null;
  /** Estimated time until the job completes. */
  readonly estimated_completion_time?: string | null;
  /** Friendly name specified when creating the job. */
  readonly friendly_name?: string | null;
  /** Position in the job queue, 1 being next. */
  readonly job_queue_position?: string | null;
  /** The job SID returned when the custom export was created. */
  readonly job_sid?: string | null;
  /** The type of communication covered by the job. */
  readonly resource_type?: string | null;
  /** The start day of the export. */
  readonly start_day?: string | null;
  /** Method used to call the completion webhook. */
  readonly webhook_method?: string | null;
  /** URL called on job completion. */
  readonly webhook_url?: string | null;
}

/** `bulkexports.v1.export.job` - a single export job instance. */
export interface ExportJob extends ExportCustomJob {
  readonly url?: string | null;
}

/** `bulkexports.v1.export_configuration` - webhook configuration for an Export. */
export interface ExportConfiguration {
  /** Whether Twilio generates each day's file automatically. */
  readonly enabled?: boolean | null;
  /** The type of communication covered by this configuration. */
  readonly resource_type?: string | null;
  /** The URL of this resource. */
  readonly url?: string | null;
  /** GET or POST, used to call the webhook URL. */
  readonly webhook_method?: string | null;
  /** Destination URL for the completion webhook. */
  readonly webhook_url?: string | null;
}

/** Pagination metadata returned by Twilio list endpoints. */
export interface ListMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** Response of `ListDay`. */
export interface DayList {
  readonly days?: ExportDay[];
  readonly meta?: ListMeta;
}

/** Response of `ListExportCustomJob`. */
export interface ExportCustomJobList {
  readonly jobs?: ExportCustomJob[];
  readonly meta?: ListMeta;
}

/** Common list query parameters (`PageSize`, `Page`, `PageToken`). */
export interface PageQuery {
  /** How many resources to return per page (default 50, maximum 1000). */
  readonly PageSize?: number;
  /** The page index, used for client state. */
  readonly Page?: number;
  /** The page token provided by the API. */
  readonly PageToken?: string;
}

/** Body of `UpdateExportConfiguration`. */
export interface UpdateExportConfigurationRequest {
  /** If true, Twilio generates every day's file automatically. */
  readonly Enabled?: boolean;
  /** GET or POST for the webhook call. */
  readonly WebhookMethod?: string;
  /** Destination URL for the webhook. */
  readonly WebhookUrl?: string;
}

/** Body of `CreateExportCustomJob`. */
export interface CreateExportCustomJobRequest {
  /** Start day, `yyyy-mm-dd`. */
  readonly StartDay: string;
  /** End day, `yyyy-mm-dd`; inclusive and at least 2 days in the past. */
  readonly EndDay: string;
  /** Friendly name for the job. */
  readonly FriendlyName: string;
  /** Optional completion notification email. */
  readonly Email?: string;
  /** Webhook method, requires `WebhookUrl`. */
  readonly WebhookMethod?: string;
  /** Webhook URL, requires `WebhookMethod`. */
  readonly WebhookUrl?: string;
}
