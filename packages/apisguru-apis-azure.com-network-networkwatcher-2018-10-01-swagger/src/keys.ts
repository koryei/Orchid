/** Positional path values for the Network Watcher route templates. */

/** Values for a network watcher scoped route. */
export function wkey(
  resourceGroupName: string,
  networkWatcherName: string,
  subscriptionId: string
): readonly string[] {
  return [subscriptionId, resourceGroupName, networkWatcherName];
}

/** Values for a connection monitor scoped route. */
export function mkey(
  resourceGroupName: string,
  networkWatcherName: string,
  connectionMonitorName: string,
  subscriptionId: string
): readonly string[] {
  return [subscriptionId, resourceGroupName, networkWatcherName, connectionMonitorName];
}

/** Values for a packet capture scoped route. */
export function ckey(
  resourceGroupName: string,
  networkWatcherName: string,
  packetCaptureName: string,
  subscriptionId: string
): readonly string[] {
  return [subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName];
}
