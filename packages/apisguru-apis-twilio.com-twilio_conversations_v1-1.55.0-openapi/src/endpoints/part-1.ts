import type { EndpointRow } from "./row";

/** Global configuration, address configurations and configuration webhooks. */
export const CONFIGURATION_ROWS: readonly EndpointRow[] = [
  ["GET", "/v1/Configuration", "FetchConfiguration"],
  ["POST", "/v1/Configuration", "UpdateConfiguration"],
  ["GET", "/v1/Configuration/Addresses", "ListConfigurationAddress"],
  ["POST", "/v1/Configuration/Addresses", "CreateConfigurationAddress"],
  ["DELETE", "/v1/Configuration/Addresses/{Sid}", "DeleteConfigurationAddress"],
  ["GET", "/v1/Configuration/Addresses/{Sid}", "FetchConfigurationAddress"],
  ["POST", "/v1/Configuration/Addresses/{Sid}", "UpdateConfigurationAddress"],
  ["GET", "/v1/Configuration/Webhooks", "FetchConfigurationWebhook"],
  ["POST", "/v1/Configuration/Webhooks", "UpdateConfigurationWebhook"],
];
