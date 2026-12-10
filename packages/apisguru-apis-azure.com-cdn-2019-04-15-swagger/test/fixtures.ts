import type {
  CustomDomain,
  CustomDomainListResult,
  EdgenodeResult,
  Endpoint,
  EndpointListResult,
  OperationsListResult,
  Origin,
  OriginListResult,
  Profile,
  ProfileListResult,
  ResourceUsageListResult,
  SsoUri,
  SupportedOptimizationTypesListResult,
  ValidateCustomDomainOutput,
  ValidateProbeOutput,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const PROFILE_NAME = "orchid-profile";
export const ENDPOINT_NAME = "orchid-endpoint";
export const CUSTOM_DOMAIN_NAME = "www-orchid-net";
export const ORIGIN_NAME = "orchid-origin";

export const SUB_TEMPLATE = "/subscriptions/{subscriptionId}";
export const PROFILES_TEMPLATE = `${SUB_TEMPLATE}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles`;
export const PROFILE_TEMPLATE = `${PROFILES_TEMPLATE}/{profileName}`;
export const ENDPOINTS_TEMPLATE = `${PROFILE_TEMPLATE}/endpoints`;
export const ENDPOINT_TEMPLATE = `${ENDPOINTS_TEMPLATE}/{endpointName}`;
export const CUSTOM_DOMAINS_TEMPLATE = `${ENDPOINT_TEMPLATE}/customDomains`;
export const CUSTOM_DOMAIN_TEMPLATE = `${CUSTOM_DOMAINS_TEMPLATE}/{customDomainName}`;
export const ORIGINS_TEMPLATE = `${ENDPOINT_TEMPLATE}/origins`;
export const ORIGIN_TEMPLATE = `${ORIGINS_TEMPLATE}/{originName}`;

export const SUB_PATH = `/subscriptions/${SUB_ID}`;
export const PROFILES_PATH = `${SUB_PATH}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Cdn/profiles`;
export const PROFILE_PATH = `${PROFILES_PATH}/${PROFILE_NAME}`;
export const ENDPOINTS_PATH = `${PROFILE_PATH}/endpoints`;
export const ENDPOINT_PATH = `${ENDPOINTS_PATH}/${ENDPOINT_NAME}`;
export const CUSTOM_DOMAINS_PATH = `${ENDPOINT_PATH}/customDomains`;
export const CUSTOM_DOMAIN_PATH = `${CUSTOM_DOMAINS_PATH}/${CUSTOM_DOMAIN_NAME}`;
export const ORIGINS_PATH = `${ENDPOINT_PATH}/origins`;
export const ORIGIN_PATH = `${ORIGINS_PATH}/${ORIGIN_NAME}`;

export const SUB_PARAMS = { subscriptionId: SUB_ID } as const;
export const GROUP_PARAMS = { ...SUB_PARAMS, resourceGroupName: RESOURCE_GROUP } as const;
export const PROFILE_PARAMS = { ...GROUP_PARAMS, profileName: PROFILE_NAME } as const;
export const ENDPOINT_PARAMS = { ...PROFILE_PARAMS, endpointName: ENDPOINT_NAME } as const;
export const CUSTOM_DOMAIN_PARAMS = { ...ENDPOINT_PARAMS, customDomainName: CUSTOM_DOMAIN_NAME } as const;
export const ORIGIN_PARAMS = { ...ENDPOINT_PARAMS, originName: ORIGIN_NAME } as const;

export const PROFILE: Profile = {
  id: PROFILE_PATH,
  name: PROFILE_NAME,
  type: "Microsoft.Cdn/profiles",
  location: "WestCentralUs",
  tags: {},
  sku: { name: "Standard_Verizon" },
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
};

export const PROFILE_LIST: ProfileListResult = { value: [PROFILE] };

export const ENDPOINT: Endpoint = {
  id: ENDPOINT_PATH,
  name: ENDPOINT_NAME,
  type: "Microsoft.Cdn/profiles/endpoints",
  location: "CentralUs",
  tags: {},
  properties: {
    hostName: `${ENDPOINT_NAME}.azureedge.net`,
    isHttpAllowed: true,
    isHttpsAllowed: true,
    queryStringCachingBehavior: "NotSet",
    origins: [{ name: ORIGIN_NAME, properties: { hostName: "www.example.test", httpPort: 80, httpsPort: 443 } }],
    provisioningState: "Succeeded",
    resourceState: "Running",
  },
};

export const ENDPOINT_LIST: EndpointListResult = { value: [ENDPOINT] };

export const CUSTOM_DOMAIN: CustomDomain = {
  id: CUSTOM_DOMAIN_PATH,
  name: CUSTOM_DOMAIN_NAME,
  type: "Microsoft.Cdn/profiles/endpoints/customdomains",
  properties: {
    hostName: "www.orchid.net",
    customHttpsProvisioningState: "Disabled",
    customHttpsProvisioningSubstate: "None",
    provisioningState: "Succeeded",
    resourceState: "Active",
  },
};

export const CUSTOM_DOMAIN_LIST: CustomDomainListResult = { value: [CUSTOM_DOMAIN] };

export const ORIGIN: Origin = {
  id: ORIGIN_PATH,
  name: ORIGIN_NAME,
  type: "Microsoft.Cdn/profiles/endpoints/origins",
  location: "WestUs",
  properties: {
    hostName: "www.example.test",
    httpPort: 80,
    httpsPort: 443,
    provisioningState: "Succeeded",
    resourceState: "Active",
  },
};

export const ORIGIN_LIST: OriginListResult = { value: [ORIGIN] };

export const RESOURCE_USAGE_LIST: ResourceUsageListResult = {
  value: [{ currentValue: 31, limit: 200, resourceType: "profile", unit: "count" }],
};

export const EDGE_NODES: EdgenodeResult = {
  value: [
    {
      id: "/providers/Microsoft.Cdn/edgenodes/Standard_Verizon",
      name: "Standard_Verizon",
      type: "Microsoft.Cdn/edgenodes",
      properties: {
        ipAddressGroups: [
          {
            deliveryRegion: "All",
            ipv4Addresses: [{ baseIpAddress: "192.229.176.0", prefixLength: 24 }],
            ipv6Addresses: [{ baseIpAddress: "2606:2800:60f2::", prefixLength: 48 }],
          },
        ],
      },
    },
  ],
};

export const OPERATIONS: OperationsListResult = {
  value: [{ name: "Microsoft.Cdn/profiles/read", display: { provider: "Microsoft.Cdn", resource: "Profile", operation: "read" } }],
};

export const SSO_URI: SsoUri = { ssoUriValue: "https://someuri.com" };

export const SUPPORTED_OPTIMIZATION_TYPES: SupportedOptimizationTypesListResult = {
  supportedOptimizationTypes: ["GeneralWebDelivery", "DynamicSiteAcceleration"],
};

export const VALIDATE_CUSTOM_DOMAIN: ValidateCustomDomainOutput = { customDomainValidated: true };

export const VALIDATE_PROBE: ValidateProbeOutput = { isValid: true, errorCode: "None" };

export const NAME_AVAILABILITY = { nameAvailable: false, reason: "Name is already in use", message: "Name not available" };
