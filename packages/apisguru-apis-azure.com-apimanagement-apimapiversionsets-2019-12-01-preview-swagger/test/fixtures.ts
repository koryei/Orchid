/** Shared constants and canned OpenAPI example payloads for the test suite. */
export const SUB_ID = "subid";
export const RG = "rg1";
export const SERVICE = "apimService1";
export const VERSION_SET = "vs1";

/** OpenAPI path template for the Api Version Set collection. */
export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";

/** OpenAPI path template for a single Api Version Set. */
export const VERSION_SET_TEMPLATE = `${SERVICE_TEMPLATE}/{versionSetId}`;

/** Concrete Api Version Set collection path for the fixture identifiers. */
export const SERVICE_PATH =
  `/subscriptions/${SUB_ID}/resourceGroups/${RG}` +
  `/providers/Microsoft.ApiManagement/service/${SERVICE}/apiVersionSets`;

/** Concrete single Api Version Set path for the fixture identifiers. */
export const VERSION_SET_PATH = `${SERVICE_PATH}/${VERSION_SET}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  serviceName: SERVICE,
} as const;

export const VERSION_SET_PARAMS = { ...SERVICE_PARAMS, versionSetId: VERSION_SET } as const;

/** `ApiManagementGetApiVersionSet` example value. */
export const CONTRACT = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/apiVersionSets/${VERSION_SET}`,
  name: VERSION_SET,
  type: "Microsoft.ApiManagement/service/api-version-sets",
  properties: {
    description: "Version configuration",
    displayName: "Version Set 1",
    versioningScheme: "Segment",
  },
} as const;

/** `ApiManagementListApiVersionSets` example value. */
export const LIST = {
  nextLink: "",
  value: [
    CONTRACT,
    {
      id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/apiVersionSets/vs2`,
      name: "vs2",
      properties: {
        description: "Version configuration 2",
        displayName: "api set 2",
        versioningScheme: "Query",
      },
      type: "Microsoft.ApiManagement/service/api-version-sets",
    },
  ],
} as const;

/** Create-or-update request body derived from the OpenAPI contract schema. */
export const CREATE_BODY = {
  properties: {
    description: "Version configuration",
    displayName: "api set 1",
    versioningScheme: "Segment",
  },
} as const;

/** Update request body derived from the OpenAPI contract schema. */
export const UPDATE_BODY = {
  properties: {
    displayName: "api set 1 renamed",
  },
} as const;
