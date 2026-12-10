/**
 * Type definitions for the Twilio Intelligence API (v2).
 *
 * Response models mirror `components.schemas` of the published OpenAPI
 * document; input models mirror each operation's request body and query
 * parameters.
 */

/** Pagination metadata returned alongside every list response. */
export interface Meta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

/** HTTP method used by a Service webhook. */
export type ServiceHttpMethod = "GET" | "POST" | "NULL";

/** A Speech Recognition service resource. */
export interface Service {
  account_sid?: string | null;
  auto_redaction?: boolean | null;
  auto_transcribe?: boolean | null;
  data_logging?: boolean | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  language_code?: string | null;
  media_redaction?: boolean | null;
  sid?: string | null;
  unique_name?: string | null;
  url?: string | null;
  version?: number | null;
  webhook_http_method?: ServiceHttpMethod | null;
  webhook_url?: string | null;
}

/** Page of {@link Service} resources. */
export interface ServiceList {
  meta?: Meta;
  services?: Service[];
}

/** Lifecycle status of a Transcript. */
export type TranscriptStatus = "queued" | "in-progress" | "completed" | "failed" | "canceled";

/** A transcript produced by a Service. */
export interface Transcript {
  account_sid?: string | null;
  channel?: Record<string, unknown> | null;
  customer_key?: string | null;
  data_logging?: boolean | null;
  date_created?: string | null;
  date_updated?: string | null;
  duration?: number | null;
  language_code?: string | null;
  links?: Record<string, unknown> | null;
  media_start_time?: string | null;
  redaction?: boolean | null;
  service_sid?: string | null;
  sid?: string | null;
  status?: TranscriptStatus | null;
  url?: string | null;
}

/** Page of {@link Transcript} resources. */
export interface TranscriptList {
  meta?: Meta;
  transcripts?: Transcript[];
}

/** Download information for a Transcript's media. */
export interface TranscriptMedia {
  account_sid?: string | null;
  media_url?: string | null;
  service_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

/** Language Understanding operator type. */
export type OperatorType =
  | "conversation_classify"
  | "utterance_classify"
  | "extract"
  | "extract_normalize"
  | "pii_extract";

/** Result produced by one Language Understanding operator over a Transcript. */
export interface OperatorResult {
  extract_match?: boolean | null;
  extract_results?: unknown;
  label_probabilities?: unknown;
  match_probability?: number | null;
  name?: string | null;
  normalized_result?: string | null;
  operator_sid?: string | null;
  operator_type?: OperatorType | null;
  predicted_label?: string | null;
  predicted_probability?: number | null;
  text_generation_results?: unknown;
  transcript_sid?: string | null;
  url?: string | null;
  utterance_match?: boolean | null;
  utterance_results?: unknown[] | null;
}

/** Page of {@link OperatorResult} resources. */
export interface OperatorResultList {
  meta?: Meta;
  operator_results?: OperatorResult[];
}

/** One sentence of a Transcript. */
export interface Sentence {
  confidence?: number | null;
  end_time?: number | null;
  media_channel?: number | null;
  sentence_index?: number | null;
  sid?: string | null;
  start_time?: number | null;
  transcript?: string | null;
}

/** Page of {@link Sentence} resources. */
export interface SentenceList {
  meta?: Meta;
  sentences?: Sentence[];
}

/** Query parameters accepted by the Service list operation. */
export type ListServiceParams = {
  /** How many resources to return in each list page (1 - 1000, default 50). */
  PageSize?: number;
  /** The page index. This value is simply for client state. */
  Page?: number;
  /** The page token, provided by the API. */
  PageToken?: string;
};

/** Form body accepted by the Service create operation. */
export type CreateServiceParams = {
  /** Unique, addressable name assigned by the developer. */
  UniqueName: string;
  /** Automatically redact PII from all transcripts made on this service. */
  AutoRedaction?: boolean;
  /** Automatically transcribe all recordings made on the account. */
  AutoTranscribe?: boolean;
  /** Allow Twilio to use customer data to improve its models. */
  DataLogging?: boolean;
  /** Human readable description of this resource, up to 64 characters. */
  FriendlyName?: string;
  /** The default language code of the audio. */
  LanguageCode?: string;
  /** Automatically redact PII from all transcript media made on this service. */
  MediaRedaction?: boolean;
  /** The HTTP method for the Webhook. One of `GET` or `POST`. */
  WebhookHttpMethod?: ServiceHttpMethod;
  /** The URL Twilio will request when executing the Webhook. */
  WebhookUrl?: string;
};

/** Form body accepted by the Service update operation. */
export type UpdateServiceParams = {
  AutoRedaction?: boolean;
  AutoTranscribe?: boolean;
  DataLogging?: boolean;
  FriendlyName?: string;
  LanguageCode?: string;
  MediaRedaction?: boolean;
  UniqueName?: string;
  WebhookHttpMethod?: ServiceHttpMethod;
  WebhookUrl?: string;
};

/** Query parameters accepted by the Transcript list operation. */
export type ListTranscriptParams = {
  /** The unique SID identifier of the Service. */
  ServiceSid?: string;
  /** Filter by before StartTime. */
  BeforeStartTime?: string;
  /** Filter by after StartTime. */
  AfterStartTime?: string;
  /** Filter by before DateCreated. */
  BeforeDateCreated?: string;
  /** Filter by after DateCreated. */
  AfterDateCreated?: string;
  /** Filter by status. */
  Status?: string;
  /** Filter by Language Code. */
  LanguageCode?: string;
  /** Filter by SourceSid. */
  SourceSid?: string;
  PageSize?: number;
  Page?: number;
  PageToken?: string;
};

/** Form body accepted by the Transcript create operation. */
export type CreateTranscriptParams = {
  /** The unique SID identifier of the Service. */
  ServiceSid: string;
  /** Media Channel describing Transcript Source and Participant Mapping. */
  Channel: Record<string, unknown>;
  /** Client provided metadata, up to 64 double-byte UTF8 characters. */
  CustomerKey?: string;
  /** ISO 8601 timestamp of when the Transcript's media started. */
  MediaStartTime?: string;
};

/** Query parameters accepted by the media fetch operation. */
export type FetchMediaParams = {
  /** Grant access to PII redacted/unredacted media. */
  Redacted?: boolean;
};

/** Query parameters accepted by the operator result list operation. */
export type ListOperatorResultParams = {
  /** Grant access to PII redacted/unredacted operator output. */
  Redacted?: boolean;
  PageSize?: number;
  Page?: number;
  PageToken?: string;
};

/** Query parameters accepted by the operator result fetch operation. */
export type FetchOperatorResultParams = {
  /** Grant access to PII redacted/unredacted operator output. */
  Redacted?: boolean;
};

/** Query parameters accepted by the sentence list operation. */
export type ListSentenceParams = {
  /** Grant access to PII redacted/unredacted sentences. */
  Redacted?: boolean;
  PageSize?: number;
  Page?: number;
  PageToken?: string;
};
