import type { ConnectivityCheckResponse } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const CONNECTIVITY_TEMPLATE = `${SERVICE_TEMPLATE}/connectivityCheck`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const CONNECTIVITY_PATH = `${SERVICE_PATH}/connectivityCheck`;

export const CHECK_BODY = {
  source: { address: "10.0.0.4", port: 8080 },
  destination: { address: "example.com", port: 443 },
  protocol: "HTTPS",
  preferredIPVersion: "IPv4",
} as const;

export const CHECK_RESPONSE: ConnectivityCheckResponse = {
  connectionStatus: "connected",
  hops: [
    { address: "10.0.0.1", latencyInMs: 2, type: "source" },
    { address: "203.0.113.9", latencyInMs: 18, type: "destination" },
  ],
  minLatencyInMs: 1,
  maxLatencyInMs: 24,
  avgLatencyInMs: 9,
  probesSent: 5,
  probesFailed: 0,
};
