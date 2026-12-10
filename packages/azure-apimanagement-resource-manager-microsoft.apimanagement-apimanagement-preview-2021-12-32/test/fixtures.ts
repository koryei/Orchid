import type {
  ApiCollection,
  GatewayCertificateAuthorityCollection,
  GatewayCollection,
  GatewayHostnameConfigurationCollection,
  GatewayKeysContract,
  GatewayTokenContract,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const GATEWAY_ID = "gw-1";
export const HC_ID = "hc-1";
export const API_ID = "api-1";
export const CERTIFICATE_ID = "cert-1";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const GATEWAY_TEMPLATE = `${SERVICE_TEMPLATE}/gateways/{gatewayId}`;
export const HOSTNAME_TEMPLATE = `${GATEWAY_TEMPLATE}/hostnameConfigurations/{hcId}`;
export const API_TEMPLATE = `${GATEWAY_TEMPLATE}/apis/{apiId}`;
export const CERTIFICATE_TEMPLATE = `${GATEWAY_TEMPLATE}/certificateAuthorities/{certificateId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const GATEWAY_PATH = `${SERVICE_PATH}/gateways/${GATEWAY_ID}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const GATEWAY_PARAMS = { ...SERVICE_PARAMS, gatewayId: GATEWAY_ID } as const;

export const GATEWAYS: GatewayCollection = {
  value: [
    {
      id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/gateways/${GATEWAY_ID}`,
      name: GATEWAY_ID,
      type: "Microsoft.ApiManagement/service/gateways",
      properties: {
        description: "Orchid edge gateway",
        locationData: { name: "West US", city: "San Francisco", countryOrRegion: "US" },
      },
    },
  ],
  count: 1,
};

export const GATEWAY_KEYS: GatewayKeysContract = { primary: "primary-key", secondary: "secondary-key" };

export const TOKEN: GatewayTokenContract = { value: "shared-access-token" };

export const HOSTNAME_CONFIGURATIONS: GatewayHostnameConfigurationCollection = {
  value: [
    {
      name: HC_ID,
      properties: { hostname: "gateway.example.test", negotiateClientCertificate: true, http2Enabled: true },
    },
  ],
};

export const GATEWAY_APIS: ApiCollection = {
  value: [{ name: API_ID, properties: { displayName: "Echo API", path: "echo", apiRevision: "1" } }],
  count: 1,
};

export const CERTIFICATE_AUTHORITIES: GatewayCertificateAuthorityCollection = {
  value: [{ name: CERTIFICATE_ID, properties: { isTrusted: true } }],
};
