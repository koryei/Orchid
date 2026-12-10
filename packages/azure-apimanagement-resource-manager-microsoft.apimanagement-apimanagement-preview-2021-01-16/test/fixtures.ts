import type { BackendCollection, BackendContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;

export const TEMPLATES = {
  backends:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends",
  backend:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
  reconnect:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}/reconnect",
} as const;

export const BACKEND_PATH = `${SERVICE_BASE}/backends/backend-1`;

export const BACKEND: BackendContract = {
  id: BACKEND_PATH,
  name: "backend-1",
  type: "Microsoft.ApiManagement/service/backends",
  properties: {
    title: "Orders backend",
    description: "Upstream orders service",
    protocol: "http",
    url: "https://orders.example.test",
    credentials: { header: { "x-api-key": ["secret"] }, authorization: { scheme: "Basic", parameter: "abc" } },
    proxy: { url: "http://proxy.example.test:8080" },
    tls: { validateCertificateChain: false, validateCertificateName: false },
  },
};

export const BACKEND_COLLECTION: BackendCollection = {
  nextLink: "",
  value: [BACKEND],
};

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;
