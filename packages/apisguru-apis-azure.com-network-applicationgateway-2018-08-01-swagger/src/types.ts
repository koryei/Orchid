/**
 * Type surface for the Azure Network Application Gateway SDK.
 *
 * Every declaration here is type-only, so nothing in this module reaches the
 * runtime bundle.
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

/** Common sub-resource shape used across the Azure resource model. */
export interface SubResource {
  readonly id?: string;
}

/** Common tracked-resource shape used across the Azure resource model. */
export interface Resource extends SubResource {
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Child resource of an application gateway. */
export interface ApplicationGatewayChildResource extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
}

/** SKU of an application gateway. */
export interface ApplicationGatewaySku {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** Application Gateway SSL policy. */
export interface ApplicationGatewaySslPolicy {
  readonly disabledSslProtocols?: readonly string[];
  readonly policyType?: string;
  readonly policyName?: string;
  readonly cipherSuites?: readonly string[];
  readonly minProtocolVersion?: string;
}

/** Application Gateway autoscale configuration. */
export interface ApplicationGatewayAutoscaleConfiguration {
  readonly minCapacity: number;
}

/** Custom error of an application gateway. */
export interface ApplicationGatewayCustomError {
  readonly statusCode?: string;
  readonly customErrorPageUrl?: string;
}

/** Authentication certificate of an application gateway. */
export interface ApplicationGatewayAuthenticationCertificate extends ApplicationGatewayChildResource {
  readonly properties?: { readonly data?: string; readonly provisioningState?: string };
}

/** IP configuration of an application gateway. */
export interface ApplicationGatewayIPConfiguration extends ApplicationGatewayChildResource {
  readonly properties?: { readonly subnet?: SubResource; readonly provisioningState?: string };
}

/** Frontend IP configuration of an application gateway. */
export interface ApplicationGatewayFrontendIPConfiguration extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: string;
    readonly subnet?: SubResource;
    readonly publicIPAddress?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Frontend port of an application gateway. */
export interface ApplicationGatewayFrontendPort extends ApplicationGatewayChildResource {
  readonly properties?: { readonly port?: number; readonly provisioningState?: string };
}

/** Backend address of an application gateway. */
export interface ApplicationGatewayBackendAddress {
  readonly fqdn?: string;
  readonly ipAddress?: string;
}

/** Backend address pool of an application gateway. */
export interface ApplicationGatewayBackendAddressPool extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly backendAddresses?: readonly ApplicationGatewayBackendAddress[];
    readonly provisioningState?: string;
  };
}

/** Backend HTTP settings of an application gateway. */
export interface ApplicationGatewayBackendHttpSettings extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly port?: number;
    readonly protocol?: string;
    readonly cookieBasedAffinity?: string;
    readonly requestTimeout?: number;
    readonly probeEnabled?: boolean;
    readonly path?: string;
    readonly hostName?: string;
    readonly affinityCookieName?: string;
    readonly pickHostNameFromBackendAddress?: boolean;
    readonly provisioningState?: string;
    readonly authenticationCertificates?: readonly SubResource[];
    readonly trustedRootCertificates?: readonly SubResource[];
    readonly probe?: SubResource;
    readonly connectionDraining?: { readonly enabled: boolean; readonly drainTimeoutInSec: number };
  };
}

/** HTTP listener of an application gateway. */
export interface ApplicationGatewayHttpListener extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly frontendIPConfiguration?: SubResource;
    readonly frontendPort?: SubResource;
    readonly protocol?: string;
    readonly hostName?: string;
    readonly sslCertificate?: SubResource;
    readonly requireServerNameIndication?: boolean;
    readonly provisioningState?: string;
    readonly customErrorConfigurations?: readonly ApplicationGatewayCustomError[];
  };
}

/** Request routing rule of an application gateway. */
export interface ApplicationGatewayRequestRoutingRule extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly ruleType?: string;
    readonly backendAddressPool?: SubResource;
    readonly backendHttpSettings?: SubResource;
    readonly httpListener?: SubResource;
    readonly urlPathMap?: SubResource;
    readonly redirectConfiguration?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Probe of an application gateway. */
export interface ApplicationGatewayProbe extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly protocol?: string;
    readonly host?: string;
    readonly path?: string;
    readonly interval?: number;
    readonly timeout?: number;
    readonly unhealthyThreshold?: number;
    readonly pickHostNameFromBackendHttpSettings?: boolean;
    readonly minServers?: number;
    readonly provisioningState?: string;
    readonly match?: { readonly body?: string; readonly statusCodes?: readonly string[] };
  };
}

/** Path rule of a URL path map. */
export interface ApplicationGatewayPathRule extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly paths?: readonly string[];
    readonly backendAddressPool?: SubResource;
    readonly backendHttpSettings?: SubResource;
    readonly redirectConfiguration?: SubResource;
    readonly provisioningState?: string;
  };
}

/** URL path map of an application gateway. */
export interface ApplicationGatewayUrlPathMap extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly defaultBackendAddressPool?: SubResource;
    readonly defaultBackendHttpSettings?: SubResource;
    readonly defaultRedirectConfiguration?: SubResource;
    readonly pathRules?: readonly ApplicationGatewayPathRule[];
    readonly provisioningState?: string;
  };
}

/** Redirect configuration of an application gateway. */
export interface ApplicationGatewayRedirectConfiguration extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly redirectType?: string;
    readonly targetListener?: SubResource;
    readonly targetUrl?: string;
    readonly includePath?: boolean;
    readonly includeQueryString?: boolean;
    readonly requestRoutingRules?: readonly SubResource[];
    readonly urlPathMaps?: readonly SubResource[];
    readonly pathRules?: readonly SubResource[];
  };
}

/** SSL certificate of an application gateway. */
export interface ApplicationGatewaySslCertificate extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly data?: string;
    readonly password?: string;
    readonly publicCertData?: string;
    readonly provisioningState?: string;
  };
}

/** Trusted root certificate of an application gateway. */
export interface ApplicationGatewayTrustedRootCertificate extends ApplicationGatewayChildResource {
  readonly properties?: {
    readonly data?: string;
    readonly keyvaultSecretId?: string;
    readonly provisioningState?: string;
  };
}

/** Web application firewall configuration of an application gateway. */
export interface ApplicationGatewayWebApplicationFirewallConfiguration {
  readonly enabled: boolean;
  readonly firewallMode: string;
  readonly ruleSetType: string;
  readonly ruleSetVersion: string;
  readonly disabledRuleGroups?: readonly { readonly ruleGroupName: string; readonly rules?: readonly number[] }[];
  readonly requestBodyCheck?: boolean;
  readonly maxRequestBodySizeInKb?: number;
  readonly fileUploadLimitInMb?: number;
  readonly exclusions?: readonly {
    readonly matchVariable: string;
    readonly selectorMatchOperator: string;
    readonly selector: string;
  }[];
}

/** Properties of an application gateway. */
export interface ApplicationGatewayPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly operationalState?: string;
  readonly sku?: ApplicationGatewaySku;
  readonly sslPolicy?: ApplicationGatewaySslPolicy;
  readonly autoscaleConfiguration?: ApplicationGatewayAutoscaleConfiguration;
  readonly gatewayIPConfigurations?: readonly ApplicationGatewayIPConfiguration[];
  readonly frontendIPConfigurations?: readonly ApplicationGatewayFrontendIPConfiguration[];
  readonly frontendPorts?: readonly ApplicationGatewayFrontendPort[];
  readonly backendAddressPools?: readonly ApplicationGatewayBackendAddressPool[];
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHttpSettings[];
  readonly httpListeners?: readonly ApplicationGatewayHttpListener[];
  readonly requestRoutingRules?: readonly ApplicationGatewayRequestRoutingRule[];
  readonly probes?: readonly ApplicationGatewayProbe[];
  readonly urlPathMaps?: readonly ApplicationGatewayUrlPathMap[];
  readonly redirectConfigurations?: readonly ApplicationGatewayRedirectConfiguration[];
  readonly sslCertificates?: readonly ApplicationGatewaySslCertificate[];
  readonly trustedRootCertificates?: readonly ApplicationGatewayTrustedRootCertificate[];
  readonly authenticationCertificates?: readonly ApplicationGatewayAuthenticationCertificate[];
  readonly customErrorConfigurations?: readonly ApplicationGatewayCustomError[];
  readonly webApplicationFirewallConfiguration?: ApplicationGatewayWebApplicationFirewallConfiguration;
  readonly enableHttp2?: boolean;
  readonly enableFips?: boolean;
}

/** Application gateway resource. */
export interface ApplicationGateway extends Resource {
  readonly etag?: string;
  readonly zones?: readonly string[];
  readonly properties?: ApplicationGatewayPropertiesFormat;
}

/** Response for the ListApplicationGateways API call. */
export interface ApplicationGatewayListResult {
  readonly value?: readonly ApplicationGateway[];
  readonly nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Response for the ApplicationGatewayAvailableSslOptions API call. */
export interface ApplicationGatewayAvailableSslOptions extends Resource {
  readonly properties?: {
    readonly defaultPolicy?: string;
    readonly availableProtocols?: readonly string[];
    readonly availableCipherSuites?: readonly string[];
    readonly predefinedPolicies?: readonly SubResource[];
  };
}

/** An SSL predefined policy. */
export interface ApplicationGatewaySslPredefinedPolicy extends SubResource {
  readonly name?: string;
  readonly properties?: { readonly cipherSuites?: readonly string[]; readonly minProtocolVersion?: string };
}

/** Response for the ListAvailableSslPredefinedPolicies API call. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly value?: readonly ApplicationGatewaySslPredefinedPolicy[];
  readonly nextLink?: string;
}

/** A web application firewall rule. */
export interface ApplicationGatewayFirewallRule {
  readonly ruleId: number;
  readonly description?: string;
}

/** A web application firewall rule group. */
export interface ApplicationGatewayFirewallRuleGroup {
  readonly ruleGroupName: string;
  readonly description?: string;
  readonly rules: readonly ApplicationGatewayFirewallRule[];
}

/** A web application firewall rule set. */
export interface ApplicationGatewayFirewallRuleSet extends Resource {
  readonly properties?: {
    readonly provisioningState?: string;
    readonly ruleSetType?: string;
    readonly ruleSetVersion?: string;
    readonly ruleGroups?: readonly ApplicationGatewayFirewallRuleGroup[];
  };
}

/** Response for the ApplicationGatewayAvailableWafRuleSets API call. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly ApplicationGatewayFirewallRuleSet[];
}

/** Backend health server of an application gateway. */
export interface ApplicationGatewayBackendHealthServer {
  readonly address?: string;
  readonly health?: string;
  readonly ipConfiguration?: SubResource;
}

/** Backend health HTTP settings of an application gateway. */
export interface ApplicationGatewayBackendHealthHttpSettings {
  readonly backendHttpSettings?: ApplicationGatewayBackendHttpSettings;
  readonly servers?: readonly ApplicationGatewayBackendHealthServer[];
}

/** Backend health pool of an application gateway. */
export interface ApplicationGatewayBackendHealthPool {
  readonly backendAddressPool?: ApplicationGatewayBackendAddressPool;
  readonly backendHttpSettingsCollection?: readonly ApplicationGatewayBackendHealthHttpSettings[];
}

/** List of ApplicationGatewayBackendHealthPool resources. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly ApplicationGatewayBackendHealthPool[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure management API version (default `2018-08-01`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token, or an async provider refreshed with single-flight semantics. */
  token?: string | (() => Promise<string>);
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
