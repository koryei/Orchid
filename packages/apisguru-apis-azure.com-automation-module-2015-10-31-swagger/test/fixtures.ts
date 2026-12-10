import type {
  Activity,
  ActivityListResult,
  Module,
  ModuleListResult,
  TypeFieldListResult,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const ACCOUNT_NAME = "orchid-automation";
export const MODULE_NAME = "OmsCompositeResources";
export const ACTIVITY_NAME = "Add-AzureRmAccount";
export const TYPE_NAME = "MyCustomType";

export const ACCOUNT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";
export const MODULES_TEMPLATE = `${ACCOUNT_TEMPLATE}/modules`;
export const MODULE_TEMPLATE = `${MODULES_TEMPLATE}/{moduleName}`;
export const ACTIVITIES_TEMPLATE = `${MODULE_TEMPLATE}/activities`;
export const ACTIVITY_TEMPLATE = `${ACTIVITIES_TEMPLATE}/{activityName}`;
export const MODULE_OBJECT_TYPES_TEMPLATE = `${MODULE_TEMPLATE}/objectDataTypes/{typeName}/fields`;
export const MODULE_TYPES_TEMPLATE = `${MODULE_TEMPLATE}/types/{typeName}/fields`;
export const OBJECT_TYPES_TEMPLATE = `${ACCOUNT_TEMPLATE}/objectDataTypes/{typeName}/fields`;

export const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT_NAME}`;
export const MODULE_PATH = `${ACCOUNT_PATH}/modules/${MODULE_NAME}`;
export const ACTIVITY_PATH = `${MODULE_PATH}/activities/${ACTIVITY_NAME}`;

export const ACCOUNT_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  automationAccountName: ACCOUNT_NAME,
} as const;

export const MODULE_PARAMS = { ...ACCOUNT_PARAMS, moduleName: MODULE_NAME } as const;
export const ACTIVITY_PARAMS = { ...MODULE_PARAMS, activityName: ACTIVITY_NAME } as const;
export const MODULE_TYPE_PARAMS = { ...MODULE_PARAMS, typeName: TYPE_NAME } as const;
export const TYPE_PARAMS = { ...ACCOUNT_PARAMS, typeName: TYPE_NAME } as const;

export const MODULE_CONTRACT: Module = {
  id: MODULE_PATH,
  name: MODULE_NAME,
  type: "Microsoft.Automation/AutomationAccounts/Modules",
  location: "East US 2",
  tags: {},
  properties: {
    activityCount: 12,
    creationTime: "2017-03-29T15:41:47.003+00:00",
    isComposite: true,
    isGlobal: false,
    lastModifiedTime: "2017-03-29T15:42:10.567+00:00",
    provisioningState: "Created",
    sizeInBytes: 1024,
    version: "1.0.0",
    contentLink: { uri: "https://content.example.test/module.zip", version: "1.0.0" },
  },
};

export const MODULE_LIST: ModuleListResult = {
  value: [MODULE_CONTRACT],
  nextLink: "https://management.azure.com/next",
};

export const ACTIVITY_CONTRACT: Activity = {
  id: ACTIVITY_PATH,
  name: ACTIVITY_NAME,
  properties: {
    creationTime: "2017-03-17T17:05:21.697+00:00",
    definition: "workflow Add-AzureRmAccount { }",
    description: "Adds an authenticated Azure account.",
    lastModifiedTime: "2017-03-17T17:05:21.697+00:00",
    outputTypes: [{ name: "Profile", type: "Microsoft.Azure.Commands.Profile.Models.PSAzureProfile" }],
    parameterSets: [
      {
        name: "SubscriptionId",
        parameters: [
          { name: "SubscriptionId", type: "System.String", isMandatory: false, position: 0 },
        ],
      },
    ],
  },
};

export const ACTIVITY_LIST: ActivityListResult = { value: [ACTIVITY_CONTRACT] };

export const TYPE_FIELDS: TypeFieldListResult = {
  value: [
    { name: "Name", type: "System.String" },
    { name: "Id", type: "System.Integer" },
  ],
};

export const MODULE_CREATE_BODY = {
  location: "East US 2",
  name: MODULE_NAME,
  tags: { env: "test" },
  properties: { contentLink: { uri: "https://content.example.test/module.zip", version: "1.0.0" } },
} as const;

export const MODULE_UPDATE_BODY = {
  location: "East US 2",
  properties: { contentLink: { uri: "https://content.example.test/module-v2.zip" } },
} as const;
