/**
 * Domain model of the Azure CDN Management API (2017-10-12), shared by the
 * SDK client and the MCP server of this package.
 */

/** Pricing tier of a CDN profile. */
export type SkuName =
  | "Standard_Verizon"
  | "Premium_Verizon"
  | "Custom_Verizon"
  | "Standard_Akamai"
  | "Standard_ChinaCdn"
  | "Premium_ChinaCdn"
  | "Standard_Microsoft";

/** Pricing tier of the CDN profile. */
export interface Sku {
  readonly name?: SkuName;
}

/** Enumeration of optimization scenarios for an endpoint. */
export type OptimizationType =
  | "GeneralWebDelivery"
  | "GeneralMediaStreaming"
  | "VideoOnDemandMediaStreaming"
  | "LargeFileDownload"
  | "DynamicSiteAcceleration";

/** How CDN caches requests that include query strings. */
export type QueryStringCachingBehavior =
  | "IgnoreQueryString"
  | "BypassCaching"
  | "UseQueryString"
  | "NotSet";

/** Provisioning state of a CDN resource. */
export type ProfileResourceState = "Creating" | "Active" | "Deleting" | "Disabled";

/** Resource state of a CDN endpoint. */
export type EndpointResourceState =
  | "Creating"
  | "Deleting"
  | "Running"
  | "Starting"
  | "Stopped"
  | "Stopping";

/** Resource state of a CDN origin or custom domain. */
export type SubResourceState = "Creating" | "Active" | "Deleting";

/** The core properties shared by every ARM resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Common shape of ARM collection responses. */
export interface PageResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Properties of a CDN profile. */
export interface ProfileProperties {
  readonly provisioningState?: string;
  readonly resourceState?: ProfileResourceState;
}

/** CDN profile: a logical grouping of endpoints sharing provider and tier. */
export interface Profile extends ArmResource {
  readonly properties?: ProfileProperties;
  readonly sku: Sku;
}

/** Properties accepted when updating a profile. */
export interface ProfileUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Origin created together with an endpoint. */
export interface DeepCreatedOriginProperties {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** Main origin added when creating an endpoint. */
export interface DeepCreatedOrigin {
  readonly name: string;
  readonly properties?: DeepCreatedOriginProperties;
}

/** Geo access filter applied to an endpoint. */
export interface GeoFilter {
  readonly relativePath: string;
  readonly action: "Block" | "Allow";
  readonly countryCodes: readonly string[];
}

/** Cache expiration parameters of a delivery rule action. */
export interface CacheExpirationActionParameters {
  readonly "@odata.type": "Microsoft.Azure.Cdn.Models.DeliveryRuleCacheExpirationActionParameters";
  readonly cacheBehavior: "BypassCache" | "Override" | "SetIfMissing";
  readonly cacheDuration?: string;
  readonly cacheType: "All";
}

/** An action of a delivery rule. */
export interface DeliveryRuleAction {
  readonly name: "CacheExpiration";
  readonly parameters?: CacheExpirationActionParameters;
}

/** URL path condition parameters of a delivery rule. */
export interface UrlPathConditionParameters {
  readonly "@odata.type": "Microsoft.Azure.Cdn.Models.DeliveryRuleUrlPathConditionParameters";
  readonly path: string;
  readonly matchType: "Literal" | "Wildcard";
}

/** URL file extension condition parameters of a delivery rule. */
export interface UrlFileExtensionConditionParameters {
  readonly "@odata.type": "Microsoft.Azure.Cdn.Models.DeliveryRuleUrlFileExtensionConditionParameters";
  readonly extensions: readonly string[];
}

/** A condition of a delivery rule. */
export interface DeliveryRuleCondition {
  readonly name: "UrlPath" | "UrlFileExtension";
  readonly parameters?: UrlPathConditionParameters | UrlFileExtensionConditionParameters;
}

/** A rule that specifies a set of actions and conditions. */
export interface DeliveryRule {
  readonly order: number;
  readonly actions: readonly DeliveryRuleAction[];
  readonly conditions?: readonly DeliveryRuleCondition[];
}

/** Delivery policy attached to an endpoint. */
export interface DeliveryPolicy {
  readonly description?: string;
  readonly rules: readonly DeliveryRule[];
}

/** Properties accepted when updating an endpoint. */
export interface EndpointPropertiesUpdateParameters {
  readonly contentTypesToCompress?: readonly string[];
  readonly deliveryPolicy?: DeliveryPolicy;
  readonly geoFilters?: readonly GeoFilter[];
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly optimizationType?: OptimizationType;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly probePath?: string;
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
}

/** Properties of a CDN endpoint. */
export interface EndpointProperties extends EndpointPropertiesUpdateParameters {
  readonly hostName?: string;
  readonly origins: readonly DeepCreatedOrigin[];
  readonly provisioningState?: string;
  readonly resourceState?: EndpointResourceState;
}

/** CDN endpoint: the delivery entity of a profile. */
export interface Endpoint extends ArmResource {
  readonly properties?: EndpointProperties;
}

/** Properties accepted when creating or updating an endpoint. */
export interface EndpointUpdateParameters {
  readonly properties?: EndpointPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Properties of an origin. */
export interface OriginProperties {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
  readonly provisioningState?: string;
  readonly resourceState?: SubResourceState;
}

/** CDN origin: the source of content delivered through an endpoint. */
export interface Origin extends ArmResource {
  readonly properties?: OriginProperties;
}

/** Properties accepted when creating or updating an origin. */
export interface OriginPropertiesParameters {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** Origin update payload. */
export interface OriginUpdateParameters {
  readonly properties?: OriginPropertiesParameters;
}

/** Provisioning state of custom HTTPS on a custom domain. */
export type CustomHttpsProvisioningState = "Enabling" | "Enabled" | "Disabling" | "Disabled" | "Failed";

/** Properties of a custom domain. */
export interface CustomDomainProperties {
  readonly customHttpsProvisioningState?: CustomHttpsProvisioningState;
  readonly customHttpsProvisioningSubstate?: string;
  readonly hostName: string;
  readonly provisioningState?: string;
  readonly resourceState?: SubResourceState;
  readonly validationData?: string;
}

/** Custom domain: friendly host name mapped to the endpoint hostname. */
export interface CustomDomain extends ArmResource {
  readonly properties?: CustomDomainProperties;
}

/** Properties required to create a custom domain. */
export interface CustomDomainPropertiesParameters {
  readonly hostName: string;
}

/** Custom domain create payload. */
export interface CustomDomainParameters {
  readonly properties?: CustomDomainPropertiesParameters;
}

/** TLS extension protocol used for secure delivery. */
export type ProtocolType = "ServerNameIndication" | "IPBased";

/** CDN-managed certificate source parameters. */
export interface CdnCertificateSourceParameters {
  readonly "@odata.type": "#Microsoft.Azure.Cdn.Models.CdnCertificateSourceParameters";
  readonly certificateType: "Shared" | "Dedicated";
}

/** Key Vault certificate source parameters. */
export interface KeyVaultCertificateSourceParameters {
  readonly "@odata.type": "#Microsoft.Azure.Cdn.Models.KeyVaultCertificateSourceParameters";
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly vaultName: string;
  readonly secretName: string;
  readonly secretVersion: string;
  readonly updateRule: "NoAction";
  readonly deleteRule: "NoAction";
}

/** HTTPS parameters backed by a CDN managed certificate. */
export interface CdnManagedHttpsParameters {
  readonly certificateSource: "Cdn";
  readonly protocolType: ProtocolType;
  readonly certificateSourceParameters: CdnCertificateSourceParameters;
}

/** HTTPS parameters backed by a user Key Vault certificate. */
export interface UserManagedHttpsParameters {
  readonly certificateSource: "AzureKeyVault";
  readonly protocolType: ProtocolType;
  readonly certificateSourceParameters: KeyVaultCertificateSourceParameters;
}

/** JSON object that contains the properties to secure a custom domain. */
export type CustomDomainHttpsParameters = CdnManagedHttpsParameters | UserManagedHttpsParameters;

/** Resource type accepted by the name availability check. */
export type ResourceType = "Microsoft.Cdn/Profiles/Endpoints";

/** Input of the name availability API. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: ResourceType;
}

/** Output of the name availability API. */
export interface CheckNameAvailabilityOutput {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Input of the validate probe API. */
export interface ValidateProbeInput {
  readonly probeURL: string;
}

/** Output of the validate probe API. */
export interface ValidateProbeOutput {
  readonly errorCode?: string;
  readonly isValid?: boolean;
  readonly message?: string;
}

/** Input of the custom domain validation API. */
export interface ValidateCustomDomainInput {
  readonly hostName: string;
}

/** Output of the custom domain validation API. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** Parameters required for content load. */
export interface LoadParameters {
  readonly contentPaths: readonly string[];
}

/** Parameters required for content purge. */
export interface PurgeParameters {
  readonly contentPaths: readonly string[];
}

/** Output of the check resource usage API. */
export interface ResourceUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly resourceType?: string;
  readonly unit?: string;
}

/** CIDR IP address of an edge node. */
export interface CidrIpAddress {
  readonly baseIpAddress?: string;
  readonly prefixLength?: number;
}

/** IP address group of an edge node. */
export interface IpAddressGroup {
  readonly deliveryRegion?: string;
  readonly ipv4Addresses?: readonly CidrIpAddress[];
  readonly ipv6Addresses?: readonly CidrIpAddress[];
}

/** Properties of an edge node. */
export interface EdgeNodeProperties {
  readonly ipAddressGroups: readonly IpAddressGroup[];
}

/** Edge node: a global point of presence of the CDN. */
export interface EdgeNode extends ArmResource {
  readonly properties?: EdgeNodeProperties;
}

/** A CDN REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** The URI required to log in to the supplemental CDN portal. */
export interface SsoUri {
  readonly ssoUriValue?: string;
}

/** Supported optimization types for a profile. */
export interface SupportedOptimizationTypesListResult {
  readonly supportedOptimizationTypes?: readonly OptimizationType[];
}

/** Error response returned by the CDN service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}
