import type {
  AccessInformationCollection,
  AccessInformationSecretsContract,
  OperationResultContract,
  TenantConfigurationSyncStateContract,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const ACCESS_NAME = "access";
export const CONFIG_NAME = "configuration";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const TENANT_TEMPLATE = `${SERVICE_TEMPLATE}/tenant`;
export const ACCESS_TEMPLATE = `${TENANT_TEMPLATE}/{accessName}`;
export const CONFIG_TEMPLATE = `${TENANT_TEMPLATE}/{configurationName}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const TENANT_PATH = `${SERVICE_PATH}/tenant`;
export const ACCESS_PATH = `${TENANT_PATH}/${ACCESS_NAME}`;
export const CONFIG_PATH = `${TENANT_PATH}/${CONFIG_NAME}`;

export const ACCESS_LIST: AccessInformationCollection = {
  count: 2,
  value: [
    { name: "access", enabled: true, principalId: "principal-1", type: "Microsoft.ApiManagement/service/tenant" },
    { name: "gitAccess", enabled: false, principalId: "principal-2" },
  ],
};

export const ACCESS_INFO = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/tenant/${ACCESS_NAME}`,
  name: ACCESS_NAME,
  enabled: true,
  principalId: "principal-1",
} as const;

export const ACCESS_SECRETS: AccessInformationSecretsContract = {
  enabled: true,
  primaryKey: "primary-key-value",
  principalId: "principal-1",
  secondaryKey: "secondary-key-value",
};

export const OPERATION_RESULT: OperationResultContract = {
  id: "operation-1",
  status: "Succeeded",
  started: "2021-12-01T00:00:00Z",
  updated: "2021-12-01T00:01:00Z",
  resultInfo: "All configuration changes applied",
  actionLog: [{ objectType: "Api", objectKey: "echo-api", action: "Created" }],
};

export const SYNC_STATE: TenantConfigurationSyncStateContract = {
  branch: "main",
  commitId: "4f3c1d2",
  isExport: false,
  isGitEnabled: true,
  isSynced: true,
  syncDate: "2021-12-01T00:02:00Z",
};
