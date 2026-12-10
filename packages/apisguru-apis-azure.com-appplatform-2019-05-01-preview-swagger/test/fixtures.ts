import type {
  AppResource,
  AppResourceCollection,
  AvailableOperations,
  BindingResource,
  BindingResourceCollection,
  DeploymentResource,
  DeploymentResourceCollection,
  LogFileUrlResponse,
  NameAvailability,
  ResourceUploadDefinition,
  ServiceResource,
  ServiceResourceList,
  TestKeys,
} from "../src/client";

export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RESOURCE_GROUP = "myResourceGroup";
export const SERVICE_NAME = "myservice";
export const APP_NAME = "myapp";
export const DEPLOYMENT_NAME = "mydeployment";
export const BINDING_NAME = "mybinding";
export const LOCATION = "eastus";

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AppPlatform/Spring/${SERVICE_NAME}`;
export const APP_PATH = `${SERVICE_PATH}/apps/${APP_NAME}`;
export const DEPLOYMENT_PATH = `${APP_PATH}/deployments/${DEPLOYMENT_NAME}`;
export const BINDING_PATH = `${APP_PATH}/bindings/${BINDING_NAME}`;

export const SERVICE: ServiceResource = {
  id: SERVICE_PATH,
  name: SERVICE_NAME,
  type: "Microsoft.AppPlatform/Spring",
  location: LOCATION,
  tags: { key1: "value1" },
  properties: {
    provisioningState: "Succeeded",
    serviceId: "12345678abcd1234abcd12345678abcd",
    version: 1,
    trace: { enabled: true, state: "Succeeded" },
  },
};

export const SERVICE_LIST: ServiceResourceList = { value: [SERVICE] };

export const NAME_AVAILABILITY: NameAvailability = {
  nameAvailable: false,
  reason: "AlreadyExists",
  message: "The name is already used.",
};

export const APP: AppResource = {
  id: APP_PATH,
  name: APP_NAME,
  type: "Microsoft.AppPlatform/Spring/apps",
  properties: {
    activeDeploymentName: DEPLOYMENT_NAME,
    provisioningState: "Succeeded",
    public: true,
    url: `${APP_NAME}.${SERVICE_NAME}.azuremicroservices.io`,
    temporaryDisk: { mountPath: "/tmp", sizeInGB: 1 },
  },
};

export const APP_LIST: AppResourceCollection = { value: [APP] };

export const BINDING: BindingResource = {
  id: BINDING_PATH,
  name: BINDING_NAME,
  type: "Microsoft.AppPlatform/Spring/apps/bindings",
  properties: {
    resourceName: "my-cosmosdb-1",
    resourceType: "Microsoft.DocumentDB",
    createdAt: "2019-01-01T12:34:56.000Z",
  },
};

export const BINDING_LIST: BindingResourceCollection = { value: [BINDING] };

export const DEPLOYMENT: DeploymentResource = {
  id: DEPLOYMENT_PATH,
  name: DEPLOYMENT_NAME,
  type: "Microsoft.AppPlatform/Spring/apps/deployments",
  properties: {
    active: false,
    appName: APP_NAME,
    provisioningState: "Succeeded",
    status: "Running",
    deploymentSettings: { cpu: 1, memoryInGB: 3, instanceCount: 1, runtimeVersion: "Java_8" },
    instances: [{ name: "instance1", status: "Running" }],
  },
};

export const DEPLOYMENT_LIST: DeploymentResourceCollection = { value: [DEPLOYMENT] };

export const TEST_KEYS: TestKeys = {
  enabled: true,
  primaryKey: "key1",
  primaryTestEndpoint: "key1@TestEndpoint",
  secondaryKey: "key2",
  secondaryTestEndpoint: "key2@TestEndpoint",
};

export const LOG_FILE_URL: LogFileUrlResponse = {
  url: "https://spring.blob.core.windows.net/logs/file.log?sv=2018-03-28&sr=b&sig=example",
};

export const UPLOAD_URL: ResourceUploadDefinition = {
  relativePath: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  uploadUrl: "https://springcloudstorageaccount.file.core.windows.net/upload?sv=2018-03-28&sr=f",
};

export const OPERATIONS: AvailableOperations = {
  value: [
    {
      name: "Microsoft.AppPlatform/Spring/read",
      origin: "user,system",
      dataAction: false,
      display: {
        provider: "Microsoft Azure Distributed Managed Service for Spring",
        resource: "Managed Applications",
        operation: "Create or Update Managed Applications",
        description: "Create or Update Managed Applications",
      },
      properties: {},
    },
  ],
};
