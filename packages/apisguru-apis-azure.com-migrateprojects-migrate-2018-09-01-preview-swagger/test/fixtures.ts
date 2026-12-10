import type {
  Database,
  DatabaseCollection,
  DatabaseInstance,
  DatabaseInstanceCollection,
  DatabasesSolutionSummary,
  EventCollection,
  Machine,
  MachineCollection,
  MachineMigrateEventProperties,
  MigrateEvent,
  MigrateProject,
  OperationResultList,
  RefreshSummaryResult,
  RegistrationResult,
  ServersProjectSummary,
  Solution,
  SolutionConfig,
  SolutionsCollection,
} from "../src/client";

export const SUB_ID = "75dd7e42-4fd1-4512-af04-83ad9864335b";
export const RG = "myResourceGroup";
export const PROJECT = "project01";
export const SOLUTION = "dbsolution";
export const DATABASE_INSTANCE = "myinstance";
export const DATABASE = "mydb";
export const MACHINE = "vm1";
export const EVENT = "MigrateEvent01";

export const OPERATIONS_PATH = "/providers/Microsoft.Migrate/operations";
export const PROJECT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Migrate/migrateProjects/${PROJECT}`;
export const SOLUTION_PATH = `${PROJECT_PATH}/solutions/${SOLUTION}`;

export const PROJECT_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  migrateProjectName: PROJECT,
} as const;

export const SOLUTION_PARAMS = { ...PROJECT_PARAMS, solutionName: SOLUTION } as const;

export const OPERATIONS: OperationResultList = {
  value: [
    {
      name: "Microsoft.Migrate/MigrateProjects/read",
      origin: "user,system",
      display: {
        operation: "Read",
        provider: "Microsoft.Migrate",
        resource: "Microsoft.Migrate/MigrateProjects",
        description: "Reads a migrate project",
      },
    },
  ],
};

const serversSummary: ServersProjectSummary = {
  assessedCount: 0,
  discoveredCount: 0,
  instanceType: "Servers",
  migratedCount: 0,
  replicatingCount: 0,
  testMigratedCount: 0,
};

export const PROJECT_RESOURCE: MigrateProject = {
  eTag: '"1c0018c7-0000-0000-0000-5c936e530000"',
  id: PROJECT_PATH,
  location: "",
  name: PROJECT,
  properties: {
    lastSummaryRefreshedTime: "2019-05-27T12:01:18.6070869Z",
    refreshSummaryState: "Completed",
    registeredTools: ["ServerMigration"],
    summary: {
      databases: { instanceType: "Databases", refreshSummaryState: "Completed", extendedSummary: {} },
      servers: serversSummary,
    },
  },
  tags: {},
  type: "Microsoft.Migrate/MigrateProjects",
};

const databaseSolutionSummary: DatabasesSolutionSummary = {
  databaseInstancesAssessedCount: 0,
  databasesAssessedCount: 0,
  instanceType: "Databases",
  migrationReadyCount: 0,
};

export const SOLUTION_RESOURCE: Solution = {
  etag: '"1c0018c7-0000-0000-0000-5c936e530000"',
  id: SOLUTION_PATH,
  name: SOLUTION,
  properties: {
    cleanupState: "None",
    details: { assessmentCount: 0, extendedDetails: { mykey: "myvalue" }, groupCount: 0 },
    goal: "Databases",
    purpose: "Assessment",
    status: "Active",
    summary: databaseSolutionSummary,
    tool: "DataMigrationAssistant",
  },
  type: "Microsoft.Migrate/MigrateProjects/Solutions",
};

export const SOLUTIONS: SolutionsCollection = { value: [SOLUTION_RESOURCE] };

export const SOLUTION_CONFIG: SolutionConfig = {
  publisherSasUri: "sb://example.servicebus.windows.net/;EntityPath=xyz;Publisher=publisher-id",
};

export const DATABASE_INSTANCE_RESOURCE: DatabaseInstance = {
  id: `${PROJECT_PATH}/databaseInstances/${DATABASE_INSTANCE}`,
  name: DATABASE_INSTANCE,
  properties: {
    discoveryData: [
      {
        enqueueTime: "5/4/2019 6:45:51 AM",
        instanceId: "abc",
        instanceName: "sql2002",
        instanceType: "SQL",
        instanceVersion: "2.0.0.0",
        portNumber: 0,
        solutionName: "serversolution",
      },
    ],
    lastUpdatedTime: "2019-05-04T06:45:53.2530098Z",
    summary: { dbsolution: { databasesAssessedCount: 0, migrationReadyCount: 0 } },
  },
  type: "Microsoft.Migrate/MigrateProjects/DatabaseInstances",
};

export const DATABASE_INSTANCES: DatabaseInstanceCollection = {
  nextLink: "https://management.azure.com/next-page",
  value: [DATABASE_INSTANCE_RESOURCE],
};

export const DATABASE_RESOURCE: Database = {
  id: `${PROJECT_PATH}/databases/${DATABASE}`,
  name: DATABASE,
  properties: {
    assessmentData: [
      {
        assessmentId: "myassessment",
        assessmentTargetType: "SQL",
        breakingChangesCount: 0,
        databaseName: DATABASE,
        enqueueTime: "5/4/2019 6:46:37 AM",
        instanceId: "abc",
        isReadyForMigration: true,
        lastAssessedTime: "2019-05-04T06:46:40.4340421Z",
        migrationBlockersCount: 0,
        solutionName: "serversolution",
      },
    ],
    lastUpdatedTime: "2019-05-04T06:46:40.4340421Z",
  },
  type: "Microsoft.Migrate/MigrateProjects/Databases",
};

export const DATABASES: DatabaseCollection = { value: [DATABASE_RESOURCE] };

export const MACHINE_RESOURCE: Machine = {
  id: `${PROJECT_PATH}/machines/${MACHINE}`,
  name: MACHINE,
  properties: {
    assessmentData: [
      {
        assessmentId: "myid1",
        extendedInfo: { custom2: "mycustomvalue" },
        machineId: "abcd",
        machineManagerId: "efgh",
        machineName: MACHINE,
        solutionName: "mysolution",
        targetVMLocation: "eastus",
        targetVMSize: "Standard_D4_v2",
      },
    ],
    discoveryData: [
      {
        enqueueTime: "2017-09-12T13:11:10.8808917Z",
        extendedInfo: { custom1: "mycustomvalue" },
        machineId: "abcd",
        machineName: MACHINE,
        osName: "windows server 2012 R2",
        osType: "windows",
        osVersion: "10.0.01",
      },
    ],
    migrationData: [
      {
        machineId: "abcd",
        machineName: MACHINE,
        migrationPhase: "Migrated",
        migrationTested: true,
        replicationProgressPercentage: 100,
        targetVMArmId: "/subscriptions/abc/resourcegroups/rg/providers/microsoft.compute/virtualmachines/vm1",
      },
    ],
  },
  type: "Microsoft.Migrate/MigrateProjects/machines",
};

export const MACHINES: MachineCollection = { value: [MACHINE_RESOURCE] };

const machineEventProperties: MachineMigrateEventProperties = {
  clientRequestId: "a5dd7e42-4fd1-4512-af04-83ad9864335c",
  errorCode: "600",
  errorMessage: "The message does not contain the required parameters to identify the machine.",
  instanceType: "Servers",
  machine: "myvm",
  possibleCauses: "The mandatory fields are not provided.",
  recommendation: "Resolve the error and try again.",
  solution: "serversolution",
};

export const EVENT_RESOURCE: MigrateEvent = {
  id: `${PROJECT_PATH}/migrateEvents/${EVENT}`,
  name: EVENT,
  properties: machineEventProperties,
  type: "Microsoft.Migrate/MigrateProjects/MigrateEvents",
};

export const EVENTS: EventCollection = { value: [EVENT_RESOURCE] };

export const REFRESH_RESULT: RefreshSummaryResult = { isRefreshed: true };

export const REGISTER_RESULT: RegistrationResult = { isRegistered: true };
