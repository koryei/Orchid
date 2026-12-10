import type { TenantSettingsCollection, TenantSettingsContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const SETTINGS_TEMPLATE = `${SERVICE_TEMPLATE}/settings`;
export const SETTINGS_TYPE_TEMPLATE = `${SETTINGS_TEMPLATE}/{settingsType}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const SETTINGS_PATH = `${SERVICE_PATH}/settings`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const NAMED_VALUES_SETTING: TenantSettingsContract = {
  id: `${SETTINGS_PATH}/namedValues`,
  name: "namedValues",
  type: "Microsoft.ApiManagement/service/settings",
  properties: { settings: { "delegation.enabled": "true" } },
};

export const MANAGEMENT_SETTING: TenantSettingsContract = {
  id: `${SETTINGS_PATH}/management`,
  name: "management",
  type: "Microsoft.ApiManagement/service/settings",
  properties: { settings: { "management.api.portal": "https://portal.azure.com" } },
};

export const SETTINGS_COLLECTION: TenantSettingsCollection = {
  value: [NAMED_VALUES_SETTING, MANAGEMENT_SETTING],
  nextLink: "https://management.azure.com/next?page=2",
};
