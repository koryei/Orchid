/**
 * Shared JSON and Telegram Bot API types for the SDK.
 *
 * All values are structurally typed: the Bot API returns deeply nested,
 * version-dependent objects, so the SDK exposes precise primitives where they
 * are stable and open object shapes elsewhere.
 */

/** A JSON primitive. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON value, recursively. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/**
 * A loosely typed JSON object payload, as accepted by Bot API request
 * parameters (inline keyboards, media descriptors, price breakdowns, ...).
 */
export type JsonObject = Record<string, unknown>;

/** Alias of {@link JsonObject} used for nested Bot API response objects. */
export type JsonPayload = JsonObject;

/** Every Bot API response is wrapped in this envelope. */
export interface TelegramResponse<TResult> {
  ok: boolean;
  result: TResult;
  description?: string;
  error_code?: number;
  parameters?: {
    migrate_to_chat_id?: number;
    retry_after?: number;
  };
}

/** Error object returned by the Bot API on failures. */
export interface TelegramErrorResponse {
  ok: false;
  error_code: number;
  description: string;
  parameters?: {
    migrate_to_chat_id?: number;
    retry_after?: number;
  };
}

/** A chat identifier: numeric id or `@channelusername`. */
export type ChatId = number | string;

/** The Bot API `User` object. */
export interface User {
  id: number;
  is_bot: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  can_join_groups?: boolean;
  can_read_all_group_messages?: boolean;
  supports_inline_queries?: boolean;
}

/** The Bot API `Chat` object. */
export interface Chat {
  id: number;
  type: "private" | "group" | "supergroup" | "channel";
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
  description?: string;
}

/** The Bot API `MessageEntity` object. */
export interface MessageEntity {
  type: string;
  offset: number;
  length: number;
  url?: string;
  user?: User;
  language?: string;
}

/** The Bot API `MessageId` object. */
export interface MessageId {
  message_id: number;
}

/** The Bot API `Message` object (open shape). */
export interface Message {
  message_id: number;
  date: number;
  chat: Chat;
  from?: User;
  text?: string;
  caption?: string;
  entities?: MessageEntity[];
  caption_entities?: MessageEntity[];
  [key: string]: unknown;
}

/** The Bot API `Update` object (open shape). */
export interface Update {
  update_id: number;
  message?: Message;
  edited_message?: Message;
  channel_post?: Message;
  callback_query?: JsonPayload;
  [key: string]: unknown;
}

/** The Bot API `ChatMember` object. */
export interface ChatMember {
  user: User;
  status: "creator" | "administrator" | "member" | "restricted" | "left" | "kicked";
  [key: string]: unknown;
}

/** The Bot API `ChatPermissions` object. */
export interface ChatPermissions {
  can_send_messages?: boolean;
  can_send_media_messages?: boolean;
  can_send_polls?: boolean;
  can_send_other_messages?: boolean;
  can_add_web_page_previews?: boolean;
  can_change_info?: boolean;
  can_invite_users?: boolean;
  can_pin_messages?: boolean;
}

/** The Bot API `File` object. */
export interface FileInfo {
  file_id: string;
  file_unique_id: string;
  file_size?: number;
  file_path?: string;
}

/** The Bot API `WebhookInfo` object. */
export interface WebhookInfo {
  url: string;
  has_custom_certificate: boolean;
  pending_update_count: number;
  ip_address?: string;
  last_error_date?: number;
  last_error_message?: string;
  max_connections?: number;
  allowed_updates?: string[];
}

/** The Bot API `BotCommand` object. */
export interface BotCommand {
  command: string;
  description: string;
}

/** The Bot API `StickerSet` object. */
export interface StickerSet {
  name: string;
  title: string;
  is_animated: boolean;
  contains_masks: boolean;
  stickers: JsonPayload[];
  thumb?: JsonPayload;
}

/** The Bot API `UserProfilePhotos` object. */
export interface UserProfilePhotos {
  total_count: number;
  photos: JsonPayload[][];
}

/** The Bot API `Poll` object. */
export interface Poll {
  id: string;
  question: string;
  options: JsonPayload[];
  total_voter_count: number;
  is_closed: boolean;
  is_anonymous: boolean;
  type: "quiz" | "regular";
  allows_multiple_answers: boolean;
}

/** The Bot API `GameHighScore` object. */
export interface GameHighScore {
  position: number;
  user: User;
  score: number;
}

/** The Bot API `MaskPosition` object. */
export interface MaskPosition {
  point: "forehead" | "eyes" | "mouth" | "chin";
  x_shift: number;
  y_shift: number;
  scale: number;
}

/** An uploaded file: a `Blob` body or a string file identifier / URL. */
export type InputFile = string | Blob;
