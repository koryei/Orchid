import type {
  ApplicationResource,
  ApplicationResourceList,
  ApplicationTypeResource,
  ApplicationTypeResourceList,
  ApplicationTypeVersionResource,
  ApplicationTypeVersionResourceList,
  OperationListResult,
  ServiceResource,
  ServiceResourceList,
  StatelessServiceProperties,
} from "../src/client";

export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RESOURCE_GROUP = "resRg";
export const CLUSTER_NAME = "myCluster";
export const APP_TYPE_NAME = "myAppType";
export const APP_TYPE_VERSION = "1.0";
export const APPLICATION_NAME = "myApp";
export const SERVICE_NAME = "myApp~myService";
export const LOCATION = "eastus";

export const CLUSTER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabric/clusters/${CLUSTER_NAME}`;
export const TYPE_PATH = `${CLUSTER_PATH}/applicationTypes/${APP_TYPE_NAME}`;
export const VERSION_PATH = `${TYPE_PATH}/versions/${APP_TYPE_VERSION}`;
export const APPLICATION_PATH = `${CLUSTER_PATH}/applications/${APPLICATION_NAME}`;
export const SERVICE_PATH = `${APPLICATION_PATH}/services/${SERVICE_NAME}`;

export const OPERATION_LIST: OperationListResult = {
  value: [
    {
      name: "Microsoft.ServiceFabric/clusters/applications/read",
      origin: "user,system",
      display: {
        provider: "Microsoft.ServiceFabric",
        resource: "applications",
        operation: "read",
        description: "Get a Service Fabric application resource.",
      },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

export const APPLICATION_TYPE: ApplicationTypeResource = {
  id: TYPE_PATH,
  name: APP_TYPE_NAME,
  type: "applicationTypes",
  location: LOCATION,
  etag: 'W/"636462502174844831"',
  tags: {},
  properties: { provisioningState: "Succeeded" },
};

export const APPLICATION_TYPE_LIST: ApplicationTypeResourceList = {
  value: [APPLICATION_TYPE],
  nextLink: "",
};

export const APPLICATION_TYPE_VERSION: ApplicationTypeVersionResource = {
  id: VERSION_PATH,
  name: APP_TYPE_VERSION,
  type: "versions",
  location: LOCATION,
  etag: 'W/"636462502176040417"',
  tags: {},
  properties: {
    appPackageUrl: "http://fakelink.test.com/MyAppType",
    defaultParameterList: {},
    provisioningState: "Updating",
  },
};

export const APPLICATION_TYPE_VERSION_LIST: ApplicationTypeVersionResourceList = {
  value: [APPLICATION_TYPE_VERSION],
  nextLink: "",
};

export const APPLICATION: ApplicationResource = {
  id: APPLICATION_PATH,
  name: APPLICATION_NAME,
  type: "applications",
  location: LOCATION,
  etag: 'W/"636462502180261859"',
  tags: {},
  properties: {
    typeName: APP_TYPE_NAME,
    typeVersion: APP_TYPE_VERSION,
    minimumNodes: 1,
    maximumNodes: 3,
    removeApplicationCapacity: false,
    parameters: { param1: "value1" },
    metrics: [{ name: "metric1", maximumCapacity: 3, reservationCapacity: 1, totalApplicationCapacity: 5 }],
    provisioningState: "Updating",
  },
};

export const APPLICATION_LIST: ApplicationResourceList = { value: [APPLICATION], nextLink: "" };

export const SERVICE_PROPERTIES: StatelessServiceProperties = {
  serviceKind: "Stateless",
  serviceTypeName: "myServiceType",
  instanceCount: 5,
  partitionDescription: { partitionScheme: "Singleton" },
  servicePackageActivationMode: "SharedProcess",
  placementConstraints: "NodeType==frontend",
  defaultMoveCost: "Medium",
  serviceLoadMetrics: [{ name: "metric1", weight: "Low" }],
  servicePlacementPolicies: [],
  provisioningState: "Updating",
};

export const SERVICE: ServiceResource = {
  id: SERVICE_PATH,
  name: SERVICE_NAME,
  type: "services",
  location: LOCATION,
  etag: 'W/"636462502183671258"',
  tags: {},
  properties: SERVICE_PROPERTIES,
};

export const SERVICE_LIST: ServiceResourceList = { value: [SERVICE], nextLink: "" };
