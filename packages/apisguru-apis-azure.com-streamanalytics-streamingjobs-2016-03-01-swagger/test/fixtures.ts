import type {
  OperationListResult,
  StartStreamingJobParameters,
  StreamingJob,
  StreamingJobListResult,
} from "../src/client";

export const SUB_ID = "56b5e0a9-b645-407d-99b0-c64f86013e3d";
export const RESOURCE_GROUP = "sjrg6936";
export const JOB_NAME = "sj59";
export const LOCATION = "West US";

export const JOBS_PATH = `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.StreamAnalytics/streamingjobs`;
export const JOB_PATH = `${JOBS_PATH}/${JOB_NAME}`;

export const JOB: StreamingJob = {
  id: JOB_PATH,
  location: LOCATION,
  name: JOB_NAME,
  type: "Microsoft.StreamAnalytics/streamingjobs",
  tags: { key1: "value1" },
  properties: {
    compatibilityLevel: "1.0",
    dataLocale: "en-US",
    eventsLateArrivalMaxDelayInSeconds: 16,
    eventsOutOfOrderMaxDelayInSeconds: 5,
    eventsOutOfOrderPolicy: "Drop",
    outputErrorPolicy: "Drop",
    sku: { name: "Standard" },
  },
};

export const JOB_LIST: StreamingJobListResult = {
  value: [JOB],
  nextLink: "https://management.azure.com/subscriptions/next-page",
};

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.StreamAnalytics/streamingjobs/Start/action",
      display: {
        provider: "Microsoft Azure Stream Analytics",
        resource: "Stream Analytics Job",
        operation: "Start Stream Analytics Job",
        description: "Start Stream Analytics Job",
      },
    },
    {
      name: "Microsoft.StreamAnalytics/streamingjobs/Read",
      display: {
        provider: "Microsoft Azure Stream Analytics",
        resource: "Stream Analytics Job",
        operation: "Read Stream Analytics Job",
        description: "Read Stream Analytics Job",
      },
    },
  ],
};

export const START_PARAMETERS: StartStreamingJobParameters = {
  outputStartMode: "CustomTime",
  outputStartTime: "2012-12-12T12:12:12Z",
};
