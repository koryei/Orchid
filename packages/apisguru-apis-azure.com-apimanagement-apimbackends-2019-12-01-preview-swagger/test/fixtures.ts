import type { BackendCollection, BackendContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const BACKEND_ID = "proxybackend";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const BACKENDS_TEMPLATE = `${SERVICE_TEMPLATE}/backends`;
export const BACKEND_TEMPLATE = `${BACKENDS_TEMPLATE}/{backendId}`;
export const RECONNECT_TEMPLATE = `${BACKEND_TEMPLATE}/reconnect`;

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const BACKENDS_PATH = `${SERVICE_BASE}/backends`;
export const BACKEND_PATH = `${BACKENDS_PATH}/${BACKEND_ID}`;
export const RECONNECT_PATH = `${BACKEND_PATH}/reconnect`;

export const BACKEND: BackendContract = {
  id: `/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/backends/${BACKEND_ID}`,
  name: BACKEND_ID,
  type: "Microsoft.ApiManagement/service/backends",
  properties: {
    credentials: {
      authorization: { parameter: "opensesma", scheme: "Basic" },
      header: { "x-my-1": ["val1", "val2"] },
      query: { sv: ["xx", "bb", "cc"] },
    },
    description: "description5308",
    protocol: "http",
    proxy: { password: "opensesame", url: "http://192.168.1.1:8080", username: "Contoso\\admin" },
    tls: { validateCertificateChain: false, validateCertificateName: false },
    url: "https://backendname2644/",
  },
};

export const BACKEND_PAGE: BackendCollection = {
  value: [BACKEND],
};

export const NEXT_PAGE: BackendCollection = {
  nextLink: "https://management.azure.com/next-page",
  value: [
    {
      id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/backends/sfbackend",
      name: "sfbackend",
      type: "Microsoft.ApiManagement/service/backends",
      properties: {
        description: "Service Fabric Test App 1",
        properties: {
          serviceFabricCluster: {
            clientCertificatethumbprint: "EBA029198AA3E76EF0D70482626E5BCF148594A6",
            managementEndpoints: ["https://somecluster.com"],
            maxPartitionResolutionRetries: 5,
          },
        },
        protocol: "http",
        url: "fabric:/mytestapp/mytestservice",
      },
    },
  ],
};

export const BASE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const BACKEND_PARAMS = { ...BASE_PARAMS, backendId: BACKEND_ID } as const;
