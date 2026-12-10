import type {
  ApiCollection,
  ApiContract,
  GatewayCertificateAuthorityCollection,
  GatewayCertificateAuthorityContract,
  GatewayCollection,
  GatewayContract,
  GatewayHostnameConfigurationCollection,
  GatewayHostnameConfigurationContract,
  GatewayKeysContract,
  GatewayTokenContract,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;

export const TEMPLATES = {
  gateways: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways",
  gateway:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}",
  listKeys:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/listKeys",
  regenerateKey:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/regenerateKey",
  generateToken:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/generateToken",
  hostnames:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/hostnameConfigurations",
  hostname:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/hostnameConfigurations/{hcId}",
  apis: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/apis",
  api: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/apis/{apiId}",
  authorities:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/certificateAuthorities",
  authority:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/certificateAuthorities/{certificateId}",
} as const;

export const GATEWAY_ID = "gw1";
export const GATEWAY_PATH = `${SERVICE_BASE}/gateways/${GATEWAY_ID}`;
export const HOSTNAME_ID = "hc1";
export const HOSTNAME_PATH = `${GATEWAY_PATH}/hostnameConfigurations/${HOSTNAME_ID}`;
export const API_ID = "echo-api";
export const API_PATH = `${GATEWAY_PATH}/apis/${API_ID}`;
export const CERT_ID = "cert1";
export const AUTHORITY_PATH = `${GATEWAY_PATH}/certificateAuthorities/${CERT_ID}`;

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;

export const GATEWAY: GatewayContract = {
  id: GATEWAY_PATH,
  name: GATEWAY_ID,
  type: "Microsoft.ApiManagement/service/gateways",
  properties: {
    description: "self-hosted gateway",
    locationData: { name: "Seattle", city: "Seattle", countryOrRegion: "USA" },
    provisioningState: "Succeeded",
  },
};

export const GATEWAY_COLLECTION: GatewayCollection = {
  nextLink: "",
  value: [GATEWAY],
};

export const GATEWAY_KEYS: GatewayKeysContract = { primary: "primary-key", secondary: "secondary-key" };

export const GATEWAY_TOKEN: GatewayTokenContract = { value: "shared-access-token" };

export const HOSTNAME_CONFIG: GatewayHostnameConfigurationContract = {
  id: HOSTNAME_PATH,
  name: HOSTNAME_ID,
  type: "Microsoft.ApiManagement/service/gateways/hostnameConfigurations",
  properties: {
    certificateId: "/certificates/cert1",
    hostname: "gateway.contoso.com",
    http2Enabled: true,
    negotiateClientCertificate: false,
    tls10Enabled: false,
    tls11Enabled: false,
  },
};

export const HOSTNAME_COLLECTION: GatewayHostnameConfigurationCollection = {
  nextLink: "",
  value: [HOSTNAME_CONFIG],
};

export const API: ApiContract = {
  id: API_PATH,
  name: API_ID,
  type: "Microsoft.ApiManagement/service/gateways/apis",
  properties: { displayName: "Echo API", path: "echo", apiRevision: "1" },
};

export const API_COLLECTION: ApiCollection = { nextLink: "", value: [API] };

export const AUTHORITY: GatewayCertificateAuthorityContract = {
  id: AUTHORITY_PATH,
  name: CERT_ID,
  type: "Microsoft.ApiManagement/service/gateways/certificateAuthorities",
  properties: { isTrusted: true },
};

export const AUTHORITY_COLLECTION: GatewayCertificateAuthorityCollection = {
  nextLink: "",
  value: [AUTHORITY],
};
