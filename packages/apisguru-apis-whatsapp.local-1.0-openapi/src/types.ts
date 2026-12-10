/**
 * Shared TypeScript shapes for the WhatsApp Business API 1.0 SDK and MCP server.
 *
 * Every type mirrors a schema of
 * `specs/valid/apisguru-apis-whatsapp.local-1.0-openapi.json`. Response types
 * carry an `unknown` index signature because the upstream document composes
 * many envelopes with `allOf` and leaves several media responses untyped.
 */

/** Generic JSON object returned by the API. */
export type JsonObject = Record<string, unknown>;

/** An error entry returned inside an envelope response. */
export interface ApiErrorBody {
  code?: number;
  title?: string;
  details?: string;
  href?: string;
}

/** Version metadata attached to most responses. */
export interface Meta {
  version?: string;
  api_status?: "deprecated" | "experimental" | "stable";
}

/** Envelope shared by almost every response of the API. */
export interface ResponseEnvelope {
  errors?: ApiErrorBody[];
  meta?: Meta;
  [key: string]: unknown;
}

// ---- registration and account --------------------------------------------

export interface RequestCodeRequest {
  /** Numerical country code for the phone number being registered. */
  cc: string;
  /** Phone number, without country code or plus symbol. */
  phone_number: string;
  /** How to receive the registration code. */
  method: "sms" | "voice";
  /** Base64 encoded Verified Name certificate. */
  cert: string;
  /** Existing 6-digit PIN, required when two-step verification is enabled. */
  pin?: string;
}

export interface RequestCodeAccount {
  vname?: string;
}

export interface RequestCodeResponse extends ResponseEnvelope {
  account?: RequestCodeAccount[];
}

export interface SetShardsRequest {
  cc: string;
  phone_number: string;
  pin: string;
  shards: 1 | 2 | 4 | 8 | 16 | 32;
}

export interface RegisterAccountRequest {
  /** Registration code received by SMS or voice call. */
  code: string;
}

export interface EnableTwoStepRequest {
  /** Six digit two-step verification PIN. */
  pin: string;
}

// ---- contacts and groups -------------------------------------------------

export interface CheckContactRequest {
  /** Wait for processing (`wait`) or answer immediately (`no_wait`). */
  blocking?: "no_wait" | "wait";
  contacts: string[];
}

export interface CheckContactResult {
  input?: string;
  status?: "processing" | "valid" | "invalid";
  wa_id?: string;
}

export interface CheckContactResponse extends ResponseEnvelope {
  contacts?: CheckContactResult[];
}

export interface GroupSummary {
  id?: string;
  creation_time?: number;
}

export interface GroupInfo {
  subject?: string;
  creator?: string;
  creation_time?: number;
  admins?: string[];
  participants?: string[];
}

export interface GroupInvite {
  link?: string;
}

export interface GroupsResponse extends ResponseEnvelope {
  groups?: GroupSummary[];
}

export interface GroupResponse extends ResponseEnvelope {
  groups?: GroupInfo[];
}

export interface GroupInviteResponse extends ResponseEnvelope {
  groups?: GroupInvite[];
}

export interface CreateGroupRequest {
  subject: string;
}

export interface UpdateGroupInfoRequest {
  subject: string;
}

export interface GroupAdminRequest {
  wa_ids: string[];
}

export interface RemoveGroupParticipantRequest {
  wa_ids: string[];
}

// ---- media and messages --------------------------------------------------

export interface UploadMediaRecord {
  id?: string;
}

export interface UploadMediaResponse extends ResponseEnvelope {
  media?: UploadMediaRecord[];
}

export interface MessageRecord {
  id?: string;
}

export interface MessageResponse extends ResponseEnvelope {
  messages?: MessageRecord[];
}

export interface TextMessage {
  body: string;
}

export interface MediaReference {
  id?: string;
  link?: string;
  caption?: string;
  filename?: string;
  provider?: { name?: string };
}

export interface SendMessageRequest {
  /** WhatsApp ID of the recipient, or group ID when `recipient_type` is `group`. */
  to: string;
  recipient_type?: "individual" | "group";
  type?: "audio" | "contacts" | "document" | "hsm" | "image" | "location" | "text" | "video" | "voice";
  preview_url?: boolean;
  text?: TextMessage;
  image?: MediaReference;
  audio?: MediaReference;
  video?: MediaReference;
  document?: MediaReference;
  contacts?: JsonObject[];
  location?: { longitude: string; latitude: string; name: string; address: string };
  hsm?: JsonObject;
}

export interface MarkMessageAsReadRequest {
  status: string;
}

// ---- settings ------------------------------------------------------------

export interface MediaSettings {
  auto_download: string[];
}

export interface WebhooksSettings {
  url?: string;
  max_concurrent_requests?: 6 | 12 | 18 | 24;
}

export interface ApplicationSettings {
  callback_backoff_delay_ms?: string;
  callback_persist?: boolean;
  heartbeat_interval?: number;
  max_callback_backoff_delay_ms?: string;
  media?: MediaSettings;
  on_call_pager?: string;
  pass_through?: boolean;
  sent_status?: boolean;
  unhealthy_interval?: number;
  webhooks?: WebhooksSettings;
}

export interface MediaProviderConfig {
  bearer?: string;
  basic?: { username?: string; password?: string };
}

export interface MediaProvider {
  name: string;
  type: string;
  config: MediaProviderConfig;
}

export interface MediaProviderSettings {
  application?: {
    media?: {
      providers?: MediaProvider[];
    };
  };
}

export interface GetMediaProvidersResponse extends ResponseEnvelope {
  settings?: MediaProviderSettings;
}

export interface BusinessProfile {
  address: string;
  description: string;
  email: string;
  vertical: string;
  websites: string[];
}

export interface BusinessSettings {
  business?: { profile?: BusinessProfile };
}

export interface GetBusinessProfileResponse extends ResponseEnvelope {
  settings?: BusinessSettings;
}

export interface ProfileAbout {
  text: string;
}

export interface GetProfileAboutResponse {
  settings?: { profile?: { about?: ProfileAbout } };
  [key: string]: unknown;
}

export interface GetProfilePhotoResponse {
  settings?: { profile?: { photo?: { link?: string } } };
  [key: string]: unknown;
}

export interface BackupSettingsRequest {
  password: string;
}

export interface BackupSettingsResponse {
  settings?: { data?: string };
  [key: string]: unknown;
}

export interface RestoreSettingsRequest {
  password: string;
  data: string;
}

// ---- users ---------------------------------------------------------------

export interface UserRecord {
  username?: string;
}

export interface UserResponse extends ResponseEnvelope {
  users?: UserRecord[];
}

export type UserRole = "ROLE_ADMIN" | "ROLE_USER";

export interface DetailedUserRecord {
  username?: string;
  ROLES?: UserRole;
}

export interface DetailedUserResponse extends ResponseEnvelope {
  users?: DetailedUserRecord[];
}

export interface LoginAdminRequest {
  new_password: string;
}

export interface UserLoginRecord {
  token?: string;
  expires_after?: string;
}

export interface UserLoginResponse extends ResponseEnvelope {
  users?: UserLoginRecord[];
}

export interface CreateUserRequest {
  username: string;
  password: string;
}

export interface UpdateUserRequest {
  password: string;
}

// ---- health --------------------------------------------------------------

export interface GatewayNodeStatus {
  gateway_status?: string;
  role?: "primary_master" | "secondary_master" | "coreapp";
}

export interface CheckHealthResponse {
  health?: string | Record<string, GatewayNodeStatus>;
  [key: string]: unknown;
}
