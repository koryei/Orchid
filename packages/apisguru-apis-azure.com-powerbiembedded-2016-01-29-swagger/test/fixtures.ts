import type {
  CheckNameResponse,
  OperationList,
  WorkspaceCollection,
  WorkspaceCollectionAccessKeys,
  WorkspaceCollectionList,
  WorkspaceList,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const COLLECTION_NAME = "azsdktestcollection";
export const LOCATION = "westus";

export const COLLECTION_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.PowerBI/workspaceCollections/${COLLECTION_NAME}`;

export const COLLECTION: WorkspaceCollection = {
  id: COLLECTION_PATH,
  location: LOCATION,
  name: COLLECTION_NAME,
  type: "Microsoft.PowerBI/workspaceCollections",
  sku: { name: "S1", tier: "Standard" },
  tags: { purpose: "test" },
  properties: { provisioningState: "Succeeded" },
};

export const COLLECTION_LIST: WorkspaceCollectionList = { value: [COLLECTION] };

export const WORKSPACE_LIST: WorkspaceList = {
  value: [
    { id: `${COLLECTION_PATH}/workspaces/ws-1`, name: "ws-1", type: "Microsoft.PowerBI/workspaces", properties: {} },
    { id: `${COLLECTION_PATH}/workspaces/ws-2`, name: "ws-2", type: "Microsoft.PowerBI/workspaces", properties: {} },
  ],
};

export const ACCESS_KEYS: WorkspaceCollectionAccessKeys = {
  key1: "primary-key-value",
  key2: "secondary-key-value",
};

export const NAME_CHECK: CheckNameResponse = {
  nameAvailable: false,
  reason: "Unavailable",
  message: "The workspace collection name is already taken.",
};

export const OPERATIONS: OperationList = {
  value: [
    {
      name: "Microsoft.PowerBI/workspaceCollections/read",
      display: {
        provider: "Microsoft Power BI",
        resource: "Workspace Collection",
        operation: "Get Workspace Collection",
        description: "Retrieves a Power BI workspace collection.",
        origin: "user,system",
      },
    },
  ],
};
