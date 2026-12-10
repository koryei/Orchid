/**
 * Request and response shapes for the Android Device Provisioning Partner API v1.
 *
 * Derived from `specs/valid/apisguru-apis-googleapis.com-androiddeviceprovisioning-v1-openapi.json`.
 */

/** Metadata entries attached to a device, recorded as key-value pairs. */
export interface DeviceMetadata {
  entries?: Record<string, string>;
}

/** Hardware and product identifiers that identify a manufactured device. */
export interface DeviceIdentifier {
  chromeOsAttestedDeviceId?: string;
  deviceType?: "DEVICE_TYPE_UNSPECIFIED" | "DEVICE_TYPE_ANDROID" | "DEVICE_TYPE_CHROME_OS";
  imei?: string;
  manufacturer?: string;
  meid?: string;
  model?: string;
  serialNumber?: string;
}

/** A Google Workspace customer account. */
export interface GoogleWorkspaceAccount {
  customerId?: string;
  preProvisioningTokens?: string[];
}

/** A reseller, vendor, or customer in the zero-touch reseller and customer APIs. */
export interface Company {
  adminEmails?: string[];
  companyId?: string;
  companyName?: string;
  googleWorkspaceAccount?: GoogleWorkspaceAccount;
  languageCode?: string;
  name?: string;
  ownerEmails?: string[];
  skipWelcomeEmail?: boolean;
  termsStatus?: "TERMS_STATUS_UNSPECIFIED" | "TERMS_STATUS_NOT_ACCEPTED" | "TERMS_STATUS_ACCEPTED" | "TERMS_STATUS_STALE";
}

/** A provisioning configuration for Android devices. */
export interface Configuration {
  companyName?: string;
  configurationId?: string;
  configurationName?: string;
  contactEmail?: string;
  contactPhone?: string;
  customMessage?: string;
  dpcExtras?: string;
  dpcResourcePath?: string;
  forcedResetTime?: string;
  isDefault?: boolean;
  name?: string;
}

/** A record of a device claimed by a reseller for a customer. */
export interface DeviceClaim {
  additionalService?: "ADDITIONAL_SERVICE_UNSPECIFIED" | "DEVICE_PROTECTION";
  googleWorkspaceCustomerId?: string;
  ownerCompanyId?: string;
  resellerId?: string;
  sectionType?: "SECTION_TYPE_UNSPECIFIED" | "SECTION_TYPE_SIM_LOCK" | "SECTION_TYPE_ZERO_TOUCH";
  vacationModeExpireTime?: string;
  vacationModeStartTime?: string;
}

/** An Android or Chrome OS device registered for zero-touch enrollment. */
export interface Device {
  claims?: DeviceClaim[];
  configuration?: string;
  deviceId?: string;
  deviceIdentifier?: DeviceIdentifier;
  deviceMetadata?: DeviceMetadata;
  name?: string;
}

/** An API abstraction that lets callers identify a device flexibly. */
export interface DeviceReference {
  deviceId?: string;
  deviceIdentifier?: DeviceIdentifier;
}

/** An EMM device policy controller available in Google Play. */
export interface Dpc {
  dpcName?: string;
  name?: string;
  packageName?: string;
}

/** A logical error model used by the long-running operation envelope. */
export interface Status {
  code?: number;
  details?: Array<Record<string, unknown>>;
  message?: string;
}

/** A long-running operation returned by the asynchronous batch methods. */
export interface Operation {
  done?: boolean;
  error?: Status;
  metadata?: Record<string, unknown>;
  name?: string;
  response?: Record<string, unknown>;
}

/** Captures the processing status for each device in an operation. */
export interface PerDeviceStatusInBatch {
  deviceId?: string;
  errorIdentifier?: string;
  errorMessage?: string;
  status?: string;
}

/** One claim request. */
export interface PartnerClaim {
  configurationId?: string;
  customerId?: string;
  deviceIdentifier?: DeviceIdentifier;
  deviceMetadata?: DeviceMetadata;
  googleWorkspaceCustomerId?: string;
  preProvisioningToken?: string;
  sectionType?: "SECTION_TYPE_UNSPECIFIED" | "SECTION_TYPE_SIM_LOCK" | "SECTION_TYPE_ZERO_TOUCH";
  simlockProfileId?: string;
}

/** One unclaim request. */
export interface PartnerUnclaim {
  deviceId?: string;
  deviceIdentifier?: DeviceIdentifier;
  sectionType?: "SECTION_TYPE_UNSPECIFIED" | "SECTION_TYPE_SIM_LOCK" | "SECTION_TYPE_ZERO_TOUCH";
  vacationModeDays?: number;
  vacationModeExpireTime?: string;
}

/** Identifies metadata updates for one device. */
export interface UpdateMetadataArguments {
  deviceId?: string;
  deviceIdentifier?: DeviceIdentifier;
  deviceMetadata?: DeviceMetadata;
}

/** A task for each device in an operation. */
export interface OperationPerDevice {
  claim?: PartnerClaim;
  result?: PerDeviceStatusInBatch;
  unclaim?: PartnerUnclaim;
  updateMetadata?: UpdateMetadataArguments;
}

/** Tracks a long-running device operation's per-device results. */
export interface DevicesLongRunningOperationResponse {
  perDeviceStatus?: OperationPerDevice[];
  successCount?: number;
}

/** Tracks a long-running metadata batch operation. */
export interface DevicesLongRunningOperationMetadata {
  devicesCount?: number;
  processingStatus?: string;
  progress?: number;
}

/** Generic empty response envelope. */
export type Empty = Record<string, never>;

// ---- responses -----------------------------------------------------------

export interface CustomerListCustomersResponse {
  customers?: Company[];
  nextPageToken?: string;
}

export interface CustomerListConfigurationsResponse {
  configurations?: Configuration[];
}

export interface CustomerListDevicesResponse {
  devices?: Device[];
  nextPageToken?: string;
}

export interface CustomerListDpcsResponse {
  dpcs?: Dpc[];
}

export interface ListCustomersResponse {
  customers?: Company[];
  nextPageToken?: string;
  totalSize?: number;
}

export interface ListVendorCustomersResponse {
  customers?: Company[];
  nextPageToken?: string;
  totalSize?: number;
}

export interface ListVendorsResponse {
  nextPageToken?: string;
  totalSize?: number;
  vendors?: Company[];
}

export interface ClaimDeviceResponse {
  deviceId?: string;
  deviceName?: string;
}

export interface FindDevicesByDeviceIdentifierResponse {
  devices?: Device[];
  nextPageToken?: string;
  totalSize?: number;
}

export interface FindDevicesByOwnerResponse {
  devices?: Device[];
  nextPageToken?: string;
  totalSize?: number;
}

export interface GetDeviceSimLockStateResponse {
  simLockState?: "SIM_LOCK_STATE_UNSPECIFIED" | "UNLOCKED" | "LOCKED_TO_PARTNER" | "LOCKED_TO_OTHER_PARTNER";
}

// ---- request bodies ------------------------------------------------------

export interface UpdateDeviceMetadataRequest {
  deviceMetadata?: DeviceMetadata;
}

export interface ClaimDeviceRequest {
  configurationId?: string;
  customerId?: string;
  deviceIdentifier?: DeviceIdentifier;
  deviceMetadata?: DeviceMetadata;
  googleWorkspaceCustomerId?: string;
  preProvisioningToken?: string;
  sectionType?: "SECTION_TYPE_UNSPECIFIED" | "SECTION_TYPE_SIM_LOCK" | "SECTION_TYPE_ZERO_TOUCH";
  simlockProfileId?: string;
}

export interface ClaimDevicesRequest {
  claims?: PartnerClaim[];
}

export interface FindDevicesByDeviceIdentifierRequest {
  deviceIdentifier?: DeviceIdentifier;
  limit?: string;
  pageToken?: string;
}

export interface FindDevicesByOwnerRequest {
  customerId?: string[];
  googleWorkspaceCustomerId?: string[];
  limit?: string;
  pageToken?: string;
  sectionType?: "SECTION_TYPE_UNSPECIFIED" | "SECTION_TYPE_SIM_LOCK" | "SECTION_TYPE_ZERO_TOUCH";
}

export interface GetDeviceSimLockStateRequest {
  deviceIdentifier?: DeviceIdentifier;
}

export interface UnclaimDeviceRequest {
  deviceId?: string;
  deviceIdentifier?: DeviceIdentifier;
  sectionType?: "SECTION_TYPE_UNSPECIFIED" | "SECTION_TYPE_SIM_LOCK" | "SECTION_TYPE_ZERO_TOUCH";
  vacationModeDays?: number;
  vacationModeExpireTime?: string;
}

export interface UnclaimDevicesRequest {
  unclaims?: PartnerUnclaim[];
}

export interface UpdateDeviceMetadataInBatchRequest {
  updates?: UpdateMetadataArguments[];
}

export interface CreateCustomerRequest {
  customer?: Company;
}

export interface CustomerApplyConfigurationRequest {
  configuration?: string;
  device?: DeviceReference;
}

export interface CustomerRemoveConfigurationRequest {
  device?: DeviceReference;
}

export interface CustomerUnclaimDeviceRequest {
  device?: DeviceReference;
}

/**
 * The eleven legacy Google API query parameters accepted by every operation.
 * The index signature keeps the object assignable to a generic query map.
 */
export interface GoogleApiCommonParams {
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
  [param: string]: string | number | boolean | undefined;
}
