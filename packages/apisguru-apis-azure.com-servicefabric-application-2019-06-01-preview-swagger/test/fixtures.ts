export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RESOURCE_GROUP = "resRg";
export const CLUSTER = "myCluster";
export const APP_TYPE = "myAppType";
export const VERSION = "1.0";
export const APP = "myApp";
export const SERVICE = "myApp~myService";

export const CLUSTER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabric/clusters/${CLUSTER}`;
export const APP_TYPE_PATH = `${CLUSTER_PATH}/applicationTypes/${APP_TYPE}`;
export const APP_TYPE_VERSION_PATH = `${APP_TYPE_PATH}/versions/${VERSION}`;
export const APPLICATION_PATH = `${CLUSTER_PATH}/applications/${APP}`;
export const SERVICE_PATH = `${APPLICATION_PATH}/services/${SERVICE}`;

export const OPERATIONS = {
  value: [
    {
      name: "Microsoft.ServiceFabric/clusters/applications/read",
      origin: "user,system",
      display: {
        provider: "Microsoft Service Fabric",
        resource: "applications",
        operation: "read",
        description: "Read application resource",
      },
    },
  ],
  nextLink: "",
};

export const APP_TYPE_RESOURCE = {
  etag: 'W/"636462502174844831"',
  id: APP_TYPE_PATH,
  location: "eastus",
  name: CLUSTER,
  type: "applicationTypes",
  tags: {},
  properties: { provisioningState: "Succeeded" },
};

export const APP_TYPE_LIST = { value: [APP_TYPE_RESOURCE], nextLink: "" };

export const APP_TYPE_VERSION_RESOURCE = {
  etag: 'W/"636462502176040417"',
  id: APP_TYPE_VERSION_PATH,
  location: "eastus",
  name: CLUSTER,
  type: "versions",
  tags: {},
  properties: {
    appPackageUrl: "http://example.test/MyAppType",
    defaultParameterList: {},
    provisioningState: "Updating",
  },
};

export const APP_TYPE_VERSION_LIST = { value: [APP_TYPE_VERSION_RESOURCE], nextLink: "" };

export const APPLICATION_RESOURCE = {
  etag: 'W/"636462502180261859"',
  id: APPLICATION_PATH,
  location: "eastus",
  name: CLUSTER,
  type: "applications",
  tags: {},
  properties: {
    typeName: APP_TYPE,
    typeVersion: VERSION,
    minimumNodes: 1,
    maximumNodes: 3,
    removeApplicationCapacity: false,
    metrics: [{ name: "metric1", maximumCapacity: 3, reservationCapacity: 1, totalApplicationCapacity: 5 }],
    provisioningState: "Updating",
  },
};

export const APPLICATION_LIST = { value: [APPLICATION_RESOURCE], nextLink: "" };

export const SERVICE_RESOURCE = {
  etag: 'W/"636462502183671258"',
  id: SERVICE_PATH,
  location: "eastus",
  name: CLUSTER,
  type: "services",
  tags: {},
  properties: {
    serviceKind: "Stateless",
    serviceTypeName: "myServiceType",
    instanceCount: 5,
    partitionDescription: { partitionScheme: "Singleton" },
    placementConstraints: "NodeType==frontend",
    serviceLoadMetrics: [{ name: "metric1", weight: "Low" }],
    servicePackageActivationMode: "SharedProcess",
    provisioningState: "Updating",
  },
};

export const SERVICE_LIST = { value: [SERVICE_RESOURCE], nextLink: "" };

export const ERROR_BODY = {
  error: { code: "NotFound", message: "The resource was not found." },
};
