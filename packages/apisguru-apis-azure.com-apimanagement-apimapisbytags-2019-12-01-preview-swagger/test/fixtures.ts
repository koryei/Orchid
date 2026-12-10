import type { TagResourceCollection } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";

export const APIS_BY_TAGS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/apisByTags`;

export const TAG_PAGE: TagResourceCollection = {
  value: [
    {
      api: {
        apiRevision: "1",
        id: "/apis/echo-api",
        isCurrent: true,
        name: "Echo API",
        path: "echo",
        serviceUrl: "http://echoapi.cloudapp.net/api",
      },
      tag: { id: "/tags/apitag123", name: "awesomeTag" },
    },
  ],
};

export const NEXT_PAGE: TagResourceCollection = {
  nextLink: "https://management.azure.com/next-page",
  value: [
    {
      operation: { apiName: "Echo API", id: "/operations/123", method: "GET", name: "Echo" },
      tag: { id: "/tags/opTag", name: "operationTag" },
    },
  ],
};
