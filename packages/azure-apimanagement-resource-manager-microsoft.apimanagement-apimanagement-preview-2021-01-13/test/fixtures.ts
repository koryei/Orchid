import type { LoggerCollection, LoggerContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const LOGGER_ID = "orchid-logger";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const LOGGERS_TEMPLATE = `${SERVICE_TEMPLATE}/loggers`;
export const LOGGER_TEMPLATE = `${LOGGERS_TEMPLATE}/{loggerId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const LOGGERS_PATH = `${SERVICE_PATH}/loggers`;
export const LOGGER_PATH = `${LOGGERS_PATH}/${LOGGER_ID}`;

export const LOGGER: LoggerContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/loggers/${LOGGER_ID}`,
  name: LOGGER_ID,
  type: "Microsoft.ApiManagement/service/loggers",
  properties: {
    loggerType: "azureEventHub",
    description: "Orchid event hub logger",
    credentials: { name: "orchid-eventhub", connectionString: "Endpoint=sb://orchid.example" },
    isBuffered: true,
  },
};

export const LOGGER_COLLECTION: LoggerCollection = {
  value: [LOGGER],
  count: 1,
  nextLink: `https://management.azure.com${LOGGERS_PATH}?$skip=1`,
};
