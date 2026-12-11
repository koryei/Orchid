import type { EndpointRow } from "./types";
import { ACCESS_CONTROL_RECORDS, ACCESS_CONTROL_RECORD, BANDWIDTH_SETTINGS, BANDWIDTH_SETTING, MANAGER, MANAGERS, SUB } from "./prefixes";

/** Operations, managers, access control records, bandwidth settings and alerts. */
export const PART_1: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.StorSimple/operations", "Operations_List"],
  ["GET", `${SUB}/providers/Microsoft.StorSimple/managers`, "Managers_List"],
  ["GET", MANAGERS, "Managers_ListByResourceGroup"],
  ["DELETE", MANAGER, "Managers_Delete"],
  ["GET", MANAGER, "Managers_Get"],
  ["PATCH", MANAGER, "Managers_Update"],
  ["PUT", MANAGER, "Managers_CreateOrUpdate"],
  ["GET", ACCESS_CONTROL_RECORDS, "AccessControlRecords_ListByManager"],
  ["DELETE", ACCESS_CONTROL_RECORD, "AccessControlRecords_Delete"],
  ["GET", ACCESS_CONTROL_RECORD, "AccessControlRecords_Get"],
  ["PUT", ACCESS_CONTROL_RECORD, "AccessControlRecords_CreateOrUpdate"],
  ["GET", `${MANAGER}/alerts`, "Alerts_ListByManager"],
  ["GET", BANDWIDTH_SETTINGS, "BandwidthSettings_ListByManager"],
  ["DELETE", BANDWIDTH_SETTING, "BandwidthSettings_Delete"],
  ["GET", BANDWIDTH_SETTING, "BandwidthSettings_Get"],
  ["PUT", BANDWIDTH_SETTING, "BandwidthSettings_CreateOrUpdate"],
  ["POST", `${MANAGER}/clearAlerts`, "Alerts_Clear"],
  ["GET", `${MANAGER}/cloudApplianceConfigurations`, "CloudAppliances_ListSupportedConfigurations"],
  ["POST", `${MANAGER}/configureDevice`, "Devices_Configure"],
  ["GET", `${MANAGER}/devices`, "Devices_ListByManager"],
];
