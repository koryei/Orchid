import type { Workbook, WorkbooksListResult } from "../src/client";

export const SUB_ID = "6b643656-33eb-422f-aee8-3ac145d124af";
export const RESOURCE_GROUP = "my-resource-group";
export const RESOURCE_NAME = "deadb33f-8bee-4d3b-a059-9be8dac93960";
export const LOCATION = "westus";
export const SOURCE_ID =
  "/subscriptions/ad2f1a83-caac-4e21-9d2a-9ca3f87105e2/resourceGroups/Default-Web-WestUS/providers/Microsoft.Web/sites/MyTestApp-CodeLens1";

export const WORKBOOK_PATH = `/subscriptions/${SUB_ID}/resourceGroup/${RESOURCE_GROUP}/providers/microsoft.insights/workbooks/${RESOURCE_NAME}`;
export const WORKBOOKS_PATH = `/subscriptions/${SUB_ID}/resourceGroup/${RESOURCE_GROUP}/providers/microsoft.insights/workbooks`;

export const WORKBOOK: Workbook = {
  id: WORKBOOK_PATH,
  kind: "shared",
  location: LOCATION,
  name: RESOURCE_NAME,
  type: "Microsoft.Insights/workbooks",
  tags: { env: "test" },
  properties: {
    category: "workbook",
    displayName: "My New Workbook",
    serializedData: '{"version":"Notebook/1.0","items":[]}',
    tags: ["SampleTag01"],
    timeModified: "2024-01-01T00:00:00Z",
    userId: "userId",
    version: "ME",
  },
};

export const WORKBOOK_LIST: WorkbooksListResult = { value: [WORKBOOK] };
