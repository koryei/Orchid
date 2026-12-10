import type {
  BackupEngineBaseResourceList,
  JobResource,
  JobResourceList,
  OperationStatus,
  ProtectedItemResource,
  ProtectedItemResourceList,
  ProtectionContainerResource,
  ProtectionPolicyResource,
  ProtectionPolicyResourceList,
  RecoveryPointResource,
  RecoveryPointResourceList,
  WorkloadProtectableItemResourceList,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "sdk-test-rg";
export const VAULT_NAME = "sdk-test-vault";
export const FABRIC_NAME = "Azure";
export const CONTAINER_NAME = "iaasvmcontainer";
export const ITEM_NAME = "vm-1";
export const POINT_ID = "7661694267362418986";
export const POLICY_NAME = "DefaultPolicy";
export const JOB_NAME = "00000000-0000-0000-0000-000000000001";
export const OPERATION_ID = "00000000-0000-0000-0000-0000000000aa";

export const VAULT_PATH = `/Subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.RecoveryServices/vaults/${VAULT_NAME}`;
export const FABRIC_PATH = `${VAULT_PATH}/backupFabrics/${FABRIC_NAME}`;
export const CONTAINER_PATH = `${FABRIC_PATH}/protectionContainers/${CONTAINER_NAME}`;
export const ITEM_PATH = `${CONTAINER_PATH}/protectedItems/${ITEM_NAME}`;
export const POINT_PATH = `${ITEM_PATH}/recoveryPoints/${POINT_ID}`;
export const POLICY_PATH = `${VAULT_PATH}/backupPolicies/${POLICY_NAME}`;
export const JOB_PATH = `${VAULT_PATH}/backupJobs/${JOB_NAME}`;

export const SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  vaultName: VAULT_NAME,
} as const;

export const FABRIC_SCOPE = { ...SCOPE, fabricName: FABRIC_NAME } as const;
export const CONTAINER_SCOPE = { ...FABRIC_SCOPE, containerName: CONTAINER_NAME } as const;
export const ITEM_SCOPE = { ...CONTAINER_SCOPE, protectedItemName: ITEM_NAME } as const;
export const POINT_SCOPE = { ...ITEM_SCOPE, recoveryPointId: POINT_ID } as const;
export const POLICY_SCOPE = { ...SCOPE, policyName: POLICY_NAME } as const;
export const JOB_SCOPE = { ...SCOPE, jobName: JOB_NAME } as const;

export const ENGINE_LIST: BackupEngineBaseResourceList = {
  value: [
    {
      id: `${VAULT_PATH}/backupEngines/engine-1`,
      name: "engine-1",
      properties: {
        backupEngineId: "engine-1",
        backupEngineType: "DpmBackupEngine",
        backupManagementType: "DPM",
        friendlyName: "DPM server",
        healthStatus: "Healthy",
        registrationStatus: "Registered",
      },
    },
  ],
};

export const CONTAINER: ProtectionContainerResource = {
  id: CONTAINER_PATH,
  name: CONTAINER_NAME,
  type: "Microsoft.RecoveryServices/vaults/backupFabrics/protectionContainers",
  properties: {
    friendlyName: "classic;v2vm",
    backupManagementType: "AzureIaasVM",
    containerType: "Microsoft.ClassicCompute/virtualMachines",
    healthStatus: "Healthy",
    registrationStatus: "Registered",
  },
};

export const ITEM: ProtectedItemResource = {
  id: ITEM_PATH,
  name: ITEM_NAME,
  properties: {
    protectedItemType: "AzureIaaSClassicComputeVMProtectedItem",
    backupManagementType: "AzureIaasVM",
    workloadType: "VM",
    policyId: POLICY_PATH,
    lastRecoveryPoint: "2024-01-01T00:00:00Z",
  },
};

export const ITEM_LIST: ProtectedItemResourceList = { value: [ITEM] };

export const POINT: RecoveryPointResource = {
  id: POINT_PATH,
  name: POINT_ID,
  properties: { objectType: "IaasVMRecoveryPoint" },
};

export const POINT_LIST: RecoveryPointResourceList = { value: [POINT] };

export const POLICY: ProtectionPolicyResource = {
  id: POLICY_PATH,
  name: POLICY_NAME,
  properties: { backupManagementType: "AzureIaasVM", protectedItemsCount: 1 },
};

export const POLICY_LIST: ProtectionPolicyResourceList = { value: [POLICY] };

export const JOB: JobResource = {
  id: JOB_PATH,
  name: JOB_NAME,
  properties: {
    entityFriendlyName: "v2vm",
    backupManagementType: "AzureIaasVM",
    operation: "Backup",
    status: "Completed",
    startTime: "2024-01-01T00:00:00Z",
    endTime: "2024-01-01T00:05:00Z",
  },
};

export const JOB_LIST: JobResourceList = { value: [JOB] };

export const PROTECTABLE_LIST: WorkloadProtectableItemResourceList = {
  value: [
    {
      id: `${VAULT_PATH}/backupFabrics/Azure/protectableItems/vm-1`,
      name: "vm-1",
      properties: {
        protectableItemType: "IaaSVMProtectableItem",
        friendlyName: "vm-1",
        backupManagementType: "AzureIaasVM",
        protectionState: "NotProtected",
      },
    },
  ],
};

export const OPERATION_STATUS: OperationStatus = {
  id: `op-${OPERATION_ID}`,
  name: "Microsoft.RecoveryServices/vaults/backupFabrics/protectionContainers/write",
  status: "Succeeded",
  startTime: "2024-01-01T00:00:00Z",
  endTime: "2024-01-01T00:01:00Z",
};
