import type { IssueCollection, IssueContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const ISSUE_ID = "5b6f1e2c-0d3a-4f7b-9c8e-2a1b4d6e8f01";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const ISSUES_TEMPLATE = `${SERVICE_TEMPLATE}/issues`;
export const ISSUE_TEMPLATE = `${ISSUES_TEMPLATE}/{issueId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const ISSUES_PATH = `${SERVICE_PATH}/issues`;
export const ISSUE_PATH = `${ISSUES_PATH}/${ISSUE_ID}`;

export const ISSUE: IssueContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/issues/${ISSUE_ID}`,
  name: ISSUE_ID,
  type: "Microsoft.ApiManagement/service/issues",
  apiId: "/apis/petstore",
  createdDate: "2021-12-07T10:00:00.000Z",
  description: "The backend returned 500 on every request",
  state: "open",
  title: "Backend failure",
  userId: "1",
};

export const ISSUES: IssueCollection = {
  count: 2,
  value: [
    ISSUE,
    {
      ...ISSUE,
      name: "9f0c7a44-1b2d-4e5f-8a6b-3c9d0e1f2a3b",
      state: "closed",
      title: "Certificate expiring",
    },
  ],
};
