/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sub-resource reference used throughout the Front Door model. */
export interface SubResource {
  id?: string;
}

/** Common Azure resource envelope. */
export interface Resource extends SubResource {
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Resource state of a Front Door or one of its sub-resources. */
export type ResourceState =
  | "Creating"
  | "Enabling"
  | "Enabled"
  | "Disabling"
  | "Disabled"
  | "Deleting";

/** Input of the name availability check. */
export interface CheckNameAvailabilityInput {
  name: string;
  type: "Microsoft.Network/frontDoors" | "Microsoft.Network/frontDoors/frontendEndpoints";
}

/** Output of the name availability check. */
export interface CheckNameAvailabilityOutput {
  readonly nameAvailability?: "Available" | "Unavailable";
  readonly reason?: string;
  readonly message?: string;
}

/** A front Door error response body. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** A single backend address of a backend pool. */
export interface Backend {
  address?: string;
  backendHostHeader?: string;
  enabledState?: "Enabled" | "Disabled";
  httpPort?: number;
  httpsPort?: number;
  location?: string;
  priority?: number;
  privateLinkId?: string;
  weight?: number;
}

/** Parameters shared by backend pool create and read models. */
export interface BackendPoolUpdateParameters {
  backends?: Backend[];
  healthProbeSettings?: SubResource;
  loadBalancingSettings?: SubResource;
}

/** Backend pool properties. */
export interface BackendPoolProperties extends BackendPoolUpdateParameters {
  resourceState?: ResourceState;
}

/** A backend pool is a collection of backends that can be routed to. */
export interface BackendPool extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: BackendPoolProperties;
}

/** A page of backend pools. */
export interface BackendPoolListResult {
  readonly value?: BackendPool[];
  nextLink?: string;
}

/** Settings that apply to all backend pools. */
export interface BackendPoolsSettings {
  enforceCertificateNameCheck?: "Enabled" | "Disabled";
  sendRecvTimeoutSeconds?: number;
}

/** Caching settings for a caching-type route. */
export interface CacheConfiguration {
  dynamicCompression?: "Enabled" | "Disabled";
  queryParameterStripDirective?: "StripNone" | "StripAll";
}

/** Parameters required for enabling SSL with Front Door-managed certificates. */
export interface FrontDoorCertificateSourceParameters {
  certificateType?: "Dedicated";
}

/** The Key Vault containing the SSL certificate. */
export interface KeyVaultCertificateSourceParameters {
  secretName?: string;
  secretVersion?: string;
  vault?: SubResource;
}

/** Https settings for a frontend endpoint. */
export interface CustomHttpsConfiguration {
  certificateSource: "AzureKeyVault" | "FrontDoor";
  minimumTlsVersion: "1.0" | "1.2";
  protocolType: "ServerNameIndication";
  frontDoorCertificateSourceParameters?: FrontDoorCertificateSourceParameters;
  keyVaultCertificateSourceParameters?: KeyVaultCertificateSourceParameters;
}

/** Frontend endpoint update model. */
export interface FrontendEndpointUpdateParameters {
  hostName?: string;
  sessionAffinityEnabledState?: "Enabled" | "Disabled";
  sessionAffinityTtlSeconds?: number;
  webApplicationFirewallPolicyLink?: SubResource;
}

/** Frontend endpoint read model properties. */
export interface FrontendEndpointProperties extends FrontendEndpointUpdateParameters {
  readonly customHttpsConfiguration?: CustomHttpsConfiguration;
  readonly customHttpsProvisioningState?: "Enabling" | "Enabled" | "Disabling" | "Disabled" | "Failed";
  readonly customHttpsProvisioningSubstate?: string;
  readonly resourceState?: ResourceState;
}

/** A frontend endpoint used for routing. */
export interface FrontendEndpoint extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: FrontendEndpointProperties;
}

/** A page of frontend endpoints. */
export interface FrontendEndpointsListResult {
  readonly value?: FrontendEndpoint[];
  nextLink?: string;
}

/** Health probe settings update model. */
export interface HealthProbeSettingsUpdateParameters {
  enabledState?: "Enabled" | "Disabled";
  healthProbeMethod?: "GET" | "HEAD";
  intervalInSeconds?: number;
  path?: string;
  protocol?: "Http" | "Https";
}

/** Health probe settings read model properties. */
export interface HealthProbeSettingsProperties extends HealthProbeSettingsUpdateParameters {
  readonly resourceState?: ResourceState;
}

/** Health probe settings model. */
export interface HealthProbeSettingsModel extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: HealthProbeSettingsProperties;
}

/** A page of health probe settings. */
export interface HealthProbeSettingsListResult {
  readonly value?: HealthProbeSettingsModel[];
  nextLink?: string;
}

/** Load balancing settings update model. */
export interface LoadBalancingSettingsUpdateParameters {
  additionalLatencyMilliseconds?: number;
  sampleSize?: number;
  successfulSamplesRequired?: number;
}

/** Load balancing settings read model properties. */
export interface LoadBalancingSettingsProperties extends LoadBalancingSettingsUpdateParameters {
  readonly resourceState?: ResourceState;
}

/** Load balancing settings model. */
export interface LoadBalancingSettingsModel extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: LoadBalancingSettingsProperties;
}

/** A page of load balancing settings. */
export interface LoadBalancingSettingsListResult {
  readonly value?: LoadBalancingSettingsModel[];
  nextLink?: string;
}

/** Base class for every route configuration. */
export interface RouteConfiguration {
  "@odata.type": string;
}

/** Describes a forwarding route. */
export interface ForwardingConfiguration extends RouteConfiguration {
  backendPool?: SubResource;
  cacheConfiguration?: CacheConfiguration;
  customForwardingPath?: string;
  forwardingProtocol?: "HttpOnly" | "HttpsOnly" | "MatchRequest";
}

/** Describes a redirect route. */
export interface RedirectConfiguration extends RouteConfiguration {
  customFragment?: string;
  customHost?: string;
  customPath?: string;
  customQueryString?: string;
  redirectProtocol?: "HttpOnly" | "HttpsOnly" | "MatchRequest";
  redirectType?: "Moved" | "Found" | "TemporaryRedirect" | "PermanentRedirect";
}

/** Header manipulation action used by rules engine rules. */
export interface HeaderAction {
  headerActionType: "Append" | "Delete" | "Overwrite";
  headerName: string;
  value?: string;
}

/** One or more actions executed by a rules engine rule. */
export interface RulesEngineAction {
  requestHeaderActions?: HeaderAction[];
  responseHeaderActions?: HeaderAction[];
  routeConfigurationOverride?: RouteConfiguration;
}

/** Match condition of a rules engine rule. */
export interface RulesEngineMatchCondition {
  rulesEngineMatchVariable:
    | "IsMobile"
    | "RemoteAddr"
    | "RequestMethod"
    | "QueryString"
    | "PostArgs"
    | "RequestUri"
    | "RequestPath"
    | "RequestFilename"
    | "RequestFilenameExtension"
    | "RequestHeader"
    | "RequestBody"
    | "RequestScheme";
  rulesEngineOperator:
    | "Any"
    | "IPMatch"
    | "GeoMatch"
    | "Equal"
    | "Contains"
    | "LessThan"
    | "GreaterThan"
    | "LessThanOrEqual"
    | "GreaterThanOrEqual"
    | "BeginsWith"
    | "EndsWith";
  rulesEngineMatchValue: string[];
  negateCondition?: boolean;
  selector?: string;
  transforms?: ("Lowercase" | "Uppercase" | "Trim" | "UrlDecode" | "UrlEncode" | "RemoveNulls")[];
}

/** A rules engine rule. */
export interface RulesEngineRule {
  action: RulesEngineAction;
  name: string;
  priority: number;
  matchConditions?: RulesEngineMatchCondition[];
  matchProcessingBehavior?: "Continue" | "Stop";
}

/** Rules engine update model. */
export interface RulesEngineUpdateParameters {
  rules?: RulesEngineRule[];
}

/** Rules engine read model properties. */
export interface RulesEngineProperties extends RulesEngineUpdateParameters {
  readonly resourceState?: ResourceState;
}

/** A rules engine configuration. */
export interface RulesEngine extends SubResource {
  readonly name?: string;
  readonly type?: string;
  properties?: RulesEngineProperties;
}

/** A page of rules engine configurations. */
export interface RulesEngineListResult {
  readonly value?: RulesEngine[];
  nextLink?: string;
}

/** Routing rule update model. */
export interface RoutingRuleUpdateParameters {
  acceptedProtocols?: ("Http" | "Https")[];
  enabledState?: "Enabled" | "Disabled";
  frontendEndpoints?: SubResource[];
  patternsToMatch?: string[];
  routeConfiguration?: RouteConfiguration;
  rulesEngine?: SubResource;
}

/** Routing rule read model properties. */
export interface RoutingRuleProperties extends RoutingRuleUpdateParameters {
  readonly resourceState?: ResourceState;
}

/** A routing rule. */
export interface RoutingRule extends SubResource {
  name?: string;
  readonly type?: string;
  properties?: RoutingRuleProperties;
}

/** A page of routing rules. */
export interface RoutingRuleListResult {
  readonly value?: RoutingRule[];
  nextLink?: string;
}

/** Front Door update model. */
export interface FrontDoorUpdateParameters {
  backendPools?: BackendPool[];
  backendPoolsSettings?: BackendPoolsSettings;
  enabledState?: "Enabled" | "Disabled";
  friendlyName?: string;
  frontendEndpoints?: FrontendEndpoint[];
  healthProbeSettings?: HealthProbeSettingsModel[];
  loadBalancingSettings?: LoadBalancingSettingsModel[];
  routingRules?: RoutingRule[];
}

/** Front Door read model properties. */
export interface FrontDoorProperties extends FrontDoorUpdateParameters {
  readonly cname?: string;
  readonly frontdoorId?: string;
  readonly provisioningState?: string;
  readonly resourceState?: ResourceState;
  readonly rulesEngines?: RulesEngine[];
}

/** A Front Door resource. */
export interface FrontDoor extends Resource {
  properties?: FrontDoorProperties;
}

/** A page of Front Doors. */
export interface FrontDoorListResult {
  readonly value?: FrontDoor[];
  nextLink?: string;
}

/** Parameters required for content purge. */
export interface PurgeParameters {
  contentPaths: string[];
}

/** Input of the custom domain validation. */
export interface ValidateCustomDomainInput {
  hostName: string;
}

/** Output of the custom domain validation. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Constructor options for {@link FrontDoorClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `listFrontDoors`. */
export interface ListFrontDoorsParams {
  subscriptionId?: string;
}

/** Options accepted by `listFrontDoorsByResourceGroup`. */
export interface ListByResourceGroupParams {
  subscriptionId?: string;
  resourceGroupName: string;
}

/** Options accepted by `getFrontDoor` / `deleteFrontDoor`. */
export interface FrontDoorKeyParams {
  subscriptionId?: string;
  resourceGroupName: string;
  frontDoorName: string;
}

/** Options accepted by `createOrUpdateFrontDoor`. */
export interface CreateFrontDoorParams extends FrontDoorKeyParams {
  body: FrontDoor;
}

/** Options accepted by `listFrontendEndpoints`. */
export interface FrontendEndpointListParams extends FrontDoorKeyParams {}

/** Options accepted by `getFrontendEndpoint`. */
export interface FrontendEndpointKeyParams extends FrontDoorKeyParams {
  frontendEndpointName: string;
}

/** Options accepted by `enableHttps`. */
export interface EnableHttpsParams extends FrontendEndpointKeyParams {
  body: CustomHttpsConfiguration;
}

/** Options accepted by `purgeContent`. */
export interface PurgeContentParams extends FrontDoorKeyParams {
  body: PurgeParameters;
}

/** Options accepted by `listRulesEngines`. */
export interface RulesEngineListParams extends FrontDoorKeyParams {}

/** Options accepted by `getRulesEngine` / `deleteRulesEngine`. */
export interface RulesEngineKeyParams extends FrontDoorKeyParams {
  rulesEngineName: string;
}

/** Options accepted by `createOrUpdateRulesEngine`. */
export interface CreateRulesEngineParams extends RulesEngineKeyParams {
  body: RulesEngine;
}

/** Options accepted by `validateCustomDomain`. */
export interface ValidateCustomDomainParams extends FrontDoorKeyParams {
  body: ValidateCustomDomainInput;
}
