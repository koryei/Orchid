/**
 * Hand-written types mirroring the `components.schemas` of the Azure Network
 * available delegations OpenAPI document (2018-08-01).
 */

/** The serviceName of an AvailableDelegation indicates a possible delegation for a subnet. */
export interface AvailableDelegation {
  /** Describes the actions permitted to the service upon delegation. */
  actions?: string[];
  /** A unique identifier of the AvailableDelegation resource. */
  id?: string;
  /** The name of the AvailableDelegation resource. */
  name?: string;
  /** The name of the service and resource. */
  serviceName?: string;
  /** Resource type. */
  type?: string;
}

/** An array of available delegations. */
export interface AvailableDelegationsResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  /** An array of available delegations. */
  value?: AvailableDelegation[];
}

/** The Azure Active Directory OAuth2 implicit-flow security scheme. */
export interface AzureAuthScopes {
  /** Impersonate your user account. */
  user_impersonation: string;
}

/** Parameters for listing available delegations in a subscription and region. */
export interface ListAvailableDelegationsParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Parameters for listing available delegations in a resource group and region. */
export interface ListResourceGroupAvailableDelegationsParams {
  subscriptionId: string;
  resourceGroupName: string;
  location: string;
  apiVersion?: string;
}
