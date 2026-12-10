import type {
  Assessment,
  AssessedMachine,
  AssessmentOptions,
  DownloadUrl,
  Group,
  HyperVCollector,
  Machine,
  OperationResultList,
  Project,
  ProjectResultList,
  VMwareCollector,
} from "../src/client";

export const SUB_ID = "6393a73f-8d55-47ef-b6dd-179b3e0c7910";
export const RESOURCE_GROUP = "abgoyal-westEurope";
export const PROJECT = "abgoyalWEselfhostb72bproject";
export const GROUP = "Test1";
export const ASSESSMENT = "assessment_5_9_2019_16_22_14";
export const MACHINE = "269ef295-a38d-4f8f-9779-77ce79088311";
export const ASSESSED_MACHINE = "f57fe432-3bd2-486a-a83a-6f4d99f1a952";
export const HYPERV_COLLECTOR = "migrateprojectce73collector";
export const VMWARE_COLLECTOR = "PortalvCenterbc2fcollector";
export const ASSESSMENT_OPTIONS = "default";

export const PROJECTS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Migrate/assessmentProjects`;
export const PROJECT_PATH = `${PROJECTS_PATH}/${PROJECT}`;
export const GROUP_PATH = `${PROJECT_PATH}/groups/${GROUP}`;
export const ASSESSMENT_PATH = `${GROUP_PATH}/assessments/${ASSESSMENT}`;
export const LOW_PROJECTS_PATH = `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Migrate/assessmentProjects`;
export const LOW_PROJECT_PATH = `${LOW_PROJECTS_PATH}/${PROJECT}`;

export const OPERATIONS: OperationResultList = {
  value: [
    {
      name: "Read",
      origin: "user,system",
      display: {
        provider: "Microsoft.Migrate",
        resource: "Microsoft.Migrate/assessmentProjects",
        operation: "Read",
        description: "Reads a project",
      },
    },
  ],
};

export const PROJECT_RESOURCE: Project = {
  id: LOW_PROJECT_PATH,
  name: PROJECT,
  location: "westeurope",
  type: "Microsoft.Migrate/assessmentprojects",
  properties: {
    projectStatus: "Active",
    provisioningState: "Succeeded",
    numberOfAssessments: 3,
    numberOfGroups: 2,
    numberOfMachines: 28,
    serviceEndpoint: "https://asmsrvprodwe.prod.migration.windowsazure.com/",
    createdTimestamp: "2019-05-09T08:28:53.3305058Z",
    updatedTimestamp: "2019-05-09T10:11:16.0228967Z",
  },
};

export const PROJECT_LIST: ProjectResultList = { value: [PROJECT_RESOURCE] };

export const GROUP_RESOURCE: Group = {
  id: GROUP_PATH,
  name: GROUP,
  type: "Microsoft.Migrate/assessmentprojects/groups",
  properties: {
    machineCount: 26,
    groupStatus: "Completed",
    areAssessmentsRunning: false,
    assessments: [`${GROUP_PATH}/assessments/${ASSESSMENT}`],
    createdTimestamp: "2019-05-09T10:52:07.7368474Z",
    updatedTimestamp: "2019-05-10T14:07:41.752989Z",
  },
};

export const GROUP_LIST = { value: [GROUP_RESOURCE] };

export const ASSESSMENT_RESOURCE: Assessment = {
  id: ASSESSMENT_PATH,
  name: ASSESSMENT,
  type: "Microsoft.Migrate/assessmentprojects/groups/assessments",
  properties: {
    azureLocation: "NorthEurope",
    azureOfferCode: "MSAZR0003P",
    azurePricingTier: "Standard",
    azureStorageRedundancy: "LocallyRedundant",
    scalingFactor: 1,
    percentile: "Percentile95",
    timeRange: "Day",
    stage: "InProgress",
    status: "OutDated",
    currency: "USD",
    discountPercentage: 0,
    numberOfMachines: 26,
    monthlyComputeCost: 2588.830584,
    monthlyStorageCost: 238.016,
    vmUptime: { daysPerMonth: 31, hoursPerDay: 24 },
  },
};

export const ASSESSMENT_LIST = { value: [ASSESSMENT_RESOURCE] };

export const ASSESSED_MACHINE_RESOURCE: AssessedMachine = {
  id: `${ASSESSMENT_PATH}/assessedMachines/${ASSESSED_MACHINE}`,
  name: ASSESSED_MACHINE,
  type: "Microsoft.Migrate/assessmentprojects/groups/assessments/assessedMachines",
  properties: {
    displayName: "SHubhamVMNew",
    bootType: "BIOS",
    numberOfCores: 8,
    megabytesOfMemory: 16384,
    operatingSystemName: "Microsoft Windows Server 2016 (64-bit)",
    operatingSystemType: "windowsGuest",
    recommendedSize: "Standard_F8s_v2",
    suitability: "Suitable",
    suitabilityDetail: "PercentageOfCoresUtilizedMissing, PercentageOfMemoryUtilizedMissing",
    suitabilityExplanation: "NotApplicable",
  },
};

export const ASSESSED_MACHINE_LIST = { value: [ASSESSED_MACHINE_RESOURCE] };

export const DOWNLOAD_URL: DownloadUrl = {
  assessmentReportUrl: "link-to-download-assessment-report",
  expirationTime: "2019-09-05T13:17:23.5437337Z",
};

export const MACHINE_RESOURCE: Machine = {
  id: `${PROJECT_PATH}/machines/${MACHINE}`,
  name: MACHINE,
  type: "Microsoft.Migrate/assessmentprojects/machines",
  properties: {
    displayName: "ShubhamFirstAndThird",
    bootType: "BIOS",
    numberOfCores: 8,
    megabytesOfMemory: 16384,
    operatingSystemName: "Microsoft Windows Server 2016 (64-bit)",
    operatingSystemType: "windowsGuest",
    groups: [`${PROJECT_PATH}/groups/test1`],
  },
};

export const MACHINE_LIST = { value: [MACHINE_RESOURCE] };

export const HYPERV_COLLECTOR_RESOURCE: HyperVCollector = {
  id: `${PROJECT_PATH}/hypervcollectors/${HYPERV_COLLECTOR}`,
  name: HYPERV_COLLECTOR,
  type: "Microsoft.Migrate/assessmentprojects/hypervcollectors",
  properties: {
    discoverySiteId:
      "/subscriptions/8c3c936a-c09b-4de3-830b-3f5f244d72e9/resourceGroups/ContosoITHyperV/providers/Microsoft.OffAzure/HyperVSites/migrateprojectce73site",
    createdTimestamp: "2019-04-10T10:22:51.6271816Z",
    updatedTimestamp: "2019-09-08T09:43:59.0573145Z",
    agentProperties: {
      id: "d86c7d5a-2103-5157-bb20-9026b75e5de8",
      version: "1.0.8.218",
      lastHeartbeatUtc: "2019-09-08T09:43:59.0573145Z",
    },
  },
};

export const HYPERV_COLLECTOR_LIST = { value: [HYPERV_COLLECTOR_RESOURCE] };

export const VMWARE_COLLECTOR_RESOURCE: VMwareCollector = {
  id: `${PROJECT_PATH}/vmwarecollectors/${VMWARE_COLLECTOR}`,
  name: VMWARE_COLLECTOR,
  type: "Microsoft.Migrate/assessmentprojects/vmwarecollectors",
  properties: {
    discoverySiteId: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.OffAzure/VMwareSites/PortalvCenterbc2fsite`,
    createdTimestamp: "2019-05-09T09:58:21.4988104Z",
    updatedTimestamp: "2019-09-08T10:07:33.1996006Z",
    agentProperties: {
      id: "75b0f71e-1272-4f29-a801-29cfa4b34a6e",
      version: "1.0.8.227",
      lastHeartbeatUtc: "2019-05-28T06:21:28.7794661Z",
    },
  },
};

export const VMWARE_COLLECTOR_LIST = { value: [VMWARE_COLLECTOR_RESOURCE] };

export const ASSESSMENT_OPTIONS_RESOURCE: AssessmentOptions = {
  id: `${LOW_PROJECT_PATH}/assessmentOptions/${ASSESSMENT_OPTIONS}`,
  name: ASSESSMENT_OPTIONS,
  properties: {
    reservedInstanceSupportedCurrencies: ["USD", "EUR"],
    reservedInstanceSupportedLocations: ["EastAsia", "WestEurope"],
    reservedInstanceSupportedOffers: ["MSAZR0003P"],
    reservedInstanceVmFamilies: ["Dv2_series", "F_series"],
    vmFamilies: [
      {
        familyName: "Dv2_series",
        category: ["GeneralPurpose", "MemoryOptimized"],
        targetLocations: ["EastAsia", "WestEurope"],
      },
    ],
  },
};

export const ASSESSMENT_OPTIONS_LIST = { value: [ASSESSMENT_OPTIONS_RESOURCE] };
