/**
 * TypeScript types for the Azure API Management resource provider
 * (`2021-01-01-preview`), derived from the OpenAPI components/schemas.
 */

/** Common Azure resource envelope. */
export interface ApimResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  tags?: Record<string, string>;
}

/** Error body returned by the provider. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
  };
}

export interface ResourceSku {
  name?: "Developer" | "Standard" | "Premium" | "Basic" | "Consumption" | "Isolated";
  capacity?: number;
}

export interface ResourceSkuCapacity {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: number;
  readonly scaleType?: "automatic" | "manual" | "none";
}

export interface ResourceSkuResult {
  readonly resourceType?: string;
  sku?: ResourceSku;
  capacity?: ResourceSkuCapacity;
}

export interface ResourceSkuResults {
  value: ResourceSkuResult[];
  nextLink?: string;
}

export interface CertificateInformation {
  expiry: string;
  thumbprint: string;
  subject: string;
}

export interface CertificateConfiguration {
  encodedCertificate?: string;
  certificatePassword?: string;
  storeName: "CertificateAuthority" | "Root";
  certificate?: CertificateInformation;
}

export interface HostnameConfiguration {
  type: "Proxy" | "Portal" | "Management" | "Scm" | "DeveloperPortal";
  hostName: string;
  keyVaultId?: string;
  identityClientId?: string;
  encodedCertificate?: string;
  certificatePassword?: string;
  defaultSslBinding?: boolean;
  negotiateClientCertificate?: boolean;
  certificate?: CertificateInformation;
  certificateSource?: "Managed" | "KeyVault" | "Custom" | "BuiltIn";
  certificateStatus?: "Completed" | "Failed" | "InProgress";
}

export interface VirtualNetworkConfiguration {
  readonly vnetid?: string;
  readonly subnetname?: string;
  subnetResourceId?: string;
}

export interface ApiManagementServiceSkuProperties {
  name: "Developer" | "Standard" | "Premium" | "Basic" | "Consumption" | "Isolated";
  capacity: number;
}

export interface AdditionalLocation {
  location: string;
  sku: ApiManagementServiceSkuProperties;
  zones?: string[];
  readonly publicIPAddresses?: string[];
  readonly privateIPAddresses?: string[];
  publicIpAddressId?: string;
  virtualNetworkConfiguration?: VirtualNetworkConfiguration;
  readonly gatewayRegionalUrl?: string;
  disableGateway?: boolean;
}

export interface ApiManagementServiceBackupRestoreParameters {
  storageAccount: string;
  accessKey: string;
  containerName: string;
  backupName: string;
}

export interface ApiVersionConstraint {
  minApiVersion?: string;
}

export interface ApiManagementServiceIdentity {
  type: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  readonly principalId?: string;
  readonly tenantId?: string;
  userAssignedIdentities?: Record<string, UserIdentityProperties>;
}

export interface UserIdentityProperties {
  principalId?: string;
  clientId?: string;
}

export interface ApiManagementServiceBaseProperties {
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
  virtualNetworkConfiguration?: VirtualNetworkConfiguration;
  additionalLocations?: AdditionalLocation[];
  customProperties?: Record<string, string>;
  certificates?: CertificateConfiguration[];
  enableClientCertificate?: boolean;
  disableGateway?: boolean;
  virtualNetworkType?: "None" | "External" | "Internal";
  apiVersionConstraint?: ApiVersionConstraint;
  restore?: boolean;
}

export interface ApiManagementServiceProperties extends ApiManagementServiceBaseProperties {
  publisherEmail: string;
  publisherName: string;
}

export interface ApiManagementServiceUpdateProperties extends ApiManagementServiceBaseProperties {
  publisherEmail?: string;
  publisherName?: string;
}

export interface ApiManagementServiceResource extends ApimResource {
  properties: ApiManagementServiceProperties;
  sku: ApiManagementServiceSkuProperties;
  identity?: ApiManagementServiceIdentity;
  location: string;
  readonly etag?: string;
  zones?: string[];
}

export interface ApiManagementServiceUpdateParameters extends ApimResource {
  properties?: ApiManagementServiceUpdateProperties;
  sku?: ApiManagementServiceSkuProperties;
  identity?: ApiManagementServiceIdentity;
  readonly etag?: string;
  zones?: string[];
}

export interface ApiManagementServiceListResult {
  value: ApiManagementServiceResource[];
  nextLink?: string;
}

export interface ApiManagementServiceGetSsoTokenResult {
  redirectUri?: string;
}

export interface ApiManagementServiceCheckNameAvailabilityParameters {
  name: string;
}

export interface ApiManagementServiceNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly message?: string;
  readonly reason?: "Valid" | "Invalid" | "AlreadyExists";
}

export interface ApiManagementServiceGetDomainOwnershipIdentifierResult {
  readonly domainOwnershipIdentifier?: string;
}

export interface ApiManagementServiceApplyNetworkConfigurationParameters {
  location?: string;
}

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

export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}
