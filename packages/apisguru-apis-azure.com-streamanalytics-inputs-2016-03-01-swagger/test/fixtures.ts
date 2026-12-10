import type { Input, InputListResult, ResourceTestStatus } from "../src/client";

export const SUB_ID = "56b5e0a9-b645-407d-99b0-c64f86013e3d";
export const RESOURCE_GROUP = "sjrg8440";
export const JOB_NAME = "sj9597";
export const INPUT_NAME = "input7225";

export const INPUTS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs";
export const INPUT_TEMPLATE = `${INPUTS_TEMPLATE}/{inputName}`;

export const INPUTS_PATH = `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.StreamAnalytics/streamingjobs/${JOB_NAME}/inputs`;
export const INPUT_PATH = `${INPUTS_PATH}/${INPUT_NAME}`;

export const BLOB_INPUT: Input = {
  id: INPUT_PATH,
  name: INPUT_NAME,
  type: "Microsoft.StreamAnalytics/streamingjobs/inputs",
  properties: {
    type: "Stream",
    etag: "ca88f8fa-605b-4c7f-8695-46f5faa60cd0",
    serialization: { type: "Csv", properties: { encoding: "UTF8", fieldDelimiter: "," } },
    datasource: {
      type: "Microsoft.Storage/Blob",
      properties: {
        container: "state",
        dateFormat: "yyyy/MM/dd",
        timeFormat: "HH",
        pathPattern: "{date}/{time}",
        storageAccounts: [{ accountName: "someAccountName" }],
      },
    },
  },
};

export const EVENT_HUB_INPUT: Input = {
  id: `${INPUTS_PATH}/input7425`,
  name: "input7425",
  type: "Microsoft.StreamAnalytics/streamingjobs/inputs",
  properties: {
    type: "Stream",
    serialization: { type: "Json", properties: { encoding: "UTF8" } },
    datasource: {
      type: "Microsoft.ServiceBus/EventHub",
      properties: {
        serviceBusNamespace: "sdktest",
        sharedAccessPolicyName: "RootManageSharedAccessKey",
        eventHubName: "sdkeventhub",
        consumerGroupName: "sdkconsumergroup",
      },
    },
  },
};

export const INPUT_LIST: InputListResult = {
  value: [BLOB_INPUT, EVENT_HUB_INPUT],
  nextLink: "https://management.azure.com/next-page",
};

export const TEST_STATUS: ResourceTestStatus = { status: "TestSucceeded" };
