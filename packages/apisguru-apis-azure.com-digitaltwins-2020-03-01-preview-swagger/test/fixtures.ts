import type {
  CheckNameResult,
  DigitalTwinsDescription,
  DigitalTwinsDescriptionListResult,
  DigitalTwinsEndpointResource,
  DigitalTwinsEndpointResourceListResult,
  DigitalTwinsIntegrationResourceListResult,
  IntegrationResource,
  OperationListResult,
} from "../src/client";

export const SUB_ID = "50016170-c839-41ba-a724-51e9df440b9e";
export const RESOURCE_GROUP = "resRg";
export const RESOURCE_NAME = "myDigitalTwinsService";
export const ENDPOINT_NAME = "myServiceBus";
export const LOCATION = "westus";
export const SCOPE = `subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Devices/IoTHubs/myIoTHub`;
export const INTEGRATION_NAME = "myIoTHubLink";
export const API_VERSION = "2020-03-01-preview";

export const INSTANCE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DigitalTwins/digitalTwinsInstances/${RESOURCE_NAME}`;
export const ENDPOINT_PATH = `${INSTANCE_PATH}/endpoints/${ENDPOINT_NAME}`;
export const INTEGRATION_PATH = `/${SCOPE}/providers/Microsoft.DigitalTwins/integrationResources/${INTEGRATION_NAME}`;

export const INSTANCE: DigitalTwinsDescription = {
  id: INSTANCE_PATH,
  location: LOCATION,
  name: RESOURCE_NAME,
  type: "Microsoft.DigitalTwins/digitalTwinsInstances",
  sku: { name: "F1" },
  tags: { purpose: "test" },
  properties: {
    createdTime: "2019-11-19T12:55:05.229Z",
    lastUpdatedTime: "2019-12-06T12:21:58.610Z",
    hostName: `https://${RESOURCE_NAME}.api.wus2.ss.azuredigitaltwins-test.net`,
    provisioningState: "Succeeded",
  },
};

export const INSTANCE_LIST: DigitalTwinsDescriptionListResult = {
  value: [INSTANCE],
  nextLink: "https://management.azure.com/next",
};

export const NAME_CHECK: CheckNameResult = {
  name: "myadtinstance",
  nameAvailable: false,
  reason: "AlreadyExists",
  message: "Name 'myadtinstance' is already taken. Please specify a different name",
};

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.DigitalTwins/digitalTwinsInstances/write",
      display: {
        provider: "Microsoft Digital Twins Service",
        resource: "Microsoft Digital Twins Service instance",
        operation: "Create or update a Digital Twins Service instance.",
        description: "Create or update a Digital Twins Service instance.",
      },
    },
  ],
};

export const ENDPOINT: DigitalTwinsEndpointResource = {
  id: ENDPOINT_PATH,
  name: ENDPOINT_NAME,
  type: "Microsoft.DigitalTwins/digitalTwinsInstance/endpoints",
  properties: {
    endpointType: "ServiceBus",
    provisioningState: "Succeeded",
    createdTime: "2019-11-19T01:10:34.350Z",
    primaryConnectionString: "Endpoint=sb://primary",
    secondaryConnectionString: "Endpoint=sb://secondary",
  },
};

export const ENDPOINT_LIST: DigitalTwinsEndpointResourceListResult = {
  value: [ENDPOINT],
};

export const INTEGRATION: IntegrationResource = {
  id: INTEGRATION_PATH,
  name: INTEGRATION_NAME,
  type: "Microsoft.DigitalTwins/integrationResources",
  properties: {
    createdTime: "2019-11-19T12:57:15.452Z",
    provisioningState: "Succeeded",
    resourceId: `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.DigitalTwins/digitalTwins/myAdt`,
  },
};

export const INTEGRATION_LIST: DigitalTwinsIntegrationResourceListResult = {
  value: [INTEGRATION],
};
