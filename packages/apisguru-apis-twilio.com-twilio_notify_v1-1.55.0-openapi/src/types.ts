/**
 * TypeScript types for the Twilio Notify API v1 (1.55.0).
 *
 * Resource shapes mirror the `components.schemas` of
 * `specs/valid/apisguru-apis-twilio.com-twilio_notify_v1-1.55.0-openapi.json`.
 * Every field is optional and nullable where the OpenAPI document says so.
 */

/** Push service discriminator accepted by credentials. */
export type CredentialPushService = "gcm" | "apn" | "fcm";

/** Transport technology discriminator accepted by bindings. */
export type BindingType = "apn" | "gcm" | "sms" | "fcm" | "facebook-messenger" | "alexa";

/** Notification priority discriminator. */
export type NotificationPriority = "high" | "low";

/** Pagination metadata returned by Twilio list endpoints. */
export interface Meta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

/** A parsed push credential. */
export interface Credential {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  sandbox?: string | null;
  sid?: string | null;
  type?: CredentialPushService | null;
  url?: string | null;
}

/** A Notify service. */
export interface Service {
  account_sid?: string | null;
  alexa_skill_id?: string | null;
  apn_credential_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  default_alexa_notification_protocol_version?: string | null;
  default_apn_notification_protocol_version?: string | null;
  default_fcm_notification_protocol_version?: string | null;
  default_gcm_notification_protocol_version?: string | null;
  delivery_callback_enabled?: boolean | null;
  delivery_callback_url?: string | null;
  facebook_messenger_page_id?: string | null;
  fcm_credential_sid?: string | null;
  friendly_name?: string | null;
  gcm_credential_sid?: string | null;
  links?: Record<string, unknown> | null;
  log_enabled?: boolean | null;
  messaging_service_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

/** A device binding of a service. */
export interface Binding {
  account_sid?: string | null;
  address?: string | null;
  binding_type?: string | null;
  credential_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  endpoint?: string | null;
  identity?: string | null;
  links?: Record<string, unknown> | null;
  notification_protocol_version?: string | null;
  service_sid?: string | null;
  sid?: string | null;
  tags?: string[] | null;
  url?: string | null;
}

/** A dispatched notification. */
export interface Notification {
  account_sid?: string | null;
  action?: string | null;
  alexa?: unknown;
  apn?: unknown;
  body?: string | null;
  data?: unknown;
  date_created?: string | null;
  facebook_messenger?: unknown;
  fcm?: unknown;
  gcm?: unknown;
  identities?: string[] | null;
  priority?: NotificationPriority | null;
  segments?: string[] | null;
  service_sid?: string | null;
  sid?: string | null;
  sms?: unknown;
  sound?: string | null;
  tags?: string[] | null;
  title?: string | null;
  ttl?: number | null;
}

/** A page of credentials. */
export interface CredentialPage {
  credentials?: Credential[];
  meta?: Meta;
}

/** A page of services. */
export interface ServicePage {
  services?: Service[];
  meta?: Meta;
}

/** A page of bindings. */
export interface BindingPage {
  bindings?: Binding[];
  meta?: Meta;
}

/** Parameters accepted when listing credentials. */
export interface ListCredentialParams {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Body accepted when creating a credential. */
export interface CreateCredentialBody {
  Type: CredentialPushService;
  ApiKey?: string;
  Certificate?: string;
  FriendlyName?: string;
  PrivateKey?: string;
  Sandbox?: boolean;
  Secret?: string;
}

/** Body accepted when updating a credential. */
export interface UpdateCredentialBody {
  ApiKey?: string;
  Certificate?: string;
  FriendlyName?: string;
  PrivateKey?: string;
  Sandbox?: boolean;
  Secret?: string;
}

/** Parameters accepted when listing services. */
export interface ListServiceParams {
  FriendlyName?: string;
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Body accepted when creating a service. */
export interface CreateServiceBody {
  AlexaSkillId?: string;
  ApnCredentialSid?: string;
  DefaultAlexaNotificationProtocolVersion?: string;
  DefaultApnNotificationProtocolVersion?: string;
  DefaultFcmNotificationProtocolVersion?: string;
  DefaultGcmNotificationProtocolVersion?: string;
  DeliveryCallbackEnabled?: boolean;
  DeliveryCallbackUrl?: string;
  FacebookMessengerPageId?: string;
  FcmCredentialSid?: string;
  FriendlyName?: string;
  GcmCredentialSid?: string;
  LogEnabled?: boolean;
  MessagingServiceSid?: string;
}

/** Body accepted when updating a service. */
export type UpdateServiceBody = CreateServiceBody;

/** Parameters accepted when listing bindings. */
export interface ListBindingParams {
  StartDate?: string;
  EndDate?: string;
  Identity?: string[];
  Tag?: string[];
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Body accepted when creating a binding. */
export interface CreateBindingBody {
  Identity: string;
  BindingType: BindingType;
  Address: string;
  CredentialSid?: string;
  Endpoint?: string;
  NotificationProtocolVersion?: string;
  Tag?: string[];
}

/** Body accepted when creating a notification. */
export interface CreateNotificationBody {
  Action?: string;
  Alexa?: unknown;
  Apn?: unknown;
  Body?: string;
  Data?: unknown;
  DeliveryCallbackUrl?: string;
  FacebookMessenger?: unknown;
  Fcm?: unknown;
  Gcm?: unknown;
  Identity?: string[];
  Priority?: NotificationPriority;
  Segment?: string[];
  Sms?: unknown;
  Sound?: string;
  Tag?: string[];
  Title?: string;
  ToBinding?: string[];
  Ttl?: number;
}
