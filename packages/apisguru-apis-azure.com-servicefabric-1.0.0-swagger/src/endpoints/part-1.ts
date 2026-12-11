import type { EndpointRow } from "./types";

/** Cluster, application-type and application operations of the Service Fabric API. */
export const PART_1: readonly EndpointRow[] = [
  { method: "GET", path: "/$/GetClusterHealth", operationId: "ClusterHealths_Get" },
  { method: "GET", path: "/$/GetClusterManifest", operationId: "ClusterManifests_Get" },
  { method: "GET", path: "/$/GetLoadInformation", operationId: "ClusterLoadInformations_Get" },
  { method: "GET", path: "/$/GetUpgradeProgress", operationId: "UpgradeProgresses_Get" },
  { method: "POST", path: "/$/MoveToNextUpgradeDomain", operationId: "ClusterUpgrades_Resume" },
  { method: "POST", path: "/$/Provision", operationId: "ClusterPackages_Register" },
  { method: "POST", path: "/$/ReportClusterHealth", operationId: "ClusterHealths_Send" },
  { method: "POST", path: "/$/RollbackUpgrade", operationId: "ClusterUpgrades_Rollback" },
  { method: "POST", path: "/$/Unprovision", operationId: "ClusterPackages_Unregister" },
  { method: "POST", path: "/$/UpdateUpgrade", operationId: "ClusterUpgrades_Update" },
  { method: "POST", path: "/$/Upgrade", operationId: "ClusterUpgrades_Start" },
  { method: "GET", path: "/ApplicationTypes", operationId: "ApplicationTypes_List" },
  { method: "POST", path: "/ApplicationTypes/$/Provision", operationId: "ApplicationTypes_Register" },
  { method: "GET", path: "/ApplicationTypes/{applicationTypeName}", operationId: "ApplicationTypes_Get" },
  {
    method: "GET",
    path: "/ApplicationTypes/{applicationTypeName}/$/GetApplicationManifest",
    operationId: "ApplicationManifests_Get",
  },
  {
    method: "GET",
    path: "/ApplicationTypes/{applicationTypeName}/$/GetServiceManifest",
    operationId: "ServiceManifests_Get",
  },
  {
    method: "GET",
    path: "/ApplicationTypes/{applicationTypeName}/$/GetServiceTypes",
    operationId: "ServiceTypes_Get",
  },
  {
    method: "POST",
    path: "/ApplicationTypes/{applicationTypeName}/$/Unprovision",
    operationId: "ApplicationTypes_Unregister",
  },
  { method: "GET", path: "/Applications", operationId: "Applications_List" },
  { method: "POST", path: "/Applications/$/Create", operationId: "Applications_Create" },
  { method: "GET", path: "/Applications/{applicationName}", operationId: "Applications_Get" },
  { method: "POST", path: "/Applications/{applicationName}/$/Delete", operationId: "Applications_Remove" },
  { method: "GET", path: "/Applications/{applicationName}/$/GetHealth", operationId: "ApplicationHealths_Get" },
  {
    method: "POST",
    path: "/Applications/{applicationName}/$/GetServiceGroups/$/CreateServiceGroupFromTemplate",
    operationId: "ServiceGroupFromTemplates_Create",
  },
  {
    method: "POST",
    path: "/Applications/{applicationName}/$/GetServiceGroups/{serviceName}/$/Delete",
    operationId: "ServiceGroups_Remove",
  },
  { method: "GET", path: "/Applications/{applicationName}/$/GetServices", operationId: "Services_List" },
  {
    method: "POST",
    path: "/Applications/{applicationName}/$/GetServices/$/Create",
    operationId: "Services_Create",
  },
  {
    method: "POST",
    path: "/Applications/{applicationName}/$/GetServices/$/CreateFromTemplate",
    operationId: "ServiceFromTemplates_Create",
  },
  {
    method: "POST",
    path: "/Applications/{applicationName}/$/GetServices/$/CreateServiceGroup",
    operationId: "ServiceGroups_Create",
  },
  {
    method: "GET",
    path: "/Applications/{applicationName}/$/GetServices/{serviceName}",
    operationId: "Services_Get",
  },
  {
    method: "GET",
    path: "/Applications/{applicationName}/$/GetServices/{serviceName}/$/GetServiceGroupDescription",
    operationId: "ServiceGroupDescriptions_Get",
  },
  {
    method: "GET",
    path: "/Applications/{applicationName}/$/GetServices/{serviceName}/$/GetServiceGroupMembers",
    operationId: "ServiceGroupMembers_Get",
  },
  {
    method: "POST",
    path: "/Applications/{applicationName}/$/GetServices/{serviceName}/$/UpdateServiceGroup",
    operationId: "ServiceGroups_Update",
  },
  {
    method: "GET",
    path: "/Applications/{applicationName}/$/GetUpgradeProgress",
    operationId: "ApplicationUpgrades_Get",
  },
  {
    method: "POST",
    path: "/Applications/{applicationName}/$/MoveNextUpgradeDomain",
    operationId: "ApplicationUpgrades_Resume",
  },
  { method: "POST", path: "/Applications/{applicationName}/$/ReportHealth", operationId: "ApplicationHealths_Send" },
  {
    method: "POST",
    path: "/Applications/{applicationName}/$/RollbackUpgrade",
    operationId: "ApplicationUpgradeRollbacks_Start",
  },
  { method: "POST", path: "/Applications/{applicationName}/$/UpdateUpgrade", operationId: "ApplicationUpgrades_Update" },
  { method: "POST", path: "/Applications/{applicationName}/$/Upgrade", operationId: "ApplicationUpgrades_Start" },
];
