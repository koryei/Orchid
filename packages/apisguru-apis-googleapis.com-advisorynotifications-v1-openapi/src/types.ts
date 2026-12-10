/**
 * Type definitions for the Google Cloud Advisory Notifications API v1.
 *
 * Mirrors `components.schemas` of
 * `specs/valid/apisguru-apis-googleapis.com-advisorynotifications-v1-openapi.json`.
 */

/** Status of the localization of a text object. */
export type LocalizationState =
  | "LOCALIZATION_STATE_UNSPECIFIED"
  | "LOCALIZATION_STATE_NOT_APPLICABLE"
  | "LOCALIZATION_STATE_PENDING"
  | "LOCALIZATION_STATE_COMPLETED";

/** Type of an advisory notification. */
export type NotificationType =
  | "NOTIFICATION_TYPE_UNSPECIFIED"
  | "NOTIFICATION_TYPE_SECURITY_PRIVACY_ADVISORY"
  | "NOTIFICATION_TYPE_SENSITIVE_ACTIONS"
  | "NOTIFICATION_TYPE_SECURITY_MSA"
  | "NOTIFICATION_TYPE_THREAT_HORIZONS";

/** Requested view of a notification resource. */
export type NotificationView = "NOTIFICATION_VIEW_UNSPECIFIED" | "BASIC" | "FULL";

/** A text object containing the English text and its localized copies. */
export interface Text {
  enText?: string;
  localizationState?: LocalizationState;
  localizedText?: string;
}

/** A subject line of a notification. */
export interface Subject {
  text?: Text;
}

/** A representation of a single data row in a CSV file. */
export interface CsvRow {
  entries?: string[];
}

/** A representation of a CSV file attachment. */
export interface Csv {
  dataRows?: CsvRow[];
  headers?: string[];
}

/** Attachment with specific information about the issue. */
export interface Attachment {
  csv?: Csv;
  displayName?: string;
}

/** A message body containing text. */
export interface MessageBody {
  text?: Text;
}

/** A message which contains notification details. */
export interface Message {
  attachments?: Attachment[];
  body?: MessageBody;
  createTime?: string;
  localizationTime?: string;
}

/** A notification object for notifying customers about security and privacy issues. */
export interface Notification {
  createTime?: string;
  messages?: Message[];
  name?: string;
  notificationType?: NotificationType;
  subject?: Subject;
}

/** Response of ListNotifications endpoint. */
export interface ListNotificationsResponse {
  nextPageToken?: string;
  notifications?: Notification[];
  totalSize?: number;
}

/** Settings for each NotificationType. */
export interface NotificationSettings {
  enabled?: boolean;
}

/** Settings for Advisory Notifications. */
export interface Settings {
  etag?: string;
  name?: string;
  notificationSettings?: Record<string, NotificationSettings>;
}

/** Query parameters shared by every operation (Google API system parameters). */
export interface SystemQueryParameters {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}
