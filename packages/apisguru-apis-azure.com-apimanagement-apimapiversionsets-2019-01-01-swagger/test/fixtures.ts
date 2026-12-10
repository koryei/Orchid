import type { ApiVersionSetContract, ApiVersionSetListResult } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const VERSION_SET_ID = "vs1";

export const SERVICE_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";
export const VERSION_SET_PATH_TEMPLATE = `${SERVICE_PATH_TEMPLATE}/{versionSetId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/apiVersionSets`;
export const VERSION_SET_PATH = `${SERVICE_PATH}/${VERSION_SET_ID}`;

export const CONTRACT: ApiVersionSetContract = {
  id: VERSION_SET_PATH,
  name: VERSION_SET_ID,
  type: "Microsoft.ApiManagement/service/api-version-sets",
  properties: {
    description: "Version configuration",
    displayName: "Version Set 1",
    versioningScheme: "Segment",
  },
};

export const LIST_RESULT: ApiVersionSetListResult = {
  nextLink: "",
  value: [
    CONTRACT,
    {
      id: `${SERVICE_PATH}/vs2`,
      name: "vs2",
      properties: {
        description: "Version configuration 2",
        displayName: "api set 2",
        versioningScheme: "Query",
      },
      type: "Microsoft.ApiManagement/service/api-version-sets",
    },
  ],
};

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const VERSION_SET_PARAMS = { ...SERVICE_PARAMS, versionSetId: VERSION_SET_ID } as const;
