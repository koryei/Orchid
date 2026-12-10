import type {
  MapsAccount,
  MapsAccountKeys,
  MapsAccounts,
  MapsOperations,
  PrivateAtlas,
  PrivateAtlasList,
} from "../src/client";

export const SUB_ID = "21a9967a-e8a9-4656-a70b-96ff1c4d05a0";
export const RESOURCE_GROUP = "myResourceGroup";
export const ACCOUNT_NAME = "myMapsAccount";
export const PRIVATE_ATLAS_NAME = "myPrivateAtlas";
export const LOCATION = "global";
export const API_VERSION = "2020-02-01-preview";

export const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Maps/accounts/${ACCOUNT_NAME}`;
export const PRIVATE_ATLAS_PATH = `${ACCOUNT_PATH}/privateAtlases/${PRIVATE_ATLAS_NAME}`;

export const ACCOUNT: MapsAccount = {
  id: ACCOUNT_PATH,
  location: LOCATION,
  name: ACCOUNT_NAME,
  type: "Microsoft.Maps/accounts",
  sku: { name: "S0", tier: "Standard" },
  tags: { test: "true" },
  properties: { "x-ms-client-id": "client-id-1" },
};

export const ACCOUNT_LIST: MapsAccounts = { value: [ACCOUNT] };

export const ACCOUNT_KEYS: MapsAccountKeys = {
  id: ACCOUNT_PATH,
  primaryKey: "primary-key-value",
  secondaryKey: "secondary-key-value",
};

export const OPERATIONS: MapsOperations = {
  value: [
    {
      name: "Microsoft.Maps/accounts/write",
      origin: "user",
      display: {
        provider: "Microsoft Maps",
        resource: "Maps Account",
        operation: "Create or update a Maps Account.",
        description: "Create or update a Maps Account.",
      },
    },
  ],
};

export const PRIVATE_ATLAS: PrivateAtlas = {
  id: PRIVATE_ATLAS_PATH,
  location: "unitedstates",
  name: PRIVATE_ATLAS_NAME,
  type: "Microsoft.Maps/accounts/privateAtlases",
  tags: { test: "true" },
  properties: { provisioningState: "Succeeded" },
};

export const PRIVATE_ATLAS_LIST: PrivateAtlasList = { value: [PRIVATE_ATLAS] };
