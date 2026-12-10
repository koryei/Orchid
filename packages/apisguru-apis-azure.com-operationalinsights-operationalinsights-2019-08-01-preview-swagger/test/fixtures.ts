import type { DataExport, DataExportListResult } from "../src/client";

export const SUB_ID = "00000000-0000-0000-0000-00000000000";
export const RG = "RgTest1";
export const WORKSPACE = "DeWnTest1234";
export const EXPORT_NAME = "export1";
export const API_VERSION = "2019-08-01-preview";

export const WORKSPACE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}";
export const DATA_EXPORTS_TEMPLATE = `${WORKSPACE_TEMPLATE}/dataExports`;
export const DATA_EXPORT_TEMPLATE = `${DATA_EXPORTS_TEMPLATE}/{dataExportName}`;

export const WORKSPACE_BASE = `/subscriptions/${SUB_ID}/resourcegroups/${RG}/providers/Microsoft.OperationalInsights/workspaces/${WORKSPACE}`;
export const DATA_EXPORTS_PATH = `${WORKSPACE_BASE}/dataExports`;
export const DATA_EXPORT_PATH = `${DATA_EXPORTS_PATH}/${EXPORT_NAME}`;

export const DESTINATION_RESOURCE_ID =
  "/subscriptions/192b9f85-a39a-4276-b96d-d5cd351703f9/resourceGroups/OIAutoRest1234/providers/Microsoft.EventHub/namespaces/test";

export const DATA_EXPORT: DataExport = {
  id: `${WORKSPACE_BASE}/export/${EXPORT_NAME}`,
  name: EXPORT_NAME,
  type: "Microsoft.OperationalInsights/workspaces/export",
  properties: {
    allTables: false,
    createdDate: "Sun, 12 Jan 2020 12:51:10 GMT",
    dataExportId: "d5233afc-7829-4b89-c594-08d7975e19a5",
    destination: { resourceId: DESTINATION_RESOURCE_ID, type: "EventHub" },
    enable: true,
    lastModifiedDate: "Sun, 12 Jan 2020 12:51:10 GMT",
    tableNames: ["Heartbeat"],
  },
};

export const DATA_EXPORTS: DataExportListResult = { value: [DATA_EXPORT] };

export const CREATE_BODY: DataExport = {
  properties: {
    enable: true,
    destination: { resourceId: DESTINATION_RESOURCE_ID, metaData: { eventHubName: "hub1" } },
    tableNames: ["Heartbeat", "SecurityEvent"],
  },
};

export const WORKSPACE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  workspaceName: WORKSPACE,
} as const;

export const EXPORT_PARAMS = { ...WORKSPACE_PARAMS, dataExportName: EXPORT_NAME } as const;
