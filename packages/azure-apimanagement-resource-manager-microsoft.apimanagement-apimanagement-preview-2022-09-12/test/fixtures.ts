import type { ConnectivityCheckRequest, ConnectivityCheckResponse } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;

export const TEMPLATES = {
  connectivityCheck:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck",
} as const;

export const CONNECTIVITY_CHECK_PATH = `${SERVICE_BASE}/connectivityCheck`;

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;

export const CHECK_REQUEST: ConnectivityCheckRequest = {
  source: { region: "West US", instance: 0 },
  destination: { address: "example.com", port: 443 },
  protocol: "HTTPS",
  protocolConfiguration: {
    HTTPConfiguration: {
      method: "GET",
      headers: { "User-Agent": "orchid-connectivity-check" },
      validStatusCodes: [200, 204],
    },
  },
  preferredIPVersion: "IPv4",
};

export const CHECK_RESPONSE: ConnectivityCheckResponse = {
  hops: [
    {
      type: "Source",
      id: "hop-1",
      address: "10.0.0.4",
      nextHopIds: ["hop-2"],
      issues: [],
    },
    {
      type: "Destination",
      id: "hop-2",
      address: "93.184.216.34",
      nextHopIds: [],
      issues: [
        {
          origin: "Local",
          severity: "Warning",
          type: "Latency",
          context: [{ key: "latency", value: "120ms" }],
        },
      ],
    },
  ],
  connectionStatus: "Connected",
  avgLatencyInMs: 42,
  minLatencyInMs: 31,
  maxLatencyInMs: 58,
  probesSent: 4,
  probesFailed: 0,
};
