export const SUB_ID = "75dd7e42-4fd1-4512-af04-83ad9864335b";
export const RESOURCE_GROUP = "myResourceGroup";
export const PROJECT_NAME = "project01";
export const GROUP_NAME = "group01";
export const ASSESSMENT_NAME = "assessment01";
export const MACHINE_NAME = "amansing_vm1";
export const ASSESSED_MACHINE_NAME = "amansing_vm2";
export const LOCATION = "SoutheastAsia";

/** Projects collection path (the OpenAPI document spells `resourcegroups` in lower case). */
export const PROJECT_PATH = `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Migrate/projects/${PROJECT_NAME}`;

/** ARM path used by the group/assessment/machine operations. */
export const PROJECT_ARM_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Migrate/projects/${PROJECT_NAME}`;

export const GROUP_PATH = `${PROJECT_ARM_PATH}/groups/${GROUP_NAME}`;
export const ASSESSMENT_PATH = `${GROUP_PATH}/assessments/${ASSESSMENT_NAME}`;

export const PROJECT = {
  id: PROJECT_ARM_PATH,
  name: PROJECT_NAME,
  location: "West Us",
  type: "Microsoft.Migrate/projects",
  tags: {},
  properties: {
    numberOfAssessments: 5,
    numberOfGroups: 2,
    numberOfMachines: 5,
    provisioningState: "Succeeded",
    discoveryStatus: "NotStarted",
  },
};

export const PROJECT_LIST = { value: [PROJECT] };

export const PROJECT_KEY = { workspaceId: "migrationProjectId", workspaceKey: "migrationProjectKey" };

export const GROUP = {
  id: GROUP_PATH,
  name: GROUP_NAME,
  type: "Microsoft.Migrate/projects/groups",
  properties: {
    machines: [`${PROJECT_ARM_PATH}/machines/${MACHINE_NAME}`],
    assessments: [ASSESSMENT_PATH],
  },
};

export const GROUP_LIST = { value: [GROUP] };

export const ASSESSMENT = {
  id: ASSESSMENT_PATH,
  name: ASSESSMENT_NAME,
  type: "Microsoft.Migrate/projects/groups/assessments",
  properties: {
    azureLocation: "WestUs",
    azureOfferCode: "MSAZR0003P",
    azurePricingTier: "Standard",
    currency: "USD",
    percentile: "Percentile50",
    scalingFactor: 1.2,
    sizingCriterion: "PerformanceBased",
    stage: "InProgress",
    status: "Invalid",
    timeRange: "Day",
  },
};

export const ASSESSMENT_LIST = { value: [ASSESSMENT] };

export const ASSESSED_MACHINE = {
  id: `${ASSESSMENT_PATH}/assessedMachines/${ASSESSED_MACHINE_NAME}`,
  name: ASSESSED_MACHINE_NAME,
  type: "Microsoft.Migrate/projects/groups/assessments/assessedMachines",
  properties: {
    bootType: "BIOS",
    displayName: ASSESSED_MACHINE_NAME,
    megabytesOfMemory: 8192,
    numberOfCores: 4,
    operatingSystem: "Microsoft Windows Server 2008 (64-bit)",
    recommendedSize: "Standard_A0",
    suitability: "ConditionallySuitable",
  },
};

export const ASSESSED_MACHINE_LIST = { value: [ASSESSED_MACHINE] };

export const MACHINE = {
  id: `${PROJECT_ARM_PATH}/machines/${MACHINE_NAME}`,
  name: MACHINE_NAME,
  type: "Microsoft.Migrate/projects/machines",
  properties: {
    bootType: "BIOS",
    displayName: MACHINE_NAME,
    megabytesOfMemory: 8192,
    numberOfCores: 4,
    operatingSystem: "Microsoft Windows Server 2008 (64-bit)",
    networkAdapters: { "4000": { ipAddresses: ["10.184.83.206"], macAddress: "00:50:56:ba:7f:25" } },
  },
};

export const MACHINE_LIST = { value: [MACHINE] };

export const OPERATIONS = {
  value: [
    {
      name: "Read",
      origin: "user,system",
      display: {
        provider: "Microsoft.Migrate",
        resource: "Microsoft.Migrate/projects",
        operation: "Read",
        description: "Reads a project",
      },
    },
  ],
};

export const ASSESSMENT_OPTIONS = {
  reservedInstanceVmFamilies: ["Dv2_series", "F_series"],
  vmFamilies: [
    { category: ["GeneralPurpose"], familyName: "Standard_A0_A7", targetLocations: ["EastUs", "WestUs"] },
  ],
};

export const NAME_CHECK = {
  message: "The Migration project name 'existingprojectname' already exists for the given subscription.",
  nameAvailable: false,
  reason: "AlreadyExists",
};

export const DOWNLOAD_URL = {
  assessmentReportUrl: "link-to-download-assessment-report",
  expirationTime: "2018-02-02T13:17:23.5437337Z",
};
