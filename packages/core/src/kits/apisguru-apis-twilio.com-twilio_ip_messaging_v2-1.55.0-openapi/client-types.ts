/** Configuration, per-call options and form bodies of the IP Messaging client. */
import type {
  BindingType,
  ChannelType,
  ChannelWebhookMethod,
  ChannelWebhookType,
  MessageOrder,
  NotificationLevel,
  PushServiceType,
  RoleType,
  ServiceWebhookMethod,
  WebhookEnabled,
} from "./types";

/** Credentials for HTTP basic auth (`accountSid`:`authToken`). */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for the IP Messaging client. */
export interface ClientConfig {
  /** API origin, defaults to the service origin. */
  baseUrl?: string;
  /** Twilio account SID used for HTTP basic auth. */
  accountSid?: string;
  /** Twilio auth token (or an async provider) used for HTTP basic auth. */
  authToken?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff or Retry-After wait (default 2000). */
  maxDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 4 MiB). */
  maxResponseBytes?: number;
}

/** Generic paging query accepted by every list operation. */
export interface PageQuery {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Query for the binding list operations. */
export interface ListBindingsQuery extends PageQuery {
  BindingType?: readonly BindingType[];
  Identity?: readonly string[];
}

/** Query for `listChannels`. */
export interface ListChannelsQuery extends PageQuery {
  Type?: readonly ChannelType[];
}

/** Query for the invite and member list operations. */
export interface ListInvitesQuery extends PageQuery {
  Identity?: readonly string[];
}

/** Query for `listMembers`. */
export interface ListMembersQuery extends PageQuery {
  Identity?: readonly string[];
}

/** Query for `listMessages`. */
export interface ListMessagesQuery extends PageQuery {
  Order?: MessageOrder;
}

/** Query for `listUserBindings`. */
export interface ListUserBindingsQuery extends PageQuery {
  BindingType?: readonly BindingType[];
}

/** Form body for `createCredential`. */
export interface CreateCredentialForm {
  Type: PushServiceType;
  ApiKey?: string;
  Certificate?: string;
  FriendlyName?: string;
  PrivateKey?: string;
  Sandbox?: boolean;
  Secret?: string;
}

/** Form body for `updateCredential`. */
export interface UpdateCredentialForm {
  ApiKey?: string;
  Certificate?: string;
  FriendlyName?: string;
  PrivateKey?: string;
  Sandbox?: boolean;
  Secret?: string;
}

/** Form body for `createService`. */
export interface CreateServiceForm {
  FriendlyName: string;
}

/** Form body for `updateService`. */
export interface UpdateServiceForm {
  ConsumptionReportInterval?: number;
  DefaultChannelCreatorRoleSid?: string;
  DefaultChannelRoleSid?: string;
  DefaultServiceRoleSid?: string;
  FriendlyName?: string;
  "Limits.ChannelMembers"?: number;
  "Limits.UserChannels"?: number;
  "Media.CompatibilityMessage"?: string;
  "Notifications.AddedToChannel.Enabled"?: boolean;
  "Notifications.AddedToChannel.Sound"?: string;
  "Notifications.AddedToChannel.Template"?: string;
  "Notifications.InvitedToChannel.Enabled"?: boolean;
  "Notifications.InvitedToChannel.Sound"?: string;
  "Notifications.InvitedToChannel.Template"?: string;
  "Notifications.LogEnabled"?: boolean;
  "Notifications.NewMessage.BadgeCountEnabled"?: boolean;
  "Notifications.NewMessage.Enabled"?: boolean;
  "Notifications.NewMessage.Sound"?: string;
  "Notifications.NewMessage.Template"?: string;
  "Notifications.RemovedFromChannel.Enabled"?: boolean;
  "Notifications.RemovedFromChannel.Sound"?: string;
  "Notifications.RemovedFromChannel.Template"?: string;
  PostWebhookRetryCount?: number;
  PostWebhookUrl?: string;
  PreWebhookRetryCount?: number;
  PreWebhookUrl?: string;
  ReachabilityEnabled?: boolean;
  ReadStatusEnabled?: boolean;
  TypingIndicatorTimeout?: number;
  WebhookFilters?: readonly string[];
  WebhookMethod?: ServiceWebhookMethod;
}

/** Form body for `createChannel`. */
export interface CreateChannelForm {
  Attributes?: string;
  CreatedBy?: string;
  DateCreated?: string;
  DateUpdated?: string;
  FriendlyName?: string;
  Type?: ChannelType;
  UniqueName?: string;
}

/** Form body for `updateChannel`. */
export interface UpdateChannelForm {
  Attributes?: string;
  CreatedBy?: string;
  DateCreated?: string;
  DateUpdated?: string;
  FriendlyName?: string;
  UniqueName?: string;
}

/** Form body for `createInvite`. */
export interface CreateInviteForm {
  Identity: string;
  RoleSid?: string;
}

/** Form body for `createMember`. */
export interface CreateMemberForm {
  Identity: string;
  Attributes?: string;
  DateCreated?: string;
  DateUpdated?: string;
  LastConsumedMessageIndex?: number | null;
  LastConsumptionTimestamp?: string;
  RoleSid?: string;
}

/** Form body for `updateMember`. */
export interface UpdateMemberForm {
  Attributes?: string;
  DateCreated?: string;
  DateUpdated?: string;
  LastConsumedMessageIndex?: number | null;
  LastConsumptionTimestamp?: string;
  RoleSid?: string;
}

/** Form body for `createMessage`. */
export interface CreateMessageForm {
  Attributes?: string;
  Body?: string;
  DateCreated?: string;
  DateUpdated?: string;
  From?: string;
  LastUpdatedBy?: string;
  MediaSid?: string;
}

/** Form body for `updateMessage`. */
export interface UpdateMessageForm {
  Attributes?: string;
  Body?: string;
  DateCreated?: string;
  DateUpdated?: string;
  From?: string;
  LastUpdatedBy?: string;
}

/** Form body shared by channel webhook create/update. */
export interface ChannelWebhookForm {
  "Configuration.Filters"?: readonly string[];
  "Configuration.FlowSid"?: string;
  "Configuration.Method"?: ChannelWebhookMethod;
  "Configuration.RetryCount"?: number;
  "Configuration.Triggers"?: readonly string[];
  "Configuration.Url"?: string;
}

/** Form body for `createChannelWebhook`. */
export interface CreateChannelWebhookForm extends ChannelWebhookForm {
  Type: ChannelWebhookType;
}

/** Form body for `updateChannelWebhook`. */
export type UpdateChannelWebhookForm = ChannelWebhookForm;

/** Form body for `createRole`. */
export interface CreateRoleForm {
  FriendlyName: string;
  Type: RoleType;
  Permission: readonly string[];
}

/** Form body for `updateRole`. */
export interface UpdateRoleForm {
  Permission: readonly string[];
}

/** Form body for `createUser`. */
export interface CreateUserForm {
  Identity: string;
  Attributes?: string;
  FriendlyName?: string;
  RoleSid?: string;
}

/** Form body for `updateUser`. */
export interface UpdateUserForm {
  Attributes?: string;
  FriendlyName?: string;
  RoleSid?: string;
}

/** Form body for `updateUserChannel`. */
export interface UpdateUserChannelForm {
  LastConsumedMessageIndex?: number | null;
  LastConsumptionTimestamp?: string;
  NotificationLevel?: NotificationLevel;
}

/** Convenience helper building the `X-Twilio-Webhook-Enabled` header. */
export function webhookEnabledHeader(value: WebhookEnabled): Record<string, string> {
  return { "X-Twilio-Webhook-Enabled": value };
}
