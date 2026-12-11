/**
 * Shared constants for the table-driven endpoint catalog.
 *
 * Every operation of the Azure Site Recovery (2016-08-10) specification lives
 * under one ARM resource prefix, so the catalog only stores the suffix that
 * follows {@link BASE_PATH} together with its HTTP method and operationId.
 */

/** ARM prefix shared by every operation in the specification. */
export const BASE_PATH =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices";

/** Recovery Services vault segment used by almost every operation. */
export const V = "vaults/{resourceName}";

/** Fabric resource segment. */
export const F = `${V}/replicationFabrics/{fabricName}`;

/** Protection container resource segment. */
export const C = `${F}/replicationProtectionContainers/{protectionContainerName}`;

/** Replication protected item resource segment. */
export const PI = `${C}/replicationProtectedItems/{replicatedProtectedItemName}`;

/** Network resource segment. */
export const N = `${F}/replicationNetworks/{networkName}`;

/** Storage classification resource segment. */
export const S = `${F}/replicationStorageClassifications/{storageClassificationName}`;

/** Recovery services provider resource segment. */
export const R = `${F}/replicationRecoveryServicesProviders/{providerName}`;

/** vCenter resource segment. */
export const VC = `${F}/replicationvCenters/{vCenterName}`;

/** Replication policy resource segment. */
export const P = `${V}/replicationPolicies/{policyName}`;

/** Recovery plan resource segment. */
export const RP = `${V}/replicationRecoveryPlans/{recoveryPlanName}`;

/** Replication job resource segment. */
export const J = `${V}/replicationJobs/{jobName}`;

/** Query parameter every ARM call accepts. */
export const API_VERSION = "2016-08-10";

/** One row of the catalog: `[METHOD, path suffix after BASE_PATH, operationId]`. */
export type Row = readonly [method: string, suffix: string, operationId: string];

/** Prefix a catalog suffix with the shared ARM resource prefix. */
export function fullPath(suffix: string): string {
  return `${BASE_PATH}/${suffix}`;
}
