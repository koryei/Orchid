import type {
  WorkItemConfiguration,
  WorkItemConfigurationsListResult,
  WorkItemCreateConfiguration,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const RESOURCE_NAME = "my-component";
export const CONFIG_ID = "Visual Studio Team Services";

export const COMPONENT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Insights/components/${RESOURCE_NAME}`;
export const CONFIGS_PATH = `${COMPONENT_PATH}/WorkItemConfigs`;
export const CONFIG_PATH = `${CONFIGS_PATH}/${encodeURIComponent(CONFIG_ID)}`;

export const VSO_CONFIG: WorkItemConfiguration = {
  ConfigDisplayName: "Visual Studio Team Services",
  ConfigProperties:
    '{"VSOAccountBaseUrl":"https://testtodelete.visualstudio.com","ProjectCollection":"DefaultCollection","Project":"todeletefirst","ResourceId":"d0662b05-439a-4a1b-840b-33a7f8b42ebf","ConfigurationType":"Standard","WorkItemType":"Bug","AreaPath":"todeletefirst","AssignedTo":""}',
  ConnectorId: "d334e2a4-6733-488e-8645-a9fdc1694f41",
  Id: "Visual Studio Team Services",
  IsDefault: true,
};

export const GITHUB_CONFIG: WorkItemConfiguration = {
  ConfigDisplayName: "GitHub",
  ConfigProperties: '{"GitHubAccountUrl":"https://github.com/jpiyali/testrepository"}',
  ConnectorId: "4C89E219-D47E-4C14-866A-018D6D634CF3",
  Id: "GitHub",
  IsDefault: false,
};

export const CONFIG_LIST: WorkItemConfigurationsListResult = {
  value: [VSO_CONFIG, GITHUB_CONFIG],
};

export const CREATE_BODY: WorkItemCreateConfiguration = {
  ConnectorId: "d334e2a4-6733-488e-8645-a9fdc1694f41",
  ConnectorDataConfiguration: '{"Project":"todeletefirst"}',
  ValidateOnly: false,
  WorkItemProperties: { WorkItemType: "Bug" },
};
