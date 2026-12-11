import { F, J, P, RP, S, V, VC } from "./base";
import type { Row } from "./base";

/**
 * Catalog rows 62-102 of the Azure Site Recovery 2016-08-10 specification.
 * Each row is `[METHOD, path suffix after BASE_PATH, operationId]`.
 */
export const PART_2: readonly Row[] = [
  [
    "GET",
    `${S}/replicationStorageClassificationMappings`,
    "ReplicationStorageClassificationMappings_ListByReplicationStorageClassifications",
  ],
  [
    "DELETE",
    `${S}/replicationStorageClassificationMappings/{storageClassificationMappingName}`,
    "ReplicationStorageClassificationMappings_Delete",
  ],
  [
    "GET",
    `${S}/replicationStorageClassificationMappings/{storageClassificationMappingName}`,
    "ReplicationStorageClassificationMappings_Get",
  ],
  [
    "PUT",
    `${S}/replicationStorageClassificationMappings/{storageClassificationMappingName}`,
    "ReplicationStorageClassificationMappings_Create",
  ],
  ["GET", `${F}/replicationvCenters`, "ReplicationvCenters_ListByReplicationFabrics"],
  ["DELETE", VC, "ReplicationvCenters_Delete"],
  ["GET", VC, "ReplicationvCenters_Get"],
  ["PATCH", VC, "ReplicationvCenters_Update"],
  ["PUT", VC, "ReplicationvCenters_Create"],
  ["GET", `${V}/replicationJobs`, "ReplicationJobs_List"],
  ["POST", `${V}/replicationJobs/export`, "ReplicationJobs_Export"],
  ["GET", J, "ReplicationJobs_Get"],
  ["POST", `${J}/cancel`, "ReplicationJobs_Cancel"],
  ["POST", `${J}/restart`, "ReplicationJobs_Restart"],
  ["POST", `${J}/resume`, "ReplicationJobs_Resume"],
  ["GET", `${V}/replicationNetworkMappings`, "ReplicationNetworkMappings_List"],
  ["GET", `${V}/replicationNetworks`, "ReplicationNetworks_List"],
  ["GET", `${V}/replicationPolicies`, "ReplicationPolicies_List"],
  ["DELETE", P, "ReplicationPolicies_Delete"],
  ["GET", P, "ReplicationPolicies_Get"],
  ["PATCH", P, "ReplicationPolicies_Update"],
  ["PUT", P, "ReplicationPolicies_Create"],
  ["GET", `${V}/replicationProtectedItems`, "ReplicationProtectedItems_List"],
  ["GET", `${V}/replicationProtectionContainerMappings`, "ReplicationProtectionContainerMappings_List"],
  ["GET", `${V}/replicationProtectionContainers`, "ReplicationProtectionContainers_List"],
  ["GET", `${V}/replicationRecoveryPlans`, "ReplicationRecoveryPlans_List"],
  ["DELETE", RP, "ReplicationRecoveryPlans_Delete"],
  ["GET", RP, "ReplicationRecoveryPlans_Get"],
  ["PATCH", RP, "ReplicationRecoveryPlans_Update"],
  ["PUT", RP, "ReplicationRecoveryPlans_Create"],
  ["POST", `${RP}/failoverCommit`, "ReplicationRecoveryPlans_FailoverCommit"],
  ["POST", `${RP}/plannedFailover`, "ReplicationRecoveryPlans_PlannedFailover"],
  ["POST", `${RP}/reProtect`, "ReplicationRecoveryPlans_Reprotect"],
  ["POST", `${RP}/testFailover`, "ReplicationRecoveryPlans_TestFailover"],
  ["POST", `${RP}/testFailoverCleanup`, "ReplicationRecoveryPlans_TestFailoverCleanup"],
  ["POST", `${RP}/unplannedFailover`, "ReplicationRecoveryPlans_UnplannedFailover"],
  ["GET", `${V}/replicationRecoveryServicesProviders`, "ReplicationRecoveryServicesProviders_List"],
  ["GET", `${V}/replicationStorageClassificationMappings`, "ReplicationStorageClassificationMappings_List"],
  ["GET", `${V}/replicationStorageClassifications`, "ReplicationStorageClassifications_List"],
  ["GET", `${V}/replicationVaultHealth`, "ReplicationVaultHealth_Get"],
  ["GET", `${V}/replicationvCenters`, "ReplicationvCenters_List"],
];
