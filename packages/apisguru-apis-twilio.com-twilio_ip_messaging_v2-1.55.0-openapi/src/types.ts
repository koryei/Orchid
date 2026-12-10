/**
 * Resource and enum types for the Twilio IP Messaging (Conversations) REST API v2.
 *
 * Every declaration mirrors `specs/valid/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi.json`.
 */

/** Push service provider used by credentials and bindings. */
export type PushServiceType = "gcm" | "apn" | "fcm";

/** Binding transport type (same vocabulary as {@link PushServiceType}). */
export type BindingType = PushServiceType;

/** Channel visibility. */
export type ChannelType = "public" | "private";

/** Header flag that enables webhook delivery for a mutation. */
export type WebhookEnabled = "true" | "false";

/** HTTP method a channel webhook is allowed to use. */
export type ChannelWebhookMethod = "GET" | "POST";

/** Channel webhook flavour. */
export type ChannelWebhookType = "webhook" | "trigger" | "studio";

/** Message ordering for list operations. */
export type MessageOrder = "asc" | "desc";

/** Role scope. */
export type RoleType = "channel" | "deployment";

/** Membership status of a user inside a channel. */
export type UserChannelStatus = "joined" | "invited" | "not_participating";

/** Notification level of a user inside a channel. */
export type NotificationLevel = "default" | "muted";

/** HTTP method accepted by the service webhook configuration. */
export type ServiceWebhookMethod = "HEAD" | "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** Pagination metadata returned by every list operation. */
export interface Meta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

/** Shared fields present on every IP Messaging resource. */
export interface Resource {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  sid?: string | null;
  url?: string | null;
}

/** A push credential. */
export interface Credential extends Resource {
  friendly_name?: string | null;
  sandbox?: string | null;
  type?: PushServiceType | null;
}

/** A service (the top-level IP Messaging container). */
export interface Service extends Resource {
  consumption_report_interval?: number | null;
  default_channel_creator_role_sid?: string | null;
  default_channel_role_sid?: string | null;
  default_service_role_sid?: string | null;
  friendly_name?: string | null;
  limits?: Record<string, unknown> | null;
  links?: Record<string, string> | null;
  media?: Record<string, unknown> | null;
  notifications?: Record<string, unknown> | null;
  post_webhook_retry_count?: number | null;
  post_webhook_url?: string | null;
  pre_webhook_retry_count?: number | null;
  pre_webhook_url?: string | null;
  reachability_enabled?: boolean | null;
  read_status_enabled?: boolean | null;
  typing_indicator_timeout?: number | null;
  webhook_filters?: string[] | null;
  webhook_method?: string | null;
}

/** A service-scoped push binding. */
export interface Binding extends Resource {
  binding_type?: BindingType | null;
  credential_sid?: string | null;
  endpoint?: string | null;
  identity?: string | null;
  links?: Record<string, string> | null;
  message_types?: string[] | null;
  service_sid?: string | null;
}

/** A channel inside a service. */
export interface Channel extends Resource {
  attributes?: string | null;
  created_by?: string | null;
  friendly_name?: string | null;
  links?: Record<string, string> | null;
  members_count?: number | null;
  messages_count?: number | null;
  service_sid?: string | null;
  type?: ChannelType | null;
  unique_name?: string | null;
}

/** A webhook configured on a channel. */
export interface ChannelWebhook extends Resource {
  channel_sid?: string | null;
  configuration?: Record<string, unknown> | null;
  service_sid?: string | null;
  type?: string | null;
}

/** An invitation to join a channel. */
export interface Invite extends Resource {
  channel_sid?: string | null;
  created_by?: string | null;
  identity?: string | null;
  role_sid?: string | null;
  service_sid?: string | null;
}

/** A channel member. */
export interface Member extends Resource {
  attributes?: string | null;
  channel_sid?: string | null;
  identity?: string | null;
  last_consumed_message_index?: number | null;
  last_consumption_timestamp?: string | null;
  role_sid?: string | null;
  service_sid?: string | null;
}

/** A channel message. */
export interface Message extends Resource {
  attributes?: string | null;
  body?: string | null;
  channel_sid?: string | null;
  from?: string | null;
  index?: number | null;
  last_updated_by?: string | null;
  media?: Record<string, unknown> | null;
  service_sid?: string | null;
  to?: string | null;
  type?: string | null;
  was_edited?: boolean | null;
}

/** A service role. */
export interface Role extends Resource {
  friendly_name?: string | null;
  permissions?: string[] | null;
  service_sid?: string | null;
  type?: RoleType | null;
}

/** A user of a service. */
export interface User extends Resource {
  attributes?: string | null;
  friendly_name?: string | null;
  identity?: string | null;
  is_notifiable?: boolean | null;
  is_online?: boolean | null;
  joined_channels_count?: number | null;
  links?: Record<string, string> | null;
  role_sid?: string | null;
  service_sid?: string | null;
}

/** A binding owned by a user. */
export interface UserBinding extends Resource {
  binding_type?: BindingType | null;
  credential_sid?: string | null;
  endpoint?: string | null;
  identity?: string | null;
  message_types?: string[] | null;
  service_sid?: string | null;
  user_sid?: string | null;
}

/** A channel as seen from a user's perspective. */
export interface UserChannel extends Resource {
  channel_sid?: string | null;
  last_consumed_message_index?: number | null;
  links?: Record<string, string> | null;
  member_sid?: string | null;
  notification_level?: NotificationLevel | null;
  service_sid?: string | null;
  status?: UserChannelStatus | null;
  unread_messages_count?: number | null;
  user_sid?: string | null;
}

/** Paginated credential list. */
export interface CredentialPage {
  credentials?: Credential[];
  meta?: Meta;
}

/** Paginated service list. */
export interface ServicePage {
  services?: Service[];
  meta?: Meta;
}

/** Paginated binding list. */
export interface BindingPage {
  bindings?: Binding[];
  meta?: Meta;
}

/** Paginated channel list. */
export interface ChannelPage {
  channels?: Channel[];
  meta?: Meta;
}

/** Paginated invite list. */
export interface InvitePage {
  invites?: Invite[];
  meta?: Meta;
}

/** Paginated member list. */
export interface MemberPage {
  members?: Member[];
  meta?: Meta;
}

/** Paginated message list. */
export interface MessagePage {
  messages?: Message[];
  meta?: Meta;
}

/** Paginated channel webhook list. */
export interface ChannelWebhookPage {
  webhooks?: ChannelWebhook[];
  meta?: Meta;
}

/** Paginated role list. */
export interface RolePage {
  roles?: Role[];
  meta?: Meta;
}

/** Paginated user list. */
export interface UserPage {
  users?: User[];
  meta?: Meta;
}

/** Paginated user binding list. */
export interface UserBindingPage {
  bindings?: UserBinding[];
  meta?: Meta;
}

/** Paginated user channel list. */
export interface UserChannelPage {
  channels?: UserChannel[];
  meta?: Meta;
}
