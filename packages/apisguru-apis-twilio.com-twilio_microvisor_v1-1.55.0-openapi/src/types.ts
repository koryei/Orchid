/**
 * Type definitions mirroring the Twilio Microvisor v1 OpenAPI schemas.
 */

/** Pagination metadata returned by Twilio list endpoints. */
export interface PageMeta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

/** Query parameters shared by every paged list endpoint. */
export interface PageQuery {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** `microvisor.v1.account_config` */
export interface AccountConfig {
  date_updated?: string | null;
  key?: string | null;
  url?: string | null;
  value?: string | null;
}

/** `microvisor.v1.account_secret` */
export interface AccountSecret {
  date_rotated?: string | null;
  key?: string | null;
  url?: string | null;
}

/** `microvisor.v1.app` */
export interface App {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  hash?: string | null;
  links?: Record<string, string> | null;
  sid?: string | null;
  unique_name?: string | null;
  url?: string | null;
}

/** `microvisor.v1.app.app_manifest` */
export interface AppManifest {
  app_sid?: string | null;
  encoded_bytes?: string | null;
  hash?: string | null;
  url?: string | null;
}

/** `microvisor.v1.device` */
export interface Device {
  account_sid?: string | null;
  app?: Record<string, unknown> | null;
  date_created?: string | null;
  date_updated?: string | null;
  links?: Record<string, string> | null;
  logging?: Record<string, unknown> | null;
  sid?: string | null;
  unique_name?: string | null;
  url?: string | null;
}

/** `microvisor.v1.device.device_config` */
export interface DeviceConfig {
  date_updated?: string | null;
  device_sid?: string | null;
  key?: string | null;
  url?: string | null;
  value?: string | null;
}

/** `microvisor.v1.device.device_secret` */
export interface DeviceSecret {
  date_rotated?: string | null;
  device_sid?: string | null;
  key?: string | null;
  url?: string | null;
}

/** Response envelope of `ListApp`. */
export interface AppList {
  apps?: App[];
  meta?: PageMeta;
}

/** Response envelope of `ListAccountConfig`. */
export interface AccountConfigList {
  configs?: AccountConfig[];
  meta?: PageMeta;
}

/** Response envelope of `ListDevice`. */
export interface DeviceList {
  devices?: Device[];
  meta?: PageMeta;
}

/** Response envelope of `ListDeviceConfig`. */
export interface DeviceConfigList {
  configs?: DeviceConfig[];
  meta?: PageMeta;
}

/** Response envelope of `ListDeviceSecret`. */
export interface DeviceSecretList {
  secrets?: DeviceSecret[];
  meta?: PageMeta;
}

/** Response envelope of `ListAccountSecret`. */
export interface AccountSecretList {
  secrets?: AccountSecret[];
  meta?: PageMeta;
}

/** Form body accepted by `CreateAccountConfig`. */
export interface CreateAccountConfigForm {
  Key: string;
  Value: string;
}

/** Form body accepted by `UpdateAccountConfig`. */
export interface UpdateAccountConfigForm {
  Value: string;
}

/** Form body accepted by `CreateAccountSecret`. */
export interface CreateAccountSecretForm {
  Key: string;
  Value: string;
}

/** Form body accepted by `UpdateAccountSecret`. */
export interface UpdateAccountSecretForm {
  Value: string;
}

/** Form body accepted by `CreateDeviceConfig`. */
export interface CreateDeviceConfigForm {
  Key: string;
  Value: string;
}

/** Form body accepted by `UpdateDeviceConfig`. */
export interface UpdateDeviceConfigForm {
  Value: string;
}

/** Form body accepted by `CreateDeviceSecret`. */
export interface CreateDeviceSecretForm {
  Key: string;
  Value: string;
}

/** Form body accepted by `UpdateDeviceSecret`. */
export interface UpdateDeviceSecretForm {
  Value: string;
}

/** Form body accepted by `UpdateDevice`. */
export interface UpdateDeviceForm {
  LoggingEnabled?: boolean;
  RestartApp?: boolean;
  TargetApp?: string;
  UniqueName?: string;
}
