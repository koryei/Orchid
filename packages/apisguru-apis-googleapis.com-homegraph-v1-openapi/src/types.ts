/**
 * Types mirroring the HomeGraph API v1 schemas.
 */

/** Third-party device ID for one device. */
export interface AgentDeviceId {
  id?: string;
}

/** Alternate third-party device ID. */
export interface AgentOtherDeviceId {
  agentId?: string;
  deviceId?: string;
}

/** Device information. */
export interface DeviceInfo {
  hwVersion?: string;
  manufacturer?: string;
  model?: string;
  swVersion?: string;
}

/** Identifiers used to describe the device. */
export interface DeviceNames {
  defaultNames?: string[];
  name?: string;
  nicknames?: string[];
}

/** Third-party device definition. */
export interface Device {
  attributes?: Record<string, unknown>;
  customData?: Record<string, unknown>;
  deviceInfo?: DeviceInfo;
  id?: string;
  name?: DeviceNames;
  notificationSupportedByAgent?: boolean;
  otherDeviceIds?: AgentOtherDeviceId[];
  roomHint?: string;
  structureHint?: string;
  traits?: string[];
  type?: string;
  willReportState?: boolean;
}

/** Generic empty message. */
export type Empty = Record<string, unknown>;

/** Payload containing device IDs. */
export interface QueryRequestPayload {
  devices?: AgentDeviceId[];
}

/** Device ID inputs to QueryRequest. */
export interface QueryRequestInput {
  payload?: QueryRequestPayload;
}

/** Request type for the `Query` call. */
export interface QueryRequest {
  agentUserId?: string;
  inputs?: QueryRequestInput[];
  requestId?: string;
}

/** Payload containing device states information. */
export interface QueryResponsePayload {
  devices?: Record<string, Record<string, unknown>>;
}

/** Response type for the `Query` call. */
export interface QueryResponse {
  payload?: QueryResponsePayload;
  requestId?: string;
}

/** The states and notifications specific to a device. */
export interface ReportStateAndNotificationDevice {
  notifications?: Record<string, unknown>;
  states?: Record<string, unknown>;
}

/** Payload containing the state and notification information for devices. */
export interface StateAndNotificationPayload {
  devices?: ReportStateAndNotificationDevice;
}

/** Request type for the `ReportStateAndNotification` call. */
export interface ReportStateAndNotificationRequest {
  agentUserId?: string;
  eventId?: string;
  followUpToken?: string;
  payload?: StateAndNotificationPayload;
  requestId?: string;
}

/** Response type for the `ReportStateAndNotification` call. */
export interface ReportStateAndNotificationResponse {
  requestId?: string;
}

/** Request type for the `RequestSyncDevices` call. */
export interface RequestSyncDevicesRequest {
  agentUserId?: string;
  async?: boolean;
}

/** Response type for the `RequestSyncDevices` call. */
export type RequestSyncDevicesResponse = Empty;

/** Request type for the `Sync` call. */
export interface SyncRequest {
  agentUserId?: string;
  requestId?: string;
}

/** Payload containing device information. */
export interface SyncResponsePayload {
  agentUserId?: string;
  devices?: Device[];
}

/** Response type for the `Sync` call. */
export interface SyncResponse {
  payload?: SyncResponsePayload;
  requestId?: string;
}

/**
 * Query parameters accepted by every HomeGraph operation
 * (`$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`,
 * `oauth_token`, `prettyPrint`, `quotaUser`, `upload_protocol`, `uploadType`).
 */
export type GlobalParams = {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
};
