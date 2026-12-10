export const SUB_ID = "e68d4145-c9ae-4667-925d-c51c8d88ad73";
export const RG = "azuresdkfornetautoresttrafficmanager1323";
export const PROFILE_NAME = "azuresdkfornetautoresttrafficmanager3880";
export const ENDPOINT_TYPE = "ExternalEndpoints";
export const ENDPOINT_NAME = "azsmnet7187";
export const HEAT_MAP_TYPE = "default";

export const PROFILES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/trafficmanagerprofiles`;
export const RG_PROFILES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/trafficmanagerprofiles`;
export const PROFILE_PATH = `${RG_PROFILES_PATH}/${PROFILE_NAME}`;
export const HEAT_MAP_PATH = `${PROFILE_PATH}/heatMaps/${HEAT_MAP_TYPE}`;
export const ENDPOINT_PATH = `${PROFILE_PATH}/${ENDPOINT_TYPE}/${ENDPOINT_NAME}`;
export const NAME_AVAILABILITY_PATH = "/providers/Microsoft.Network/checkTrafficManagerNameAvailability";
export const GEO_HIERARCHY_PATH = "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default";

export const PROFILE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  profileName: PROFILE_NAME,
};

export const ENDPOINT_PARAMS = {
  ...PROFILE_PARAMS,
  endpointType: ENDPOINT_TYPE,
  endpointName: ENDPOINT_NAME,
};

export const PROFILE = {
  id: PROFILE_PATH,
  name: PROFILE_NAME,
  type: "Microsoft.Network/trafficManagerProfiles",
  location: "global",
  tags: {},
  properties: {
    profileStatus: "Enabled",
    trafficRoutingMethod: "Performance",
    dnsConfig: {
      relativeName: PROFILE_NAME,
      fqdn: `${PROFILE_NAME}.tmpreview.watmtest.azure-test.net`,
      ttl: 35,
    },
    monitorConfig: {
      profileMonitorStatus: "CheckingEndpoints",
      protocol: "HTTP",
      port: 80,
      path: "/testpath.aspx",
      intervalInSeconds: 30,
      timeoutInSeconds: 10,
      toleratedNumberOfFailures: 3,
    },
    endpoints: [
      {
        id: `${PROFILE_PATH}/externalEndpoints/My external endpoint`,
        name: "My external endpoint",
        type: "Microsoft.Network/trafficManagerProfiles/externalEndpoints",
        properties: {
          endpointStatus: "Enabled",
          endpointMonitorStatus: "CheckingEndpoint",
          target: "foobar.contoso.com",
          weight: 1,
          priority: 1,
          endpointLocation: "North Europe",
        },
      },
    ],
  },
};

export const ENDPOINT = {
  id: ENDPOINT_PATH,
  name: ENDPOINT_NAME,
  type: "Microsoft.Network/trafficManagerProfiles/externalEndpoints",
  properties: {
    endpointStatus: "Enabled",
    endpointMonitorStatus: "CheckingEndpoint",
    target: "foobar.contoso.com",
    weight: 1,
    priority: 1,
    endpointLocation: "North Europe",
  },
};

export const PROFILE_LIST = { value: [PROFILE] };

export const NAME_AVAILABILITY = {
  name: PROFILE_NAME,
  type: "Microsoft.Network/trafficManagerProfiles",
  nameAvailable: false,
  reason: "AlreadyExists",
  message: "Domain name already exists. Please choose a different DNS prefix.",
};

export const GEO_HIERARCHY = {
  id: GEO_HIERARCHY_PATH,
  name: "default",
  type: "Microsoft.Network/trafficManagerGeographicHierarchies",
  properties: {
    geographicHierarchy: {
      code: "WORLD",
      name: "World",
      regions: [{ code: "GEO-ME", name: "Middle East", regions: [] }],
    },
  },
};

export const HEAT_MAP = {
  id: HEAT_MAP_PATH,
  name: HEAT_MAP_TYPE,
  type: "Microsoft.Network/trafficManagerProfiles/heatMaps/default",
  properties: {
    startTime: "2017-08-15T12:00:00Z",
    endTime: "2017-08-22T12:50:00Z",
    endpoints: [{ endpointId: 1, resourceId: ENDPOINT_PATH }],
    trafficFlows: [
      {
        sourceIp: "1.1.1.1",
        latitude: 99.99,
        longitude: 0,
        queryExperiences: [{ endpointId: 1, latency: 99.222, queryCount: 1000000 }],
      },
    ],
  },
};

export const DELETE_RESULT = { boolean: true };

export const ENDPOINT_BODY = {
  properties: {
    target: "another.foobar.contoso.com",
    endpointStatus: "Enabled" as const,
  },
};

export const PROFILE_BODY = {
  location: "global",
  tags: { env: "test" },
  properties: {
    trafficRoutingMethod: "Priority" as const,
    monitorConfig: { protocol: "HTTPS" as const, port: 443 },
  },
};
