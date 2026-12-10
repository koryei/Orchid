/**
 * Typed data model for the 1Password Events API (v1.2.0).
 * Shapes mirror `components.schemas` of the published OpenAPI document.
 */

/** Cursor request: continue polling from a previously returned cursor. */
export interface Cursor {
  /** Cursor to fetch more data if available or continue the polling process if required. */
  cursor?: string;
}

/** Reset-cursor request: start a fresh window bounded by timestamps. */
export interface ResetCursor {
  end_time?: string;
  /** Maximum number of events to return (1 - 1000). */
  limit?: number;
  start_time?: string;
}

/** Request body accepted by the event collection endpoints. */
export type EventsRequest = Cursor | ResetCursor;

/** Common cursor properties for collection responses. */
export interface CursorCollection {
  cursor?: string;
  /** Whether there may still be more data to fetch using the returned cursor. */
  has_more?: boolean;
}

/** Geolocation info about the client. */
export interface Location {
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  region?: string;
}

/** Session information gathered about the client. */
export interface Session {
  device_uuid?: string;
  ip?: string;
  login_time?: string;
  uuid?: string;
}

/** Metadata gathered about the client. */
export interface Client {
  app_name?: string;
  app_version?: string;
  ip_address?: string;
  os_name?: string;
  os_version?: string;
  platform_name?: string;
  platform_version?: string;
}

/** Additional information about a sign-in attempt. */
export interface Details {
  value?: string;
}

/** User object. */
export interface User {
  email?: string;
  /** Full name. */
  name?: string;
  uuid?: string;
}

export type AuditEventAction =
  | "activate"
  | "update"
  | "delete"
  | "convert"
  | "enblduo"
  | "updatduo"
  | "disblduo"
  | "rdmchild"
  | "detchild"
  | "dlgsess"
  | "create"
  | "deolddev"
  | "dealldev"
  | "reauth"
  | "begin"
  | "complete"
  | "propose"
  | "updatfw"
  | "join"
  | "leave"
  | "role"
  | "purge"
  | "view"
  | "export"
  | "replace"
  | "grant"
  | "revoke"
  | "share"
  | "delshare"
  | "uisas"
  | "enblmfa"
  | "updatmfa"
  | "disblmfa"
  | "musercom"
  | "muserdec"
  | "sendpkg"
  | "resendts"
  | "prsndall"
  | "trename"
  | "tverify"
  | "trevoke"
  | "ssotknv"
  | "enblsso"
  | "disblsso"
  | "chngpsso"
  | "chngasso"
  | "chngdsso"
  | "delgsso"
  | "addgsso"
  | "cancel"
  | "hide"
  | "unhide"
  | "upguest"
  | "verify"
  | "reactive"
  | "suspend"
  | "beginr"
  | "provsn"
  | "sendts"
  | "unknown"
  | "completer"
  | "cancelr"
  | "trvlaway"
  | "trvlback"
  | "changeks"
  | "changemp"
  | "changesk"
  | "changenm"
  | "changela"
  | "tdvcsso"
  | "sdvcsso"
  | "patch"
  | "updatea"
  | "vrfydmn"
  | "uvrfydmn"
  | "dvrfydmn";

export type AuditEventObjectType =
  | "account"
  | "user"
  | "device"
  | "group"
  | "gm"
  | "vault"
  | "item"
  | "items"
  | "itemhist"
  | "vaultkey"
  | "template"
  | "uva"
  | "gva"
  | "invite"
  | "ec"
  | "miguser"
  | "sso"
  | "sub"
  | "card"
  | "pm"
  | "slackapp"
  | "file"
  | "famchild"
  | "sa"
  | "satoken"
  | "dlgdsess"
  | "ssotkn"
  | "report";

/** A single audit event object. */
export interface AuditEvent {
  action?: AuditEventAction;
  actor_uuid?: string;
  aux_id?: number;
  aux_info?: string;
  aux_uuid?: string;
  location?: Location;
  object_type?: AuditEventObjectType;
  object_uuid?: string;
  session?: Session;
  timestamp?: string;
  uuid?: string;
}

/** An object wrapping cursor properties and a list of audit events. */
export interface AuditEventItems extends CursorCollection {
  items?: AuditEvent[];
}

export type ItemUsageAction =
  | "fill"
  | "select-sso-provider"
  | "enter-item-edit-mode"
  | "export"
  | "share"
  | "secure-copy"
  | "reveal"
  | "server-create"
  | "server-update"
  | "server-fetch";

/** A single item usage object. */
export interface ItemUsage {
  action?: ItemUsageAction;
  client?: Client;
  item_uuid?: string;
  location?: Location;
  timestamp?: string;
  used_version?: number;
  user?: User;
  uuid?: string;
  vault_uuid?: string;
}

/** An object wrapping cursor properties and a list of item usages. */
export interface ItemUsageItems extends CursorCollection {
  items?: ItemUsage[];
}

export type SignInAttemptCategory =
  | "success"
  | "credentials_failed"
  | "mfa_failed"
  | "sso_failed"
  | "modern_version_failed"
  | "firewall_failed"
  | "firewall_reported_success";

export type SignInAttemptType =
  | "credentials_ok"
  | "mfa_ok"
  | "password_secret_bad"
  | "mfa_missing"
  | "totp_disabled"
  | "totp_bad"
  | "totp_timeout"
  | "u2f_disabled"
  | "u2f_bad"
  | "u2f_timout"
  | "duo_disabled"
  | "duo_bad"
  | "duo_timeout"
  | "duo_native_bad"
  | "service_account_sso_denied"
  | "non_sso_user"
  | "sso_user_mismatch"
  | "platform_secret_disabled"
  | "platform_secret_bad"
  | "platform_secret_proxy"
  | "code_disabled"
  | "code_bad"
  | "code_timeout"
  | "ip_blocked"
  | "continent_blocked"
  | "country_blocked"
  | "anonymous_blocked"
  | "all_blocked"
  | "modern_version_missing"
  | "modern_version_old";

/** A single sign-in attempt object. */
export interface SignInAttempt {
  category?: SignInAttemptCategory;
  client?: Client;
  /** Country ISO code. */
  country?: string;
  details?: Details;
  location?: Location;
  session_uuid?: string;
  target_user?: User;
  timestamp?: string;
  type?: SignInAttemptType;
  uuid?: string;
}

/** An object wrapping cursor properties and a list of sign-in attempts. */
export interface SignInAttemptItems extends CursorCollection {
  items?: SignInAttempt[];
}

/** Introspection object returned by the deprecated v1 endpoint. */
export interface Introspection {
  Features?: string[];
  IssuedAt?: string;
  UUID?: string;
}

/** Introspection object returned by the v2 endpoint. */
export interface IntrospectionV2 {
  features?: string[];
  issued_at?: string;
  uuid?: string;
}

/** Error envelope returned by the API for non-2xx responses. */
export interface ErrorBody {
  Error?: {
    /** The error message. */
    Message?: string;
  };
}
