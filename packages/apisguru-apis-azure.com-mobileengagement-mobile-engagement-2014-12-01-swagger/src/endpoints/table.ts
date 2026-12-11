/**
 * Table of every operation in the Mobile Engagement OpenAPI document.
 *
 * Each row is `[method, path, operationId]`. Paths are composed from shared
 * prefixes so the table stays small and the generated SDK bundle stays tiny.
 */

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.MobileEngagement";
const RESOURCE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MobileEngagement";
const COLLECTION = `${RESOURCE}/appcollections/{appCollection}`;
const APP = `${COLLECTION}/apps/{appName}`;

/** A single OpenAPI operation: method, templated path and operation id. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** 100% of the `(METHOD, path)` pairs defined by the specification. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ["GET", `${SUB}/appCollections`, "AppCollections_List"],
  ["POST", `${SUB}/checkAppCollectionNameAvailability`, "AppCollections_CheckNameAvailability"],
  ["GET", `${SUB}/supportedPlatforms`, "SupportedPlatforms_List"],
  ["GET", `${COLLECTION}/apps`, "Apps_List"],
  ["GET", `${APP}/campaigns/{kind}`, "Campaigns_List"],
  ["POST", `${APP}/campaigns/{kind}`, "Campaigns_Create"],
  ["POST", `${APP}/campaigns/{kind}/test`, "Campaigns_TestNew"],
  ["DELETE", `${APP}/campaigns/{kind}/{id}`, "Campaigns_Delete"],
  ["GET", `${APP}/campaigns/{kind}/{id}`, "Campaigns_Get"],
  ["PUT", `${APP}/campaigns/{kind}/{id}`, "Campaigns_Update"],
  ["POST", `${APP}/campaigns/{kind}/{id}/activate`, "Campaigns_Activate"],
  ["POST", `${APP}/campaigns/{kind}/{id}/finish`, "Campaigns_Finish"],
  ["POST", `${APP}/campaigns/{kind}/{id}/push`, "Campaigns_Push"],
  ["GET", `${APP}/campaigns/{kind}/{id}/statistics`, "Campaigns_GetStatistics"],
  ["POST", `${APP}/campaigns/{kind}/{id}/suspend`, "Campaigns_Suspend"],
  ["POST", `${APP}/campaigns/{kind}/{id}/test`, "Campaigns_TestSaved"],
  ["GET", `${APP}/campaignsByName/{kind}/{name}`, "Campaigns_GetByName"],
  ["GET", `${APP}/devices`, "Devices_List"],
  ["GET", `${APP}/devices/exportTasks`, "ExportTasks_List"],
  ["POST", `${APP}/devices/exportTasks/activities`, "ExportTasks_CreateActivitiesTask"],
  ["POST", `${APP}/devices/exportTasks/crashes`, "ExportTasks_CreateCrashesTask"],
  ["POST", `${APP}/devices/exportTasks/errors`, "ExportTasks_CreateErrorsTask"],
  ["POST", `${APP}/devices/exportTasks/events`, "ExportTasks_CreateEventsTask"],
  ["POST", `${APP}/devices/exportTasks/feedbackByCampaign`, "ExportTasks_CreateFeedbackTaskByCampaign"],
  ["POST", `${APP}/devices/exportTasks/feedbackByDate`, "ExportTasks_CreateFeedbackTaskByDateRange"],
  ["POST", `${APP}/devices/exportTasks/jobs`, "ExportTasks_CreateJobsTask"],
  ["POST", `${APP}/devices/exportTasks/sessions`, "ExportTasks_CreateSessionsTask"],
  ["POST", `${APP}/devices/exportTasks/tags`, "ExportTasks_CreateTagsTask"],
  ["POST", `${APP}/devices/exportTasks/tokens`, "ExportTasks_CreateTokensTask"],
  ["GET", `${APP}/devices/exportTasks/{id}`, "ExportTasks_Get"],
  ["GET", `${APP}/devices/importTasks`, "ImportTasks_List"],
  ["POST", `${APP}/devices/importTasks`, "ImportTasks_Create"],
  ["GET", `${APP}/devices/importTasks/{id}`, "ImportTasks_Get"],
  ["POST", `${APP}/devices/tag`, "Devices_TagByDeviceId"],
  ["GET", `${APP}/devices/{deviceId}`, "Devices_GetByDeviceId"],
  ["POST", `${APP}/users/tag`, "Devices_TagByUserId"],
  ["GET", `${APP}/users/{userId}`, "Devices_GetByUserId"],
];
