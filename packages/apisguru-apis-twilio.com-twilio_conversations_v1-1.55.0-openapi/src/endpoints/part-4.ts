import type { EndpointRow } from "./row";

/** Services and the service-scoped resources: bindings, configuration, notifications, webhooks. */
export const SERVICE_ROWS: readonly EndpointRow[] = [
  ["GET", "/v1/Services", "ListService"],
  ["POST", "/v1/Services", "CreateService"],
  ["DELETE", "/v1/Services/{Sid}", "DeleteService"],
  ["GET", "/v1/Services/{Sid}", "FetchService"],
  ["GET", "/v1/Services/{ChatServiceSid}/Bindings", "ListServiceBinding"],
  ["DELETE", "/v1/Services/{ChatServiceSid}/Bindings/{Sid}", "DeleteServiceBinding"],
  ["GET", "/v1/Services/{ChatServiceSid}/Bindings/{Sid}", "FetchServiceBinding"],
  ["GET", "/v1/Services/{ChatServiceSid}/Configuration", "FetchServiceConfiguration"],
  ["POST", "/v1/Services/{ChatServiceSid}/Configuration", "UpdateServiceConfiguration"],
  ["GET", "/v1/Services/{ChatServiceSid}/Configuration/Notifications", "FetchServiceNotification"],
  ["POST", "/v1/Services/{ChatServiceSid}/Configuration/Notifications", "UpdateServiceNotification"],
  ["GET", "/v1/Services/{ChatServiceSid}/Configuration/Webhooks", "FetchServiceWebhookConfiguration"],
  ["POST", "/v1/Services/{ChatServiceSid}/Configuration/Webhooks", "UpdateServiceWebhookConfiguration"],
];
