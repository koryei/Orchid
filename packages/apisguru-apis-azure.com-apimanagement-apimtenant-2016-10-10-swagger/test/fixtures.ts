import type {
  AccessInformationContract,
  OperationResultContract,
  TenantConfigurationSyncStateContract,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const TENANT_TEMPLATE = `${SERVICE_TEMPLATE}/tenant`;
export const ACCESS_TEMPLATE = `${TENANT_TEMPLATE}/access`;
export const ACCESS_GIT_TEMPLATE = `${ACCESS_TEMPLATE}/git`;
export const CONFIG_TEMPLATE = `${TENANT_TEMPLATE}/configuration`;
export const POLICY_TEMPLATE = `${TENANT_TEMPLATE}/policy`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const TENANT_PATH = `${SERVICE_PATH}/tenant`;
export const ACCESS_PATH = `${TENANT_PATH}/access`;
export const ACCESS_GIT_PATH = `${ACCESS_PATH}/git`;
export const CONFIG_PATH = `${TENANT_PATH}/configuration`;
export const POLICY_PATH = `${TENANT_PATH}/policy`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const ACCESS_INFORMATION: AccessInformationContract = {
  id: "/tenant/access",
  enabled: true,
  primaryKey: "primary-secret-value",
  secondaryKey: "secondary-secret-value",
};

export const SYNC_STATE: TenantConfigurationSyncStateContract = {
  branch: "master",
  commitId: "4f1d6c8e1a2b3c4d5e6f708192a3b4c5d6e7f809",
  isExport: true,
  isGitEnabled: true,
  isSynced: false,
  syncDate: "2024-05-01T10:00:00Z",
  configurationChangeDate: "2024-05-01T09:30:00Z",
};

export const OPERATION_RESULT: OperationResultContract = {
  id: "/operations/1",
  status: "Succeeded",
  started: "2024-05-01T10:00:00Z",
  updated: "2024-05-01T10:01:00Z",
  resultInfo: "Configuration deployed",
};

export const POLICY_XML =
  '<policies><inbound><base /><rate-limit calls="5" renewal-period="60" /></inbound><backend><base /></backend><outbound><base /></outbound></policies>';
