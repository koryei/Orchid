import type { IssueCollection, IssueContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const ISSUE_ID = "57b2f7a7-1f0b-4a2e-8b6b-0c0a1b2c3d4e";

export const ISSUES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/issues`;
export const ISSUE_PATH = `${ISSUES_PATH}/${ISSUE_ID}`;

export const ISSUE_PAGE: IssueCollection = {
  count: 1,
  value: [
    {
      id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/issues/${ISSUE_ID}`,
      name: ISSUE_ID,
      properties: {
        apiId: "/apis/echo-api",
        createdDate: "2020-01-01T00:00:00Z",
        description: "The backend responded with 500",
        state: "open",
        title: "Backend failure",
        userId: "/users/1",
      },
      type: "Microsoft.ApiManagement/service/issues",
    },
  ],
};

export const ISSUE_DETAIL: IssueContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/issues/${ISSUE_ID}`,
  name: ISSUE_ID,
  properties: {
    apiId: "/apis/echo-api",
    state: "proposed",
    title: "Latency spike",
  },
  type: "Microsoft.ApiManagement/service/issues",
};

export const NEXT_PAGE: IssueCollection = {
  nextLink: "https://management.azure.com/next-page",
  value: [
    {
      name: "second-issue",
      properties: { state: "resolved", title: "Fixed" },
    },
  ],
};
