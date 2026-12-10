export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const NAMED_VALUE_ID = "testprop2";

export const NAMED_VALUES_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/namedValues";
export const NAMED_VALUE_PATH = `${NAMED_VALUES_PATH}/${NAMED_VALUE_ID}`;
export const NAMED_VALUE_SECRET_PATH = `${NAMED_VALUE_PATH}/listValue`;
export const NAMED_VALUE_REFRESH_SECRET_PATH = `${NAMED_VALUE_PATH}/refreshSecret`;

export const NAMED_VALUES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";
export const NAMED_VALUE_TEMPLATE = `${NAMED_VALUES_TEMPLATE}/{namedValueId}`;

export const NAMED_VALUE = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/namedValues/${NAMED_VALUE_ID}`,
  name: NAMED_VALUE_ID,
  properties: {
    displayName: "prop3name",
    secret: false,
    tags: ["foo", "bar"],
    value: "propValue",
  },
  type: "Microsoft.ApiManagement/service/namedValues",
} as const;

export const NAMED_VALUE_PAGE = {
  nextLink: "",
  value: [NAMED_VALUE],
} as const;

export const NEXT_PAGE = {
  nextLink: "https://management.azure.com/next-page",
  value: [],
} as const;

export const SECRET_VALUE = { value: "propValue" } as const;
