/**
 * Wire types for the Azure API Management resource manager API
 * (version `2022-04-01-preview`).
 *
 * Only the shapes actually referenced by {@link ApimClient} methods and MCP
 * tool schemas are modelled; unknown provider fields are preserved through the
 * `[key: string]: unknown` escape hatches so responses round-trip losslessly.
 */

/** ARM envelope shared by every API Management resource. */
export interface ApimResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  tags?: Record<string, string>;
}

/** SKU of an API Management service instance. */
export interface ApiManagementServiceSkuProperties {
  name: "Developer" | "Standard" | "Premium" | "Basic" | "Consumption" | "Isolated";
  capacity: number;
}

/** Identity attached to an API Management service instance. */
export interface ApiManagementServiceIdentity {
  type: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  readonly principalId?: string;
  readonly tenantId?: string;
  userAssignedIdentities?: Record<string, UserIdentityProperties>;
}

/** A single user assigned identity reference. */
export interface UserIdentityProperties {
  principalId?: string;
  clientId?: string;
}

/** Custom hostname binding with optional certificate material. */
export interface HostnameConfiguration {
  type: "Proxy" | "Portal" | "Management" | "Scm" | "DeveloperPortal";
  hostName: string;
  keyVaultId?: string;
  identityClientId?: string;
  encodedCertificate?: string;
  certificatePassword?: string;
  defaultSslBinding?: boolean;
  negotiateClientCertificate?: boolean;
  certificateSource?: "Managed" | "KeyVault" | "Custom" | "BuiltIn";
  certificateStatus?: "Completed" | "Failed" | "InProgress";
}

/** Virtual network placement of the service. */
export interface VirtualNetworkConfiguration {
  readonly vnetid?: string;
  readonly subnetname?: string;
  subnetResourceId?: string;
}

/** Additional regional deployment of the service. */
export interface AdditionalLocation {
  location: string;
  sku: ApiManagementServiceSkuProperties;
  zones?: string[];
  readonly publicIPAddresses?: string[];
  readonly privateIPAddresses?: string[];
  publicIpAddressId?: string;
  virtualNetworkConfiguration?: VirtualNetworkConfiguration;
  readonly gatewayRegionalUrl?: string;
  natGatewayState?: "Enabled" | "Disabled";
  readonly outboundPublicIPAddresses?: string[];
  disableGateway?: boolean;
  readonly platformVersion?: "undetermined" | "stv1" | "stv2" | "mtv1";
}

/** Control plane API version constraint. */
export interface ApiVersionConstraint {
  minApiVersion?: string;
}

/** Mutable properties of an API Management service instance. */
export interface ApiManagementServiceProperties {
  publisherEmail: string;
  publisherName: string;
  notificationSenderEmail?: string;
  readonly provisioningState?: string;
  readonly targetProvisioningState?: string;
  readonly createdAtUtc?: string;
  readonly gatewayUrl?: string;
  readonly gatewayRegionalUrl?: string;
  readonly portalUrl?: string;
  readonly managementApiUrl?: string;
  readonly scmUrl?: string;
  readonly developerPortalUrl?: string;
  hostnameConfigurations?: HostnameConfiguration[];
  readonly publicIPAddresses?: string[];
  readonly privateIPAddresses?: string[];
  publicIpAddressId?: string;
  publicNetworkAccess?: "Enabled" | "Disabled";
  virtualNetworkConfiguration?: VirtualNetworkConfiguration;
  additionalLocations?: AdditionalLocation[];
  customProperties?: Record<string, string>;
  enableClientCertificate?: boolean;
  natGatewayState?: "Enabled" | "Disabled";
  readonly outboundPublicIPAddresses?: string[];
  disableGateway?: boolean;
  virtualNetworkType?: "None" | "External" | "Internal";
  apiVersionConstraint?: ApiVersionConstraint;
  restore?: boolean;
  readonly platformVersion?: "undetermined" | "stv1" | "stv2" | "mtv1";
}

/** Property bag accepted by the PATCH service operation. */
export interface ApiManagementServiceUpdateProperties
  extends Partial<Omit<ApiManagementServiceProperties, "publisherEmail" | "publisherName">> {
  publisherEmail?: string;
  publisherName?: string;
}

/** Full service resource representation. */
export interface ApiManagementServiceResource extends ApimResource {
  properties: ApiManagementServiceProperties;
  sku: ApiManagementServiceSkuProperties;
  identity?: ApiManagementServiceIdentity;
  location: string;
  readonly etag?: string;
  zones?: string[];
}

/** Parameter supplied to the PATCH service operation. */
export interface ApiManagementServiceUpdateParameters extends ApimResource {
  properties?: ApiManagementServiceUpdateProperties;
  sku?: ApiManagementServiceSkuProperties;
  identity?: ApiManagementServiceIdentity;
  readonly etag?: string;
  zones?: string[];
}

/** Paged list of service resources. */
export interface ApiManagementServiceListResult {
  value: ApiManagementServiceResource[];
  nextLink?: string;
}

/** Storage account credentials for backup and restore. */
export interface ApiManagementServiceBackupRestoreParameters {
  storageAccount: string;
  containerName: string;
  backupName: string;
  accessType?: "AccessKey" | "SystemAssignedManagedIdentity" | "UserAssignedManagedIdentity";
  accessKey?: string;
  clientId?: string;
}

/** Result of the SSO token operation. */
export interface ApiManagementServiceGetSsoTokenResult {
  redirectUri?: string;
}

/** Parameters supplied to the CheckNameAvailability operation. */
export interface ApiManagementServiceCheckNameAvailabilityParameters {
  name: string;
}

/** Result of the CheckNameAvailability operation. */
export interface ApiManagementServiceNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly message?: string;
  reason?: "Valid" | "Invalid" | "AlreadyExists";
}

/** Result of the GetDomainOwnershipIdentifier operation. */
export interface ApiManagementServiceGetDomainOwnershipIdentifierResult {
  readonly domainOwnershipIdentifier?: string;
}

/** Parameters supplied to the Apply Network Configuration operation. */
export interface ApiManagementServiceApplyNetworkConfigurationParameters {
  location?: string;
}

/** A SKU offered for a given service instance. */
export interface ResourceSkuResult {
  readonly resourceType?: string;
  sku?: ResourceSku;
  capacity?: ResourceSkuCapacity;
}

/** Scaling information for a SKU. */
export interface ResourceSkuCapacity {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: number;
  readonly scaleType?: "automatic" | "manual" | "none";
}

/** A single API Management SKU. */
export interface ResourceSku {
  name?:
    | "Developer"
    | "Standard"
    | "Premium"
    | "Basic"
    | "Consumption"
    | "Isolated";
}

/** Response of the available SKUs operation. */
export interface ResourceSkuResults {
  value: ResourceSkuResult[];
  nextLink?: string;
}

/** A single REST API operation of the provider. */
export interface Operation {
  name?: string;
  display?: {
    provider?: string;
    operation?: string;
    resource?: string;
    description?: string;
  };
  origin?: string;
  properties?: Record<string, unknown>;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}
