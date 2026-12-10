import type { ADCCatalog, ADCCatalogsListResult, OperationEntityListResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "exampleResourceGroup";
export const CATALOG_NAME = "exampleCatalog";

export const CATALOGS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataCatalog/catalogs";
export const CATALOG_TEMPLATE = `${CATALOGS_TEMPLATE}/{catalogName}`;
export const OPERATIONS_PATH = "/providers/Microsoft.DataCatalog/operations";

export const CATALOGS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DataCatalog/catalogs`;
export const CATALOG_PATH = `${CATALOGS_PATH}/${CATALOG_NAME}`;

export const CATALOG: ADCCatalog = {
  id: CATALOG_PATH,
  location: "North US",
  name: CATALOG_NAME,
  type: "Microsoft.DataCatalog/catalogs",
  tags: { mykey: "myvalue", mykey2: "myvalue2" },
  properties: {
    admins: [{ objectId: "99999999-9999-9999-999999999999", upn: "myupn@microsoft.com" }],
    enableAutomaticUnitAdjustment: false,
    sku: "Standard",
    successfullyProvisioned: true,
    units: 1,
    users: [{ objectId: "99999999-9999-9999-999999999999", upn: "myupn@microsoft.com" }],
  },
};

export const CATALOG_LIST: ADCCatalogsListResult = { value: [CATALOG] };

export const OPERATIONS: OperationEntityListResult = {
  value: [
    {
      name: "Microsoft.DataCatalog/catalogs/read",
      display: {
        description: "Get properties for catalog or catalogs under subscription or resource group.",
        operation: "Catalog Read Or List",
        provider: "Microsoft Data Catalog",
        resource: "Catalog",
      },
    },
    {
      name: "Microsoft.DataCatalog/operations/read",
      display: {
        description: "Lists operations available on Microsoft.DataCatalog resource provider.",
        operation: "List Available Catalog Operations",
        provider: "Microsoft Data Catalog",
        resource: "Available Catalog Operations",
      },
    },
  ],
};
