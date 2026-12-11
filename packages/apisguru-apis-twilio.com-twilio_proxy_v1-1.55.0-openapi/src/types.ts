/**
 * Types for the Twilio Proxy API (v1, 1.55.0).
 *
 * Every declaration here is erased at build time, so the whole file costs
 * nothing in the shipped bundle.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Fresh credentials produced by {@link ProxyClientConfig.refreshCredentials}. */
export interface Credentials {
  accountSid: string;
  authToken: string;
}

/** Configuration for the Proxy client. */
export interface ProxyClientConfig {
  baseUrl?: string;
  accountSid?: string;
  authToken?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /**
   * Called once per client when the API answers 401. Concurrent callers share
   * a single in-flight refresh, so a token race never duplicates work.
   */
  refreshCredentials?: () => Promise<Credentials>;
}

export type GeoMatchLevel = "area-code" | "overlay" | "radius" | "country";
export type NumberSelectionBehavior = "avoid-sticky" | "prefer-sticky";
export type SessionMode = "message-only" | "voice-only" | "voice-and-message";
export type SessionStatus = "open" | "in-progress" | "closed" | "failed" | "unknown";
export type InteractionType = "message" | "voice" | "unknown";
export type InteractionResourceStatus =
  | "accepted"
  | "answered"
  | "busy"
  | "canceled"
  | "completed"
  | "deleted"
  | "delivered"
  | "delivery-unknown"
  | "failed"
  | "in-progress"
  | "initiated"
  | "no-answer"
  | "queued"
  | "received"
  | "receiving"
  | "ringing"
  | "scheduled"
  | "sending"
  | "sent"
  | "undelivered"
  | "unknown";

export interface ListMeta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

export interface Service {
  account_sid?: string | null;
  callback_url?: string | null;
  chat_instance_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  default_ttl?: number | null;
  geo_match_level?: GeoMatchLevel | null;
  intercept_callback_url?: string | null;
  links?: JsonObject | null;
  number_selection_behavior?: NumberSelectionBehavior | null;
  out_of_session_callback_url?: string | null;
  sid?: string | null;
  unique_name?: string | null;
  url?: string | null;
}

export interface PhoneNumberCapabilities {
  fax?: boolean;
  mms?: boolean;
  sms?: boolean;
  voice?: boolean;
}

export interface PhoneNumber {
  account_sid?: string | null;
  capabilities?: PhoneNumberCapabilities | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  in_use?: number | null;
  is_reserved?: boolean | null;
  iso_country?: string | null;
  phone_number?: string | null;
  service_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

export interface Session {
  account_sid?: string | null;
  closed_reason?: string | null;
  date_created?: string | null;
  date_ended?: string | null;
  date_expiry?: string | null;
  date_last_interaction?: string | null;
  date_started?: string | null;
  date_updated?: string | null;
  links?: JsonObject | null;
  mode?: SessionMode | null;
  service_sid?: string | null;
  sid?: string | null;
  status?: SessionStatus | null;
  ttl?: number | null;
  unique_name?: string | null;
  url?: string | null;
}

export interface Interaction {
  account_sid?: string | null;
  data?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  inbound_participant_sid?: string | null;
  inbound_resource_sid?: string | null;
  inbound_resource_status?: InteractionResourceStatus | null;
  inbound_resource_type?: string | null;
  inbound_resource_url?: string | null;
  outbound_participant_sid?: string | null;
  outbound_resource_sid?: string | null;
  outbound_resource_status?: InteractionResourceStatus | null;
  outbound_resource_type?: string | null;
  outbound_resource_url?: string | null;
  service_sid?: string | null;
  session_sid?: string | null;
  sid?: string | null;
  type?: InteractionType | null;
  url?: string | null;
}

export interface Participant {
  account_sid?: string | null;
  date_created?: string | null;
  date_deleted?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  identifier?: string | null;
  links?: JsonObject | null;
  proxy_identifier?: string | null;
  proxy_identifier_sid?: string | null;
  service_sid?: string | null;
  session_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

export interface MessageInteraction {
  account_sid?: string | null;
  data?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  inbound_participant_sid?: string | null;
  inbound_resource_sid?: string | null;
  inbound_resource_status?: InteractionResourceStatus | null;
  inbound_resource_type?: string | null;
  inbound_resource_url?: string | null;
  outbound_participant_sid?: string | null;
  outbound_resource_sid?: string | null;
  outbound_resource_status?: InteractionResourceStatus | null;
  outbound_resource_type?: string | null;
  outbound_resource_url?: string | null;
  participant_sid?: string | null;
  service_sid?: string | null;
  session_sid?: string | null;
  sid?: string | null;
  type?: InteractionType | null;
  url?: string | null;
}

export interface ShortCode {
  account_sid?: string | null;
  capabilities?: PhoneNumberCapabilities | null;
  date_created?: string | null;
  date_updated?: string | null;
  is_reserved?: boolean | null;
  iso_country?: string | null;
  service_sid?: string | null;
  short_code?: string | null;
  sid?: string | null;
  url?: string | null;
}

export interface ServiceList {
  meta?: ListMeta;
  services?: Service[];
}

export interface PhoneNumberList {
  meta?: ListMeta;
  phone_numbers?: PhoneNumber[];
}

export interface SessionList {
  meta?: ListMeta;
  sessions?: Session[];
}

export interface InteractionList {
  meta?: ListMeta;
  interactions?: Interaction[];
}

export interface ParticipantList {
  meta?: ListMeta;
  participants?: Participant[];
}

export interface MessageInteractionList {
  meta?: ListMeta;
  interactions?: MessageInteraction[];
}

export interface ShortCodeList {
  meta?: ListMeta;
  short_codes?: ShortCode[];
}

export interface PageParams {
  pageSize?: number;
  page?: number;
  pageToken?: string;
}

export interface CreateServiceRequest {
  UniqueName: string;
  CallbackUrl?: string;
  ChatInstanceSid?: string;
  DefaultTtl?: number;
  GeoMatchLevel?: GeoMatchLevel;
  InterceptCallbackUrl?: string;
  NumberSelectionBehavior?: NumberSelectionBehavior;
  OutOfSessionCallbackUrl?: string;
}

export interface UpdateServiceRequest {
  CallbackUrl?: string;
  ChatInstanceSid?: string;
  DefaultTtl?: number;
  GeoMatchLevel?: GeoMatchLevel;
  InterceptCallbackUrl?: string;
  NumberSelectionBehavior?: NumberSelectionBehavior;
  OutOfSessionCallbackUrl?: string;
  UniqueName?: string;
}

export interface CreatePhoneNumberRequest {
  IsReserved?: boolean;
  PhoneNumber?: string;
  Sid?: string;
}

export interface UpdatePhoneNumberRequest {
  IsReserved?: boolean;
}

export interface CreateSessionRequest {
  DateExpiry?: string;
  Mode?: SessionMode;
  Participants?: unknown[];
  Status?: SessionStatus;
  Ttl?: number;
  UniqueName?: string;
}

export interface UpdateSessionRequest {
  DateExpiry?: string;
  Status?: SessionStatus;
  Ttl?: number;
}

export interface CreateParticipantRequest {
  Identifier: string;
  FriendlyName?: string;
  ProxyIdentifier?: string;
  ProxyIdentifierSid?: string;
}

export interface CreateMessageInteractionRequest {
  Body?: string;
  MediaUrl?: string[];
}

export interface CreateShortCodeRequest {
  Sid: string;
}

export interface UpdateShortCodeRequest {
  IsReserved?: boolean;
}
