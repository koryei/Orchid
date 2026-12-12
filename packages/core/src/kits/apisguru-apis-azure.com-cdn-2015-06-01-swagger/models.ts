/**
 * Resource and payload models of the Azure CDN Management API, mirroring the
 * definitions of the OpenAPI document.
 */

export type ProvisioningState = "Creating" | "Succeeded" | "Failed";
export type ProfileResourceState = "Creating" | "Active" | "Deleting" | "Disabled";
export type EndpointResourceState =
  | "Creating"
  | "Deleting"
  | "Running"
  | "Starting"
  | "Stopped"
  | "Stopping";
export type OriginResourceState = "Creating" | "Active" | "Deleting";
export type CustomDomainResourceState = "Creating" | "Active" | "Deleting";
export type QueryStringCachingBehavior =
  | "IgnoreQueryString"
  | "BypassCaching"
  | "UseQueryString"
  | "NotSet";
export type SkuName = "Standard" | "Premium";

export interface Sku {
  readonly name?: SkuName;
}

export interface ResourceAttributes {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

export interface TrackedResource extends ResourceAttributes {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

export interface ProfileProperties {
  readonly provisioningState?: ProvisioningState;
  readonly resourceState?: ProfileResourceState;
  readonly sku?: Sku;
}

export interface Profile extends TrackedResource {
  readonly properties?: ProfileProperties;
}

export interface DeepCreatedOriginProperties {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

export interface DeepCreatedOrigin {
  readonly name: string;
  readonly properties?: DeepCreatedOriginProperties;
}

export interface EndpointProperties {
  readonly contentTypesToCompress?: readonly string[];
  readonly hostName?: string;
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly origins?: readonly DeepCreatedOrigin[];
  readonly provisioningState?: ProvisioningState;
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
  readonly resourceState?: EndpointResourceState;
}

export interface Endpoint extends TrackedResource {
  readonly properties?: EndpointProperties;
}

export interface EndpointPropertiesCreateParameters {
  readonly contentTypesToCompress?: readonly string[];
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly origins: readonly DeepCreatedOrigin[];
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
}

export interface EndpointPropertiesUpdateParameters {
  readonly contentTypesToCompress?: readonly string[];
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
}

export interface OriginProperties {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
  readonly provisioningState?: ProvisioningState;
  readonly resourceState?: OriginResourceState;
}

export interface Origin extends ResourceAttributes {
  readonly properties?: OriginProperties;
}

export interface CustomDomainProperties {
  readonly hostName?: string;
  readonly provisioningState?: ProvisioningState;
  readonly resourceState?: CustomDomainResourceState;
}

export interface CustomDomain extends ResourceAttributes {
  readonly properties?: CustomDomainProperties;
}

export interface ProfileListResult {
  readonly value?: readonly Profile[];
}

export interface EndpointListResult {
  readonly value?: readonly Endpoint[];
}

export interface OriginListResult {
  readonly value?: readonly Origin[];
}

export interface CustomDomainListResult {
  readonly value?: readonly CustomDomain[];
}

export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

export interface OperationListResult {
  readonly value?: readonly Operation[];
}

export type ResourceType = "Microsoft.Cdn/Profiles/Endpoints";

export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: ResourceType;
}

export interface CheckNameAvailabilityOutput {
  readonly Message?: string;
  readonly NameAvailable?: boolean;
  readonly Reason?: string;
}

export interface CustomDomainPropertiesParameters {
  readonly hostName: string;
}

export interface CustomDomainParameters {
  readonly properties?: CustomDomainPropertiesParameters;
}

export interface OriginPropertiesParameters {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

export interface OriginParameters {
  readonly properties?: OriginPropertiesParameters;
}

export interface LoadParameters {
  readonly contentPaths: readonly string[];
}

export interface PurgeParameters {
  readonly contentPaths: readonly string[];
}

export interface ValidateCustomDomainInput {
  readonly hostName: string;
}

export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

export interface SsoUri {
  readonly ssoUriValue?: string;
}

export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}
