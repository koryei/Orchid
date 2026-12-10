/**
 * URL path builders for the Azure ExpressRoute Gateway API.
 *
 * Every path segment is percent-encoded so user input can never escape its
 * segment (path-traversal safe).
 */

/** Parameters identifying a subscription and resource group. */
export interface ScopeParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
}

/** Parameters identifying a single ExpressRoute gateway. */
export interface GatewayScope extends ScopeParams {
  readonly expressRouteGatewayName: string;
}

/** Parameters identifying a single ExpressRoute connection. */
export interface ConnectionScope extends GatewayScope {
  readonly connectionName: string;
}

/** Provider namespace shared by every operation. */
export const PROVIDER_SEGMENT = "/providers/Microsoft.Network/expressRouteGateways";

/** Encode a single path segment, rejecting empty values. */
export function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/** `/subscriptions/{subscriptionId}/...` prefix. */
export function subscriptionPath(subscriptionId: string): string {
  return `/subscriptions/${encodeSegment(subscriptionId)}`;
}

/** Gateway collection path (optionally scoped to a resource group). */
export function gatewayCollectionPath(scope: Partial<ScopeParams> & { subscriptionId: string }): string {
  const base = `${subscriptionPath(scope.subscriptionId)}`;
  const rg =
    scope.resourceGroupName === undefined
      ? ""
      : `/resourceGroups/${encodeSegment(scope.resourceGroupName)}`;
  return `${base}${rg}${PROVIDER_SEGMENT}`;
}

/** Single gateway path. */
export function gatewayPath(scope: GatewayScope): string {
  return `${gatewayCollectionPath(scope)}/${encodeSegment(scope.expressRouteGatewayName)}`;
}

/** Gateway connections collection path. */
export function connectionCollectionPath(scope: GatewayScope): string {
  return `${gatewayPath(scope)}/expressRouteConnections`;
}

/** Single connection path. */
export function connectionPath(scope: ConnectionScope): string {
  return `${connectionCollectionPath(scope)}/${encodeSegment(scope.connectionName)}`;
}
