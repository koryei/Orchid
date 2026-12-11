import type { EndpointRow } from "./types";
import { BACKUP_POLICIES, BACKUP_POLICY, DEVICE, DEVICES, SCHEDULE, SCHEDULES } from "./prefixes";

/** Devices, device settings, backup policies and backup schedules. */
export const PART_2: readonly EndpointRow[] = [
  ["DELETE", DEVICE, "Devices_Delete"],
  ["GET", DEVICE, "Devices_Get"],
  ["PATCH", DEVICE, "Devices_Update"],
  ["GET", `${DEVICE}/alertSettings/default`, "DeviceSettings_GetAlertSettings"],
  ["PUT", `${DEVICE}/alertSettings/default`, "DeviceSettings_CreateOrUpdateAlertSettings"],
  ["POST", `${DEVICE}/authorizeForServiceEncryptionKeyRollover`, "Devices_AuthorizeForServiceEncryptionKeyRollover"],
  ["GET", BACKUP_POLICIES, "BackupPolicies_ListByDevice"],
  ["DELETE", BACKUP_POLICY, "BackupPolicies_Delete"],
  ["GET", BACKUP_POLICY, "BackupPolicies_Get"],
  ["PUT", BACKUP_POLICY, "BackupPolicies_CreateOrUpdate"],
  ["POST", `${BACKUP_POLICY}/backup`, "BackupPolicies_BackupNow"],
  ["GET", SCHEDULES, "BackupSchedules_ListByBackupPolicy"],
  ["DELETE", SCHEDULE, "BackupSchedules_Delete"],
  ["GET", SCHEDULE, "BackupSchedules_Get"],
  ["PUT", SCHEDULE, "BackupSchedules_CreateOrUpdate"],
  ["GET", `${DEVICE}/backups`, "Backups_ListByDevice"],
  ["POST", `${DEVICE}/deactivate`, "Devices_Deactivate"],
  ["GET", `${DEVICE}/hardwareComponentGroups`, "HardwareComponentGroups_ListByDevice"],
  ["POST", `${DEVICE}/installUpdates`, "Devices_InstallUpdates"],
  ["GET", `${DEVICE}/jobs`, "Jobs_ListByDevice"],
  ["GET", `${DEVICE}/jobs/{jobName}`, "Jobs_Get"],
  ["POST", `${DEVICE}/jobs/{jobName}/cancel`, "Jobs_Cancel"],
  ["POST", `${DEVICE}/listFailoverSets`, "Devices_ListFailoverSets"],
  ["POST", `${DEVICES}/{sourceDeviceName}/failover`, "Devices_Failover"],
  ["POST", `${DEVICES}/{sourceDeviceName}/listFailoverTargets`, "Devices_ListFailoverTargets"],
];
