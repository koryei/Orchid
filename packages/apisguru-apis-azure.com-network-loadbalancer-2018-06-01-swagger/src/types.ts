/**
 * Type definitions for the Azure Network load balancers API
 * (`apisguru-apis-azure.com-network-loadbalancer-2018-06-01-swagger`).
 */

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

/** Base resource fields shared by every Azure resource. */
export interface BaseResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common subresource reference shape used in request bodies. */
export interface SubResourceRef {
  id?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  name?: "Basic" | "Standard";
}

/** A load balancer backend address pool. */
export interface BackendAddressPool extends BaseResource {
  readonly etag?: string;
  readonly properties?: Record<string, unknown>;
}

/** A frontend IP configuration of a load balancer. */
export interface FrontendIPConfiguration extends BaseResource {
  readonly etag?: string;
  readonly zones?: readonly string[];
  readonly properties?: Record<string, unknown>;
}

/** An inbound NAT rule of a load balancer. */
export interface InboundNatRule extends BaseResource {
  readonly etag?: string;
  readonly properties?: InboundNatRulePropertiesFormat;
}

/** Properties of an inbound NAT rule. */
export interface InboundNatRulePropertiesFormat {
  backendIPConfiguration?: Record<string, unknown>;
  backendPort?: number;
  enableFloatingIP?: boolean;
  frontendIPConfiguration?: SubResourceRef;
  frontendPort?: number;
  idleTimeoutInMinutes?: number;
  protocol?: "Udp" | "Tcp" | "All";
  provisioningState?: string;
}

/** A load balancing rule of a load balancer. */
export interface LoadBalancingRule extends BaseResource {
  readonly etag?: string;
  readonly properties?: LoadBalancingRulePropertiesFormat;
}

/** Properties of a load balancing rule. */
export interface LoadBalancingRulePropertiesFormat {
  backendAddressPool?: SubResourceRef;
  backendPort?: number;
  disableOutboundSnat?: boolean;
  enableFloatingIP?: boolean;
  frontendIPConfiguration?: SubResourceRef;
  frontendPort?: number;
  idleTimeoutInMinutes?: number;
  loadDistribution?: "Default" | "SourceIP" | "SourceIPProtocol";
  probe?: SubResourceRef;
  protocol?: "Udp" | "Tcp" | "All";
  provisioningState?: string;
}

/** A load balancer probe. */
export interface Probe extends BaseResource {
  readonly etag?: string;
  readonly properties?: ProbePropertiesFormat;
}

/** Properties of a load balancer probe. */
export interface ProbePropertiesFormat {
  intervalInSeconds?: number;
  loadBalancingRules?: readonly SubResource[];
  numberOfProbes?: number;
  port?: number;
  protocol?: "Http" | "Tcp" | "Https";
  provisioningState?: string;
  requestPath?: string;
}

/** An outbound NAT rule of a load balancer. */
export interface OutboundNatRule extends BaseResource {
  readonly etag?: string;
  readonly properties?: OutboundNatRulePropertiesFormat;
}

/** Properties of an outbound NAT rule. */
export interface OutboundNatRulePropertiesFormat {
  allocatedOutboundPorts?: number;
  backendAddressPool?: SubResourceRef;
  frontendIPConfigurations?: readonly SubResource[];
  provisioningState?: string;
}

/** An inbound NAT pool of a load balancer. */
export interface InboundNatPool extends BaseResource {
  readonly etag?: string;
  readonly properties?: InboundNatPoolPropertiesFormat;
}

/** Properties of an inbound NAT pool. */
export interface InboundNatPoolPropertiesFormat {
  backendPort: number;
  enableFloatingIP?: boolean;
  frontendIPConfiguration?: SubResourceRef;
  frontendPortRangeEnd: number;
  frontendPortRangeStart: number;
  idleTimeoutInMinutes?: number;
  protocol: "Udp" | "Tcp" | "All";
  provisioningState?: string;
}

/** Properties of a load balancer. */
export interface LoadBalancerPropertiesFormat {
  backendAddressPools?: readonly BackendAddressPool[];
  frontendIPConfigurations?: readonly FrontendIPConfiguration[];
  inboundNatPools?: readonly InboundNatPool[];
  inboundNatRules?: readonly InboundNatRule[];
  loadBalancingRules?: readonly LoadBalancingRule[];
  outboundNatRules?: readonly OutboundNatRule[];
  probes?: readonly Probe[];
  provisioningState?: string;
  resourceGuid?: string;
}

/** LoadBalancer resource. */
export interface LoadBalancer extends BaseResource {
  readonly etag?: string;
  readonly properties?: LoadBalancerPropertiesFormat;
  readonly sku?: LoadBalancerSku;
}

/** A network interface resource. */
export interface NetworkInterface extends BaseResource {
  readonly etag?: string;
  readonly properties?: Record<string, unknown>;
}

/** Response for the list load balancers API call. */
export interface LoadBalancerListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancer[];
}

/** Response for the list backend address pools API call. */
export interface LoadBalancerBackendAddressPoolListResult {
  readonly nextLink?: string;
  readonly value?: readonly BackendAddressPool[];
}

/** Response for the list frontend IP configurations API call. */
export interface LoadBalancerFrontendIPConfigurationListResult {
  readonly nextLink?: string;
  readonly value?: readonly FrontendIPConfiguration[];
}

/** Response for the list inbound NAT rules API call. */
export interface InboundNatRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly InboundNatRule[];
}

/** Response for the list load balancing rules API call. */
export interface LoadBalancerLoadBalancingRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancingRule[];
}

/** Response for the list probes API call. */
export interface LoadBalancerProbeListResult {
  readonly nextLink?: string;
  readonly value?: readonly Probe[];
}

/** Response for the list load balancer network interfaces API call. */
export interface NetworkInterfaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterface[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by `loadBalancersListAll`. */
export interface LoadBalancersListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancersList`. */
export interface LoadBalancersListParams {
  resourceGroupName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancersDelete`. */
export interface LoadBalancersDeleteParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancersGet`. */
export interface LoadBalancersGetParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
  expand?: string;
}

/** Options accepted by `loadBalancersUpdateTags`. */
export interface LoadBalancersUpdateTagsParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
  body: TagsObject;
}

/** Options accepted by `loadBalancersCreateOrUpdate`. */
export interface LoadBalancersCreateOrUpdateParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
  body: LoadBalancer;
}

/** Options accepted by `loadBalancerBackendAddressPoolsList`. */
export interface LoadBalancerBackendAddressPoolsListParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancerBackendAddressPoolsGet`. */
export interface LoadBalancerBackendAddressPoolsGetParams {
  resourceGroupName: string;
  loadBalancerName: string;
  backendAddressPoolName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancerFrontendIPConfigurationsList`. */
export interface LoadBalancerFrontendIPConfigurationsListParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancerFrontendIPConfigurationsGet`. */
export interface LoadBalancerFrontendIPConfigurationsGetParams {
  resourceGroupName: string;
  loadBalancerName: string;
  frontendIPConfigurationName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `inboundNatRulesList`. */
export interface InboundNatRulesListParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `inboundNatRulesDelete`. */
export interface InboundNatRulesDeleteParams {
  resourceGroupName: string;
  loadBalancerName: string;
  inboundNatRuleName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `inboundNatRulesGet`. */
export interface InboundNatRulesGetParams {
  resourceGroupName: string;
  loadBalancerName: string;
  inboundNatRuleName: string;
  subscriptionId: string;
  apiVersion?: string;
  expand?: string;
}

/** Options accepted by `inboundNatRulesCreateOrUpdate`. */
export interface InboundNatRulesCreateOrUpdateParams {
  resourceGroupName: string;
  loadBalancerName: string;
  inboundNatRuleName: string;
  subscriptionId: string;
  apiVersion?: string;
  body: InboundNatRule;
}

/** Options accepted by `loadBalancerLoadBalancingRulesList`. */
export interface LoadBalancerLoadBalancingRulesListParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancerLoadBalancingRulesGet`. */
export interface LoadBalancerLoadBalancingRulesGetParams {
  resourceGroupName: string;
  loadBalancerName: string;
  loadBalancingRuleName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancerNetworkInterfacesList`. */
export interface LoadBalancerNetworkInterfacesListParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancerProbesList`. */
export interface LoadBalancerProbesListParams {
  resourceGroupName: string;
  loadBalancerName: string;
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `loadBalancerProbesGet`. */
export interface LoadBalancerProbesGetParams {
  resourceGroupName: string;
  loadBalancerName: string;
  probeName: string;
  subscriptionId: string;
  apiVersion?: string;
}
