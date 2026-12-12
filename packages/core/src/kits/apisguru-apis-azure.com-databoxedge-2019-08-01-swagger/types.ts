/**
 * Domain model of the Azure Data Box Edge management API: the ARM envelope,
 * the resources the API returns and the payloads it accepts.
 */

/** Common ARM envelope fields. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Generic ARM collection envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** SKU of a Data Box Edge device. */
export interface Sku {
  name?: string;
  tier?: string;
}

/** Mutable and read-only properties of a Data Box Edge device. */
export interface DeviceProperties {
  configuredRoleTypes?: readonly string[];
  readonly culture?: string;
  dataBoxEdgeDeviceStatus?: string;
  description?: string;
  readonly deviceHcsVersion?: string;
  readonly deviceLocalCapacity?: number;
  readonly deviceModel?: string;
  readonly deviceSoftwareVersion?: string;
  readonly deviceType?: string;
  friendlyName?: string;
  modelDescription?: string;
  readonly nodeCount?: number;
  readonly serialNumber?: string;
  readonly timeZone?: string;
}

/** A Data Box Edge / Data Box Gateway device. */
export interface DataBoxEdgeDevice extends ArmResource {
  location: string;
  etag?: string;
  sku?: Sku;
  tags?: Record<string, string>;
  properties?: DeviceProperties;
}

/** Patch payload for a device (tags only). */
export interface DataBoxEdgeDevicePatch {
  tags?: Record<string, string>;
}

/** Extended information about a device, including the encryption key. */
export interface DataBoxEdgeDeviceExtendedInfo extends ArmResource {
  properties?: {
    encryptionKey?: string;
    encryptionKeyThumbprint?: string;
    readonly resourceKey?: string;
  };
}

/** A device alert. */
export interface Alert extends ArmResource {
  properties?: {
    readonly alertType?: string;
    readonly appearedAtDateTime?: string;
    readonly detailedInformation?: Record<string, string>;
    readonly recommendation?: string;
    readonly severity?: string;
    readonly title?: string;
  };
}

/** Bandwidth schedule properties. */
export interface BandwidthScheduleProperties {
  days: readonly string[];
  rateInMbps: number;
  start: string;
  stop: string;
}

/** A bandwidth schedule of a device. */
export interface BandwidthSchedule extends ArmResource {
  properties: BandwidthScheduleProperties;
}

/** Contact details of the customer placing an order. */
export interface ContactDetails {
  companyName: string;
  contactPerson: string;
  emailList: readonly string[];
  phone: string;
}

/** Shipping address of an order. */
export interface Address {
  addressLine1: string;
  addressLine2?: string;
  addressLine3?: string;
  city: string;
  country: string;
  postalCode: string;
  state: string;
}

/** A single status change of an order. */
export interface OrderStatus {
  readonly additionalOrderDetails?: Record<string, string>;
  comments?: string;
  status: string;
  readonly updateDateTime?: string;
}

/** An order placed for a device. */
export interface Order extends ArmResource {
  properties?: {
    contactInformation?: ContactDetails;
    readonly currentStatus?: OrderStatus;
    readonly deliveryTrackingInfo?: readonly unknown[];
    readonly orderHistory?: readonly OrderStatus[];
    readonly returnTrackingInfo?: readonly unknown[];
    readonly serialNumber?: string;
    shippingAddress?: Address;
  };
}

/** A compute role running on the device. */
export interface Role extends ArmResource {
  kind: string;
  properties?: Record<string, unknown>;
}

/** A share exported by the device. */
export interface Share extends ArmResource {
  properties: {
    accessProtocol: string;
    azureContainerInfo?: Record<string, unknown>;
    clientAccessRights?: readonly unknown[];
    dataPolicy?: string;
    description?: string;
    monitoringStatus: string;
    refreshDetails?: Record<string, unknown>;
    readonly shareMappings?: readonly unknown[];
    shareStatus: string;
    userAccessRights?: readonly unknown[];
  };
}

/** Fields tracking a refresh job on a share or container. */
export interface RefreshDetails {
  errorManifestFile?: string;
  inProgressRefreshJobId?: string;
  lastCompletedRefreshJobTimeInUTC?: string;
  lastJob?: string;
}

/** An asymmetric encrypted secret. */
export interface AsymmetricEncryptedSecret {
  encryptionAlgorithm: string;
  encryptionCertThumbprint?: string;
  value: string;
}

/** A storage account credential of the device. */
export interface StorageAccountCredential extends ArmResource {
  properties: {
    accountKey?: AsymmetricEncryptedSecret;
    accountType: string;
    alias: string;
    blobDomainName?: string;
    connectionString?: string;
    sslStatus: string;
    storageAccountId?: string;
    userName?: string;
  };
}

/** A storage account registered on the device. */
export interface StorageAccount extends ArmResource {
  properties: {
    readonly blobEndpoint?: string;
    readonly containerCount?: number;
    dataPolicy?: string;
    description?: string;
    storageAccountCredentialId?: string;
    storageAccountStatus?: string;
  };
}

/** A blob/Azure Files container inside a storage account. */
export interface Container extends ArmResource {
  properties: {
    readonly containerStatus?: string;
    readonly createdDateTime?: string;
    dataFormat: string;
    refreshDetails?: RefreshDetails;
  };
}

/** An event trigger configured on the device. */
export interface Trigger extends ArmResource {
  kind: string;
  properties?: Record<string, unknown>;
}

/** A user with access to shares on the device. */
export interface User extends ArmResource {
  properties: {
    encryptedPassword?: AsymmetricEncryptedSecret;
    shareAccessRights?: readonly unknown[];
    userType: string;
  };
}

/** A physical node of a Data Box Edge cluster. */
export interface Node extends ArmResource {
  properties?: {
    readonly nodeChassisSerialNumber?: string;
    readonly nodeDisplayName?: string;
    readonly nodeFriendlySoftwareVersion?: string;
    readonly nodeHcsVersion?: string;
    readonly nodeInstanceId?: string;
    readonly nodeSerialNumber?: string;
    readonly nodeStatus?: string;
  };
}

/** Network settings of a device. */
export interface NetworkSettings extends ArmResource {
  properties?: {
    readonly networkAdapters?: readonly unknown[];
  };
}

/** Job status document returned by job and operations-status endpoints. */
export interface Job {
  readonly endTime?: string;
  readonly error?: Record<string, unknown>;
  readonly id?: string;
  readonly name?: string;
  readonly percentComplete?: number;
  readonly properties?: Record<string, unknown>;
  readonly startTime?: string;
  readonly status?: string;
  readonly type?: string;
}

/** Update summary of a device. */
export interface UpdateSummary extends ArmResource {
  properties?: Record<string, unknown>;
}

/** Security settings payload (device admin password rotation). */
export interface SecuritySettings extends ArmResource {
  properties: {
    deviceAdminPassword: AsymmetricEncryptedSecret;
  };
}

/** Raw certificate data used for registration. */
export interface RawCertificateData {
  authenticationType?: string;
  certificate: string;
}

/** Upload registration certificate request. */
export interface UploadCertificateRequest {
  properties: RawCertificateData;
}

/** Upload registration certificate response. */
export interface UploadCertificateResponse {
  readonly aadAudience?: string;
  readonly aadAuthority?: string;
  readonly aadTenantId?: string;
  authType?: string;
  readonly azureManagementEndpointAudience?: string;
  readonly resourceId?: string;
  readonly servicePrincipalClientId?: string;
  readonly servicePrincipalObjectId?: string;
}

/** A supported ARM operation. */
export interface Operation {
  display?: {
    description?: string;
    operation?: string;
    provider?: string;
    resource?: string;
  };
  name?: string;
  origin?: string;
  properties?: Record<string, unknown>;
}

/** SKU information with regional availability. */
export interface SkuInformation {
  readonly apiVersions?: readonly string[];
  readonly costs?: readonly {
    readonly extendedUnit?: string;
    readonly meterId?: string;
    readonly quantity?: number;
  }[];
  readonly family?: string;
  readonly kind?: string;
  readonly locationInfo?: readonly {
    readonly location?: string;
    readonly sites?: readonly string[];
    readonly zones?: readonly string[];
  }[];
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly unknown[];
  readonly tier?: string;
}
