import type {
  Association,
  AssociationsList,
  CustomRPManifest,
  ListByCustomRPManifest,
  ResourceProviderOperationList,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const PROVIDER_NAME = "newrp";
export const ASSOCIATION_NAME = "associationName";
export const SCOPE = "/subscriptions/613192d7-503f-477a-9cfe-4efc3ee2bd60/resourceGroups/appRG/providers/Microsoft.Solutions/applications/applicationName";

export const RP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.CustomProviders/resourceProviders/${PROVIDER_NAME}`;
export const ASSOCIATION_PATH = `${SCOPE}/providers/Microsoft.CustomProviders/associations/${ASSOCIATION_NAME}`;

export const OPERATIONS: ResourceProviderOperationList = {
  value: [
    {
      name: "Microsoft.CustomProviders/resourceProviders/read",
      display: {
        provider: "Azure Custom Providers",
        resource: "resourceProviders",
        operation: "List Custom Providers",
        description: "List or get the Custom Providers",
      },
    },
  ],
};

export const MANIFEST: CustomRPManifest = {
  id: RP_PATH,
  location: "East US",
  name: PROVIDER_NAME,
  type: "Microsoft.CustomProviders/resourceProviders",
  tags: { purpose: "test" },
  properties: {
    actions: [{ endpoint: "https://mytestendpoint/", name: "TestAction", routingType: "Proxy" }],
    resourceTypes: [{ endpoint: "https://mytestendpoint2/", name: "TestResource", routingType: "Proxy,Cache" }],
    provisioningState: "Succeeded",
  },
};

export const MANIFEST_LIST: ListByCustomRPManifest = { value: [MANIFEST] };

export const ASSOCIATION: Association = {
  id: ASSOCIATION_PATH,
  name: ASSOCIATION_NAME,
  type: "Microsoft.CustomProviders/associations",
  properties: {
    provisioningState: "Succeeded",
    targetResourceId: "/subscriptions/613192d7-503f-477a-9cfe-4efc3ee2bd60/resourceGroups/appRG/providers/Microsoft.Solutions/applications/applicationName",
  },
};

export const ASSOCIATIONS_LIST: AssociationsList = { value: [ASSOCIATION] };
