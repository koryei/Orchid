/**
 * Endpoint manifest for the Twilio Super SIM API: one row per OpenAPI
 * operation, `<METHOD> <path> <operationId>`.
 */
import type { EndpointSpec } from "./names";

/** `METHOD path operationId` rows covering the whole OpenAPI document. */
const TABLE = `
GET /v1/ESimProfiles ListEsimProfile
POST /v1/ESimProfiles CreateEsimProfile
GET /v1/ESimProfiles/{Sid} FetchEsimProfile
GET /v1/Fleets ListFleet
POST /v1/Fleets CreateFleet
GET /v1/Fleets/{Sid} FetchFleet
POST /v1/Fleets/{Sid} UpdateFleet
GET /v1/IpCommands ListIpCommand
POST /v1/IpCommands CreateIpCommand
GET /v1/IpCommands/{Sid} FetchIpCommand
GET /v1/NetworkAccessProfiles ListNetworkAccessProfile
POST /v1/NetworkAccessProfiles CreateNetworkAccessProfile
GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks ListNetworkAccessProfileNetwork
POST /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks CreateNetworkAccessProfileNetwork
DELETE /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid} DeleteNetworkAccessProfileNetwork
GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid} FetchNetworkAccessProfileNetwork
GET /v1/NetworkAccessProfiles/{Sid} FetchNetworkAccessProfile
POST /v1/NetworkAccessProfiles/{Sid} UpdateNetworkAccessProfile
GET /v1/Networks ListNetwork
GET /v1/Networks/{Sid} FetchNetwork
GET /v1/SettingsUpdates ListSettingsUpdate
GET /v1/Sims ListSim
POST /v1/Sims CreateSim
GET /v1/Sims/{Sid} FetchSim
POST /v1/Sims/{Sid} UpdateSim
GET /v1/Sims/{SimSid}/BillingPeriods ListBillingPeriod
GET /v1/Sims/{SimSid}/IpAddresses ListSimIpAddress
GET /v1/SmsCommands ListSmsCommand
POST /v1/SmsCommands CreateSmsCommand
GET /v1/SmsCommands/{Sid} FetchSmsCommand
GET /v1/UsageRecords ListUsageRecord
`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.trim()
  .split("\n")
  .map((row) => row.split(" "))
  .map(([method = "", path = "", operationId = ""]) => ({ method, path, operationId }));
