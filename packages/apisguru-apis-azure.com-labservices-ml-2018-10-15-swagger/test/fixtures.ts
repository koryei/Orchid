export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RG = "TestResourceGroup";
export const ACCOUNT = "testlabaccount";
export const LAB = "testlab";
export const SETTING = "default";
export const ENVIRONMENT = "env-1";
export const GALLERY_IMAGE = "ubuntu-base";
export const USER = "student@example.com";
export const GLOBAL_USER = "student@example.com";
export const LOCATION = "West US 2";
export const OPERATION = "00000000-0000-0000-0000-000000000000";

export const GLOBAL_USER_PATH = `/providers/Microsoft.LabServices/users/${encodeURIComponent(GLOBAL_USER)}`;
export const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.LabServices/labaccounts/${ACCOUNT}`;
export const LAB_PATH = `${ACCOUNT_PATH}/labs/${LAB}`;
export const SETTING_PATH = `${LAB_PATH}/environmentsettings/${SETTING}`;
export const ENV_PATH = `${SETTING_PATH}/environments/${ENVIRONMENT}`;
export const GALLERY_PATH = `${ACCOUNT_PATH}/galleryimages/${GALLERY_IMAGE}`;
export const USER_PATH = `${LAB_PATH}/users/${encodeURIComponent(USER)}`;

export const ACCOUNT_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  labAccountName: ACCOUNT,
} as const;

export const LAB_PARAMS = { ...ACCOUNT_PARAMS, labName: LAB } as const;
export const SETTING_PARAMS = { ...LAB_PARAMS, environmentSettingName: SETTING } as const;
export const ENV_PARAMS = { ...SETTING_PARAMS, environmentName: ENVIRONMENT } as const;
export const GALLERY_PARAMS = { ...ACCOUNT_PARAMS, galleryImageName: GALLERY_IMAGE } as const;
export const LAB_USER_PARAMS = { ...LAB_PARAMS, userName: USER } as const;

export const ACCOUNT_BODY = {
  location: LOCATION,
  tags: { env: "test" },
  properties: { enabledRegionSelection: true },
};

export const LAB_BODY = { location: LOCATION, properties: { maxUsersInLab: 10 } };
export const SETTING_BODY = { location: LOCATION, properties: { title: "Windows 10" } };
export const ENV_BODY = { location: LOCATION, properties: { provisioningState: "Succeeded" } };
export const GALLERY_BODY = { location: LOCATION, properties: { isEnabled: true } };
export const USER_BODY = { location: LOCATION, properties: { provisioningState: "Succeeded" } };

export const ACCOUNT_RESOURCE = {
  id: ACCOUNT_PATH,
  name: ACCOUNT,
  type: "Microsoft.LabServices/labAccounts",
  location: LOCATION,
  properties: { provisioningState: "Succeeded", enabledRegionSelection: true },
};

export const LAB_RESOURCE = {
  id: LAB_PATH,
  name: LAB,
  type: "Microsoft.LabServices/labAccounts/labs",
  location: LOCATION,
  properties: { maxUsersInLab: 10, provisioningState: "Succeeded" },
};

export const ENVIRONMENT_RESOURCE = {
  id: ENV_PATH,
  name: ENVIRONMENT,
  type: "Microsoft.LabServices/labAccounts/labs/environmentSettings/environments",
  location: LOCATION,
  properties: { provisioningState: "Succeeded", isClaimed: true },
};

export const USER_RESOURCE = {
  id: USER_PATH,
  name: USER,
  type: "Microsoft.LabServices/labAccounts/labs/users",
  location: LOCATION,
  properties: { email: USER, provisioningState: "Succeeded" },
};

export const OPERATIONS_RESULT = {
  value: [{ name: "Microsoft.LabServices/labaccounts/read", display: { provider: "Microsoft Lab Services" } }],
};

export const ENVIRONMENT_DETAILS = {
  id: ENV_PATH,
  name: ENVIRONMENT,
  provisioningState: "Succeeded",
  environmentState: "Created",
  totalUsage: "PT2H",
};

export const GET_ENVIRONMENT_RESPONSE = { environment: ENVIRONMENT_DETAILS };

export const PERSONAL_PREFERENCES = {
  id: "cache-orchestrator-id",
  favoriteLabResourceIds: [LAB_PATH],
};

export const LIST_ENVIRONMENTS_RESPONSE = { environments: [ENVIRONMENT_DETAILS] };

export const LIST_LABS_RESPONSE = { labs: [{ id: LAB_PATH, name: LAB, provisioningState: "Succeeded" }] };

export const BATCH_STATUS = {
  items: [{ operationUrl: "https://management.azure.com/operations/1", status: "Succeeded" }],
};

export const OPERATION_STATUS = { status: "Succeeded" };

export const OPERATION_RESULT = { status: "Succeeded", error: { code: "None", message: "" } };

export const REGIONAL_AVAILABILITY = {
  regionalAvailability: [{ region: LOCATION, sizeAvailabilities: [{ sizeCategory: "Basic", isAvailable: true }] }],
};
