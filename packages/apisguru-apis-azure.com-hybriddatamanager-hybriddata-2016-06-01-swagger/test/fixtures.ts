import type {
  AvailableProviderOperations,
  DataManager,
  DataManagerList,
  DataService,
  DataServiceList,
  DataStore,
  DataStoreList,
  DataStoreType,
  DataStoreTypeList,
  Job,
  JobDefinition,
  JobDefinitionList,
  JobList,
  PublicKey,
  PublicKeyList,
} from "../src/client";

export const SUB_ID = "6e0219f5-327a-4365-904f-05eed4227ad7";
export const RESOURCE_GROUP = "ResourceGroupForSDKTest";
export const MANAGER = "TestAzureSDKOperations";
export const DATA_SERVICE = "DataTransformation";
export const JOB_DEFINITION = "jobdeffromtestcode1";
export const JOB_ID = "1fc3cf96-a62f-47b4-ae6b-add6d6543f7a";
export const DATA_STORE = "TestAzureStorage1";
export const DATA_STORE_TYPE = "AzureStorageAccount";
export const PUBLIC_KEY = "default";

export const MANAGER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HybridData/dataManagers/${MANAGER}`;
export const SERVICE_PATH = `${MANAGER_PATH}/dataServices/${DATA_SERVICE}`;
export const JOB_DEFINITION_PATH = `${SERVICE_PATH}/jobDefinitions/${JOB_DEFINITION}`;
export const JOB_PATH = `${JOB_DEFINITION_PATH}/jobs/${JOB_ID}`;
export const STORE_PATH = `${MANAGER_PATH}/dataStores/${DATA_STORE}`;

export const OPERATIONS: AvailableProviderOperations = {
  value: [
    {
      name: "Microsoft.HybridData/dataManagers/read",
      origin: "user",
      display: {
        provider: "Microsoft.HybridData",
        resource: "Data managers",
        operation: "Get Data managers",
        description: "Read Data managers",
      },
      properties: {},
    },
  ],
};

export const DATA_MANAGER: DataManager = {
  id: MANAGER_PATH,
  name: MANAGER,
  type: "Microsoft.HybridData/dataManagers",
  location: "westus2",
  etag: "W/\"datetime'2019-02-17T14%3A50%3A37.866739Z'\"",
  sku: { name: "DS0", tier: "Standard" },
  tags: {},
};

export const DATA_MANAGER_LIST: DataManagerList = { value: [DATA_MANAGER] };

export const DATA_SERVICE_RESOURCE: DataService = {
  id: SERVICE_PATH,
  name: DATA_SERVICE,
  type: "Microsoft.HybridData/dataManagers/dataServices",
  properties: {
    state: "Enabled",
    supportedDataSinkTypes: [`${MANAGER_PATH}/dataStoreTypes/AzureStorageAccount`],
    supportedDataSourceTypes: [`${MANAGER_PATH}/dataStoreTypes/StorSimple8000Series`],
  },
};

export const DATA_SERVICE_LIST: DataServiceList = { value: [DATA_SERVICE_RESOURCE] };

export const JOB_DEFINITION_RESOURCE: JobDefinition = {
  id: JOB_DEFINITION_PATH,
  name: JOB_DEFINITION,
  type: "Microsoft.HybridData/dataManagers/dataServices/jobDefinitions",
  properties: {
    dataSourceId: `${MANAGER_PATH}/dataStores/TestStorSimpleSource1`,
    dataSinkId: `${MANAGER_PATH}/dataStores/${DATA_STORE}`,
    state: "Enabled",
    runLocation: "westus",
    userConfirmation: "Required",
    lastModifiedTime: "2019-04-10T09:15:57.5797713Z",
    schedules: [],
    dataServiceInput: { ContainerName: "containerfromtest" },
  },
};

export const JOB_DEFINITION_LIST: JobDefinitionList = { value: [JOB_DEFINITION_RESOURCE] };

export const JOB_RESOURCE: Job = {
  id: JOB_PATH,
  name: JOB_ID,
  type: "Microsoft.HybridData/dataManagers/jobs",
  startTime: "2019-04-10T09:17:38.0215948Z",
  status: "InProgress",
  properties: {
    isCancellable: "Cancellable",
    bytesProcessed: 0,
    itemsProcessed: 0,
    totalBytesToProcess: 0,
    totalItemsToProcess: 0,
  },
};

export const JOB_LIST: JobList = { value: [JOB_RESOURCE] };

export const DATA_STORE_TYPE_RESOURCE: DataStoreType = {
  id: `${MANAGER_PATH}/dataStoreTypes/${DATA_STORE_TYPE}`,
  name: DATA_STORE_TYPE,
  type: "Microsoft.HybridData/dataManagers/dataStoreTypes",
  properties: {
    repositoryType: "Microsoft.Storage/storageAccounts",
    state: "Enabled",
    supportedDataServicesAsSink: [SERVICE_PATH],
    supportedDataServicesAsSource: [],
  },
};

export const DATA_STORE_TYPE_LIST: DataStoreTypeList = { value: [DATA_STORE_TYPE_RESOURCE] };

export const DATA_STORE_RESOURCE: DataStore = {
  id: STORE_PATH,
  name: DATA_STORE,
  type: "Microsoft.HybridData/dataManagers/dataStores",
  properties: {
    dataStoreTypeId: `${MANAGER_PATH}/dataStoreTypes/${DATA_STORE_TYPE}`,
    extendedProperties: { StorageAccountNameForQueue: "dmsdatasink" },
    repositoryId: "/subscriptions/6e0219f5-327a-4365-904f-05eed4227ad7/resourceGroups/dmsdatasink/providers/Microsoft.Storage/storageAccounts/dmsdatasink",
    state: "Enabled",
  },
};

export const DATA_STORE_LIST: DataStoreList = { value: [DATA_STORE_RESOURCE] };

export const PUBLIC_KEY_RESOURCE: PublicKey = {
  id: `${MANAGER_PATH}/publicKeys/${PUBLIC_KEY}`,
  name: PUBLIC_KEY,
  type: "Microsoft.HybridData/dataManagers/publicKeys",
  properties: {
    dataServiceLevel1Key: { encryptionChunkSizeInBytes: 245, keyExponent: "AQAB", keyModulus: "modulus-1" },
    dataServiceLevel2Key: { encryptionChunkSizeInBytes: 245, keyExponent: "AQAB", keyModulus: "modulus-2" },
  },
};

export const PUBLIC_KEY_LIST: PublicKeyList = { value: [PUBLIC_KEY_RESOURCE] };
