import type { EndpointRow } from "./types";
import { EXTENDED_INFO, MANAGER, STORAGE_CREDENTIAL, STORAGE_CREDENTIALS } from "./prefixes";

/** Manager-level settings, jobs, metrics and storage account credentials. */
export const PART_4: readonly EndpointRow[] = [
  ["GET", `${MANAGER}/encryptionSettings/default`, "Managers_GetEncryptionSettings"],
  ["DELETE", EXTENDED_INFO, "Managers_DeleteExtendedInfo"],
  ["GET", EXTENDED_INFO, "Managers_GetExtendedInfo"],
  ["PATCH", EXTENDED_INFO, "Managers_UpdateExtendedInfo"],
  ["PUT", EXTENDED_INFO, "Managers_CreateExtendedInfo"],
  ["GET", `${MANAGER}/features`, "Managers_ListFeatureSupportStatus"],
  ["GET", `${MANAGER}/jobs`, "Jobs_ListByManager"],
  ["POST", `${MANAGER}/listActivationKey`, "Managers_GetActivationKey"],
  ["POST", `${MANAGER}/listPublicEncryptionKey`, "Managers_GetPublicEncryptionKey"],
  ["GET", `${MANAGER}/metrics`, "Managers_ListMetrics"],
  ["GET", `${MANAGER}/metricsDefinitions`, "Managers_ListMetricDefinition"],
  ["POST", `${MANAGER}/provisionCloudAppliance`, "CloudAppliances_Provision"],
  ["POST", `${MANAGER}/regenerateActivationKey`, "Managers_RegenerateActivationKey"],
  ["GET", STORAGE_CREDENTIALS, "StorageAccountCredentials_ListByManager"],
  ["DELETE", STORAGE_CREDENTIAL, "StorageAccountCredentials_Delete"],
  ["GET", STORAGE_CREDENTIAL, "StorageAccountCredentials_Get"],
  ["PUT", STORAGE_CREDENTIAL, "StorageAccountCredentials_CreateOrUpdate"],
];
