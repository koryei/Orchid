/**
 * Every operation of the Kubernetes Engine API v1beta1 OpenAPI document as a
 * single compact row: `[METHOD, path, operationId]`.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

export const ENDPOINTS: readonly EndpointRow[] = [
  ["GET", "/v1beta1/projects/{projectId}/zones/{zone}/clusters", "container.projects.zones.clusters.list"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters", "container.projects.zones.clusters.create"],
  ["DELETE", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}", "container.projects.zones.clusters.delete"],
  ["GET", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}", "container.projects.zones.clusters.get"],
  ["PUT", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}", "container.projects.zones.clusters.update"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/addons", "container.projects.zones.clusters.addons"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/legacyAbac", "container.projects.zones.clusters.legacyAbac"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/locations", "container.projects.zones.clusters.locations"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/logging", "container.projects.zones.clusters.logging"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/master", "container.projects.zones.clusters.master"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/monitoring", "container.projects.zones.clusters.monitoring"],
  ["GET", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools", "container.projects.zones.clusters.nodePools.list"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools", "container.projects.zones.clusters.nodePools.create"],
  ["DELETE", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}", "container.projects.zones.clusters.nodePools.delete"],
  ["GET", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}", "container.projects.zones.clusters.nodePools.get"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}/autoscaling", "container.projects.zones.clusters.nodePools.autoscaling"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}/setManagement", "container.projects.zones.clusters.nodePools.setManagement"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}/setSize", "container.projects.zones.clusters.nodePools.setSize"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}/update", "container.projects.zones.clusters.nodePools.update"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/nodePools/{nodePoolId}:rollback", "container.projects.zones.clusters.nodePools.rollback"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}/resourceLabels", "container.projects.zones.clusters.resourceLabels"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}:completeIpRotation", "container.projects.zones.clusters.completeIpRotation"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}:setMaintenancePolicy", "container.projects.zones.clusters.setMaintenancePolicy"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}:setMasterAuth", "container.projects.zones.clusters.setMasterAuth"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}:setNetworkPolicy", "container.projects.zones.clusters.setNetworkPolicy"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}:startIpRotation", "container.projects.zones.clusters.startIpRotation"],
  ["GET", "/v1beta1/projects/{projectId}/zones/{zone}/operations", "container.projects.zones.operations.list"],
  ["GET", "/v1beta1/projects/{projectId}/zones/{zone}/operations/{operationId}", "container.projects.zones.operations.get"],
  ["POST", "/v1beta1/projects/{projectId}/zones/{zone}/operations/{operationId}:cancel", "container.projects.zones.operations.cancel"],
  ["GET", "/v1beta1/projects/{projectId}/zones/{zone}/serverconfig", "container.projects.zones.getServerconfig"],
  ["DELETE", "/v1beta1/{name}", "container.projects.locations.clusters.nodePools.delete"],
  ["GET", "/v1beta1/{name}", "container.projects.locations.operations.get"],
  ["PUT", "/v1beta1/{name}", "container.projects.locations.clusters.nodePools.update"],
  ["GET", "/v1beta1/{name}/serverConfig", "container.projects.locations.getServerConfig"],
  ["POST", "/v1beta1/{name}:cancel", "container.projects.locations.operations.cancel"],
  ["GET", "/v1beta1/{name}:checkAutopilotCompatibility", "container.projects.locations.clusters.checkAutopilotCompatibility"],
  ["POST", "/v1beta1/{name}:completeIpRotation", "container.projects.locations.clusters.completeIpRotation"],
  ["POST", "/v1beta1/{name}:completeUpgrade", "container.projects.locations.clusters.nodePools.completeUpgrade"],
  ["POST", "/v1beta1/{name}:rollback", "container.projects.locations.clusters.nodePools.rollback"],
  ["POST", "/v1beta1/{name}:setAddons", "container.projects.locations.clusters.setAddons"],
  ["POST", "/v1beta1/{name}:setAutoscaling", "container.projects.locations.clusters.nodePools.setAutoscaling"],
  ["POST", "/v1beta1/{name}:setLegacyAbac", "container.projects.locations.clusters.setLegacyAbac"],
  ["POST", "/v1beta1/{name}:setLocations", "container.projects.locations.clusters.setLocations"],
  ["POST", "/v1beta1/{name}:setLogging", "container.projects.locations.clusters.setLogging"],
  ["POST", "/v1beta1/{name}:setMaintenancePolicy", "container.projects.locations.clusters.setMaintenancePolicy"],
  ["POST", "/v1beta1/{name}:setManagement", "container.projects.locations.clusters.nodePools.setManagement"],
  ["POST", "/v1beta1/{name}:setMasterAuth", "container.projects.locations.clusters.setMasterAuth"],
  ["POST", "/v1beta1/{name}:setMonitoring", "container.projects.locations.clusters.setMonitoring"],
  ["POST", "/v1beta1/{name}:setNetworkPolicy", "container.projects.locations.clusters.setNetworkPolicy"],
  ["POST", "/v1beta1/{name}:setResourceLabels", "container.projects.locations.clusters.setResourceLabels"],
  ["POST", "/v1beta1/{name}:setSize", "container.projects.locations.clusters.nodePools.setSize"],
  ["POST", "/v1beta1/{name}:startIpRotation", "container.projects.locations.clusters.startIpRotation"],
  ["POST", "/v1beta1/{name}:updateMaster", "container.projects.locations.clusters.updateMaster"],
  ["GET", "/v1beta1/{parent}/.well-known/openid-configuration", "container.projects.locations.clusters.well-known.getOpenid-configuration"],
  ["GET", "/v1beta1/{parent}/aggregated/usableSubnetworks", "container.projects.aggregated.usableSubnetworks.list"],
  ["GET", "/v1beta1/{parent}/clusters", "container.projects.locations.clusters.list"],
  ["POST", "/v1beta1/{parent}/clusters", "container.projects.locations.clusters.create"],
  ["GET", "/v1beta1/{parent}/jwks", "container.projects.locations.clusters.getJwks"],
  ["GET", "/v1beta1/{parent}/locations", "container.projects.locations.list"],
  ["GET", "/v1beta1/{parent}/nodePools", "container.projects.locations.clusters.nodePools.list"],
  ["POST", "/v1beta1/{parent}/nodePools", "container.projects.locations.clusters.nodePools.create"],
  ["GET", "/v1beta1/{parent}/operations", "container.projects.locations.operations.list"],
];

/** Path parameter names of a template, e.g. `["projectId", "zone"]`. */
export function pathParameterNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
