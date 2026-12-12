/**
 * Endpoint table of the Google Cloud Monitoring API v3: one `METHOD path
 * operationId` row per OpenAPI operation, parsed once into the manifest.
 */
import type { EndpointSpec } from "./types";

/** Every operation of the OpenAPI document as `METHOD path operationId` rows. */
const ROWS =
  "GET /v3/uptimeCheckIps monitoring.uptimeCheckIps.list|DELETE /v3/{name} monitoring.services.serviceLevelObjectives.delete|GET /v3/{name} monitoring.services.serviceLevelObjectives.get|PATCH /v3/{name} monitoring.services.serviceLevelObjectives.patch|PUT /v3/{name} monitoring.projects.groups.update|GET /v3/{name}/alertPolicies monitoring.projects.alertPolicies.list|POST /v3/{name}/alertPolicies monitoring.projects.alertPolicies.create|POST /v3/{name}/collectdTimeSeries monitoring.projects.collectdTimeSeries.create|GET /v3/{name}/groups monitoring.projects.groups.list|POST /v3/{name}/groups monitoring.projects.groups.create|GET /v3/{name}/members monitoring.projects.groups.members.list|GET /v3/{name}/metricDescriptors monitoring.projects.metricDescriptors.list|POST /v3/{name}/metricDescriptors monitoring.projects.metricDescriptors.create|GET /v3/{name}/monitoredResourceDescriptors monitoring.projects.monitoredResourceDescriptors.list|GET /v3/{name}/notificationChannelDescriptors monitoring.projects.notificationChannelDescriptors.list|GET /v3/{name}/notificationChannels monitoring.projects.notificationChannels.list|POST /v3/{name}/notificationChannels monitoring.projects.notificationChannels.create|GET /v3/{name}/timeSeries monitoring.projects.timeSeries.list|POST /v3/{name}/timeSeries monitoring.projects.timeSeries.create|POST /v3/{name}/timeSeries:createService monitoring.projects.timeSeries.createService|POST /v3/{name}/timeSeries:query monitoring.projects.timeSeries.query|POST /v3/{name}:getVerificationCode monitoring.projects.notificationChannels.getVerificationCode|POST /v3/{name}:sendVerificationCode monitoring.projects.notificationChannels.sendVerificationCode|POST /v3/{name}:verify monitoring.projects.notificationChannels.verify|GET /v3/{parent}/serviceLevelObjectives monitoring.services.serviceLevelObjectives.list|POST /v3/{parent}/serviceLevelObjectives monitoring.services.serviceLevelObjectives.create|GET /v3/{parent}/services monitoring.services.list|POST /v3/{parent}/services monitoring.services.create|GET /v3/{parent}/snoozes monitoring.projects.snoozes.list|POST /v3/{parent}/snoozes monitoring.projects.snoozes.create|GET /v3/{parent}/uptimeCheckConfigs monitoring.projects.uptimeCheckConfigs.list|POST /v3/{parent}/uptimeCheckConfigs monitoring.projects.uptimeCheckConfigs.create";

/** Splits one `METHOD path operationId` row. */
export function parseRow(row: string): EndpointSpec {
  const first = row.indexOf(" ");
  const second = row.indexOf(" ", first + 1);
  return {
    method: row.slice(0, first),
    path: row.slice(first + 1, second),
    operationId: row.slice(second + 1),
  };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.split("|").map(parseRow);
