/** Paginated list envelopes returned by the IP Messaging list operations. */
import type {
  Binding,
  Channel,
  ChannelWebhook,
  Credential,
  Invite,
  Member,
  Message,
  Meta,
  Role,
  Service,
  User,
  UserBinding,
  UserChannel,
} from "./types";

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
