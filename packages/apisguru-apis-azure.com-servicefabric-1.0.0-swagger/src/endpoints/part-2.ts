import type { EndpointRow } from "./types";

/** Node and deployed-application operations of the Service Fabric API. */
export const PART_2: readonly EndpointRow[] = [
  { method: "GET", path: "/Nodes", operationId: "Nodes_List" },
  { method: "GET", path: "/Nodes/{nodeName}", operationId: "Nodes_Get" },
  { method: "POST", path: "/Nodes/{nodeName}/$/Activate", operationId: "Nodes_Enable" },
  { method: "POST", path: "/Nodes/{nodeName}/$/Deactivate", operationId: "Nodes_Disable" },
  { method: "GET", path: "/Nodes/{nodeName}/$/GetApplications", operationId: "DeployedApplications_List" },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationName}",
    operationId: "DeployedApplications_Get",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationName}/$/GetCodePackages",
    operationId: "DeployedCodePackages_Get",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationName}/$/GetHealth",
    operationId: "DeployedApplicationHealths_Get",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationName}/$/GetReplicas",
    operationId: "DeployedReplicas_Get",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationName}/$/GetServicePackages",
    operationId: "DeployedServicePackages_Get",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationName}/$/GetServicePackages/{serviceManifestName}/$/ReportHealth",
    operationId: "DeployedServicePackageHealths_Send",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationName}/$/GetServicePackages/{servicePackageName}/$/GetHealth",
    operationId: "DeployedServicePackageHealths_Get",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationName}/$/GetServiceTypes",
    operationId: "DeployedServiceTypes_Get",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationName}/$/ReportHealth",
    operationId: "DeployedApplicationHealths_Send",
  },
  { method: "GET", path: "/Nodes/{nodeName}/$/GetHealth", operationId: "NodeHealths_Get" },
  { method: "GET", path: "/Nodes/{nodeName}/$/GetLoadInformation", operationId: "NodeLoadInformations_Get" },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetPartitions/{partitionName}/$/GetReplicas/{replicaId}/$/GetDetail",
    operationId: "DeployedReplicaDetails_Get",
  },
  { method: "POST", path: "/Nodes/{nodeName}/$/RemoveNodeState", operationId: "NodeStates_Remove" },
  { method: "POST", path: "/Nodes/{nodeName}/$/ReportHealth", operationId: "NodeHealths_Send" },
];
