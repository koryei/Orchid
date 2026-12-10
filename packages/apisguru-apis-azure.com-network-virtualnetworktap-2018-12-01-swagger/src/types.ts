/**
 * Hand-written TypeScript types mirroring the Azure Network Virtual Network Tap
 * schemas of `NetworkManagementClient` (api-version 2018-12-01).
 */

/** Common Azure resource envelope. */
export interface Resource {
  /** Resource ID. */
  id?: string;
  /** Resource location. */
  location?: string;
  /** Resource name (read-only). */
  name?: string;
  /** Resource tags. */
  tags?: Record<string, string>;
  /** Resource type (read-only). */
  type?: string;
}

/** Sub-resource reference, e.g. a network interface IP configuration. */
export interface SubResource {
  /** Resource ID. */
  id?: string;
}

/** Virtual Network Tap properties. */
export interface VirtualNetworkTapPropertiesFormat {
  /** Front-end IP configuration of the destination load balancer. */
  destinationLoadBalancerFrontEndIPConfiguration?: SubResource;
  /** IP configuration of the destination network interface. */
  destinationNetworkInterfaceIPConfiguration?: SubResource;
  /** The VXLAN destination port that will receive the tapped traffic. */
  destinationPort?: number;
  /** Resource IDs of the network interface IP configurations being tapped (read-only). */
  readonly networkInterfaceTapConfigurations?: SubResource[];
  /** Provisioning state of the virtual network tap (read-only). */
  readonly provisioningState?: string;
  /** The resourceGuid property of the virtual network tap (read-only). */
  readonly resourceGuid?: string;
}

/** Virtual Network Tap resource. */
export interface VirtualNetworkTap extends Resource {
  /** Unique read-only string that changes whenever the resource is updated. */
  etag?: string;
  /** Virtual Network Tap properties. */
  properties?: VirtualNetworkTapPropertiesFormat;
}

/** Response for the ListVirtualNetworkTap API service call. */
export interface VirtualNetworkTapListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  /** A list of VirtualNetworkTaps in a resource group. */
  value?: VirtualNetworkTap[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  /** Resource tags. */
  tags?: Record<string, string>;
}

/** Path parameters shared by every Virtual Network Tap operation. */
export interface SubscriptionScope {
  /** The subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, e.g. `2018-12-01`. */
  apiVersion?: string;
}

/** Path parameters for resource-group scoped Virtual Network Tap operations. */
export interface ResourceGroupScope extends SubscriptionScope {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Path parameters identifying a single Virtual Network Tap. */
export interface TapScope extends ResourceGroupScope {
  /** The name of the virtual network tap. */
  tapName: string;
}
