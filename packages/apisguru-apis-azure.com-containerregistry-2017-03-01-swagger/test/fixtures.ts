import type {
  OperationListResult,
  Registry,
  RegistryListCredentialsResult,
  RegistryListResult,
  RegistryNameStatus,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "myResourceGroup";
export const REGISTRY_NAME = "myRegistry";
export const LOCATION = "westus";

export const REGISTRY_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerRegistry/registries/${REGISTRY_NAME}`;

export const REGISTRY: Registry = {
  id: REGISTRY_PATH,
  location: LOCATION,
  name: REGISTRY_NAME,
  type: "Microsoft.ContainerRegistry/registries",
  sku: { name: "Basic", tier: "Basic" },
  tags: { purpose: "test" },
  properties: {
    adminUserEnabled: true,
    creationDate: "2017-03-01T23:14:37.0707808Z",
    loginServer: "myregistry.azurecr.io",
    provisioningState: "Succeeded",
    storageAccount: { name: "mystorageaccount" },
  },
};

export const REGISTRY_LIST: RegistryListResult = { value: [REGISTRY] };

export const NAME_STATUS: RegistryNameStatus = {
  nameAvailable: false,
  reason: "AlreadyExists",
  message: "The registry myRegistry is already in use.",
};

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.ContainerRegistry/registries/write",
      display: {
        provider: "Microsoft.ContainerRegistry",
        resource: "registries",
        operation: "Creates or updates a container registry",
        description: "Creates or updates a container registry",
      },
    },
  ],
};

export const CREDENTIALS: RegistryListCredentialsResult = {
  username: REGISTRY_NAME,
  passwords: [
    { name: "password", value: "00000000000000000000000000000000" },
    { name: "password2", value: "11111111111111111111111111111111" },
  ],
};
