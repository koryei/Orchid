/**
 * Public TypeScript types for the Azure CDN Management REST API (2016-04-02).
 * Pure type declarations: erased at build time, so they add nothing to the bundle.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export interface TrackedResource extends Resource {
  location?: string;
  tags?: Record<string, string>;
}

export type ProvisioningState = "Creating" | "Succeeded" | "Failed";

export type SkuName = "Standard_Verizon" | "Premium_Verizon" | "Custom_Verizon" | "Standard_Akamai";

export interface Sku {
  name?: SkuName;
}

export type QueryStringCachingBehavior = "IgnoreQueryString" | "BypassCaching" | "UseQueryString" | "NotSet";

export type ProfileResourceState = "Creating" | "Active" | "Deleting" | "Disabled";

export type EndpointResourceState = "Creating" | "Deleting" | "Running" | "Starting" | "Stopped" | "Stopping";

export type OriginResourceState = "Creating" | "Active" | "Deleting";

export type CustomDomainResourceState = "Creating" | "Active" | "Deleting";

export interface ProfileProperties {
  provisioningState?: ProvisioningState;
  resourceState?: ProfileResourceState;
}

export interface Profile extends TrackedResource {
  properties?: ProfileProperties;
  sku?: Sku;
}

export interface ProfileListResult {
  value?: Profile[];
}

export interface ProfileCreateParameters {
  location: string;
  sku: Sku;
  tags?: Record<string, string>;
}

export interface ProfileUpdateParameters {
  tags: Record<string, string>;
}

export interface DeepCreatedOriginProperties {
  hostName: string;
  httpPort?: number;
  httpsPort?: number;
}

export interface DeepCreatedOrigin {
  name: string;
  properties?: DeepCreatedOriginProperties;
}

export interface EndpointProperties {
  contentTypesToCompress?: string[];
  hostName?: string;
  isCompressionEnabled?: boolean;
  isHttpAllowed?: boolean;
  isHttpsAllowed?: boolean;
  originHostHeader?: string;
  originPath?: string;
  origins?: DeepCreatedOrigin[];
  provisioningState?: ProvisioningState;
  queryStringCachingBehavior?: QueryStringCachingBehavior;
  resourceState?: EndpointResourceState;
}

export interface Endpoint extends TrackedResource {
  properties?: EndpointProperties;
}

export interface EndpointListResult {
  value?: Endpoint[];
}

export interface EndpointPropertiesCreateParameters {
  contentTypesToCompress?: string[];
  isCompressionEnabled?: boolean;
  isHttpAllowed?: boolean;
  isHttpsAllowed?: boolean;
  originHostHeader?: string;
  originPath?: string;
  origins: DeepCreatedOrigin[];
  queryStringCachingBehavior?: QueryStringCachingBehavior;
}

export interface EndpointCreateParameters {
  location: string;
  properties?: EndpointPropertiesCreateParameters;
  tags?: Record<string, string>;
}

export interface EndpointPropertiesUpdateParameters {
  contentTypesToCompress?: string[];
  isCompressionEnabled?: boolean;
  isHttpAllowed?: boolean;
  isHttpsAllowed?: boolean;
  originHostHeader?: string;
  originPath?: string;
  queryStringCachingBehavior?: QueryStringCachingBehavior;
}

export interface EndpointUpdateParameters {
  properties?: EndpointPropertiesUpdateParameters;
  tags?: Record<string, string>;
}

export interface CustomDomainProperties {
  hostName: string;
  provisioningState?: ProvisioningState;
  resourceState?: CustomDomainResourceState;
}

export interface CustomDomain extends Resource {
  properties?: CustomDomainProperties;
}

export interface CustomDomainListResult {
  value?: CustomDomain[];
}

export interface CustomDomainPropertiesParameters {
  hostName: string;
}

export interface CustomDomainParameters {
  properties?: CustomDomainPropertiesParameters;
}

export interface OriginProperties {
  hostName: string;
  httpPort?: number;
  httpsPort?: number;
  provisioningState?: ProvisioningState;
  resourceState?: OriginResourceState;
}

export interface Origin extends Resource {
  properties?: OriginProperties;
}

export interface OriginListResult {
  value?: Origin[];
}

export interface OriginPropertiesParameters {
  hostName: string;
  httpPort?: number;
  httpsPort?: number;
}

export interface OriginParameters {
  properties?: OriginPropertiesParameters;
}

export interface LoadParameters {
  contentPaths: string[];
}

export interface PurgeParameters {
  contentPaths: string[];
}

export interface ValidateCustomDomainInput {
  hostName: string;
}

export interface ValidateCustomDomainOutput {
  customDomainValidated?: boolean;
  message?: string;
  reason?: string;
}

export type ResourceType = "Microsoft.Cdn/Profiles/Endpoints";

export interface CheckNameAvailabilityInput {
  name: string;
  type: ResourceType;
}

export interface CheckNameAvailabilityOutput {
  Message?: string;
  NameAvailable?: boolean;
  Reason?: string;
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  value?: Operation[];
}

export interface SsoUri {
  ssoUriValue?: string;
}

export interface ErrorResponse {
  code?: string;
  message?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface ResourceGroupScope {
  subscriptionId: string;
  resourceGroupName: string;
}

export interface ProfileScope extends ResourceGroupScope {
  profileName: string;
}

export interface EndpointScope extends ProfileScope {
  endpointName: string;
}

export interface CustomDomainScope extends EndpointScope {
  customDomainName: string;
}

export interface OriginScope extends EndpointScope {
  originName: string;
}

export interface CreateProfileParams extends ProfileScope {
  body: ProfileCreateParameters;
}

export interface UpdateProfileParams extends ProfileScope {
  body: ProfileUpdateParameters;
}

export interface CreateEndpointParams extends EndpointScope {
  body: EndpointCreateParameters;
}

export interface UpdateEndpointParams extends EndpointScope {
  body: EndpointUpdateParameters;
}

export interface CreateCustomDomainParams extends CustomDomainScope {
  body: CustomDomainParameters;
}

export interface CreateOriginParams extends OriginScope {
  body: OriginParameters;
}

export interface ContentPathParams extends EndpointScope {
  body: LoadParameters | PurgeParameters;
}

export interface ValidateCustomDomainParams extends EndpointScope {
  body: ValidateCustomDomainInput;
}

/** Alias used by the SSO URI operation of the supplemental portal. */
export type AccountSsoUri = SsoUri;
