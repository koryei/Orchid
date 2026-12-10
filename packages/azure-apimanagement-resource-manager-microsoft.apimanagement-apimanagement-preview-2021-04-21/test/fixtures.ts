import type { BackendCollection, BackendContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const BACKEND_ID = "orchid-backend";
export const ETAG = "\"AAAAAAAABBBBBBBB\"";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const BACKENDS_TEMPLATE = `${SERVICE_TEMPLATE}/backends`;
export const BACKEND_TEMPLATE = `${BACKENDS_TEMPLATE}/{backendId}`;
export const RECONNECT_TEMPLATE = `${BACKEND_TEMPLATE}/reconnect`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const BACKENDS_PATH = `${SERVICE_PATH}/backends`;
export const BACKEND_PATH = `${BACKENDS_PATH}/${BACKEND_ID}`;

export const BACKEND: BackendContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/backends/${BACKEND_ID}`,
  type: "Microsoft.ApiManagement/service/backends",
  name: BACKEND_ID,
  title: "Orchid backend",
  description: "Upstream service used by the Orchid test suite",
  url: "https://backend.orchid.example",
  protocol: "http",
  proxy: { url: "http://proxy.orchid.example:8888", username: "proxy-user" },
  tls: { validateCertificateChain: true, validateCertificateName: true },
  credentials: { header: { "x-orchid": ["one", "two"] } },
};

export const BACKENDS: BackendCollection = {
  value: [BACKEND],
  nextLink: "https://management.azure.com/next-page",
};

export const BACKEND_UPDATE_BODY = {
  title: "Orchid backend v2",
  url: "https://backend-v2.orchid.example",
} as const;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const BACKEND_PARAMS = { ...SERVICE_PARAMS, backendId: BACKEND_ID } as const;
