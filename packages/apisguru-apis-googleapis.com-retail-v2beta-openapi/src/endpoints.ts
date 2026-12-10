/**
 * Compact endpoint manifest for the Vertex AI Search for Retail API (v2beta),
 * derived from `specs/valid/apisguru-apis-googleapis.com-retail-v2beta-openapi.json`.
 *
 * Unique path templates are stored once and operations reference them by index,
 * keeping the full 100% endpoint manifest inside the gzipped bundle budget.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP methods referenced by the operation table. */
const METHODS: readonly string[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

/** Unique path templates of the OpenAPI document. */
const PATHS: readonly string[] = [
  "/v2beta/{attributesConfig}:addCatalogAttribute",
  "/v2beta/{attributesConfig}:batchRemoveCatalogAttributes",
  "/v2beta/{attributesConfig}:removeCatalogAttribute",
  "/v2beta/{attributesConfig}:replaceCatalogAttribute",
  "/v2beta/{catalog}:completeQuery",
  "/v2beta/{catalog}:exportAnalyticsMetrics",
  "/v2beta/{catalog}:getDefaultBranch",
  "/v2beta/{catalog}:setDefaultBranch",
  "/v2beta/{name}",
  "/v2beta/{name}/operations",
  "/v2beta/{name}:pause",
  "/v2beta/{name}:resume",
  "/v2beta/{name}:setInventory",
  "/v2beta/{name}:tune",
  "/v2beta/{parent}/catalogs",
  "/v2beta/{parent}/completionData:import",
  "/v2beta/{parent}/controls",
  "/v2beta/{parent}/models",
  "/v2beta/{parent}/products",
  "/v2beta/{parent}/products:import",
  "/v2beta/{parent}/products:purge",
  "/v2beta/{parent}/servingConfigs",
  "/v2beta/{parent}/userEvents:collect",
  "/v2beta/{parent}/userEvents:import",
  "/v2beta/{parent}/userEvents:purge",
  "/v2beta/{parent}/userEvents:rejoin",
  "/v2beta/{parent}/userEvents:write",
  "/v2beta/{placement}:predict",
  "/v2beta/{placement}:search",
  "/v2beta/{product}:addFulfillmentPlaces",
  "/v2beta/{product}:addLocalInventories",
  "/v2beta/{product}:removeFulfillmentPlaces",
  "/v2beta/{product}:removeLocalInventories",
  "/v2beta/{servingConfig}:addControl",
  "/v2beta/{servingConfig}:removeControl",
];

/** Operations as `<methodIndex> <pathIndex> <operationId>` lines. */
const OPS = [
  "1 0 retail.projects.locations.catalogs.attributesConfig.addCatalogAttribute",
  "1 1 retail.projects.locations.catalogs.attributesConfig.batchRemoveCatalogAttributes",
  "1 2 retail.projects.locations.catalogs.attributesConfig.removeCatalogAttribute",
  "1 3 retail.projects.locations.catalogs.attributesConfig.replaceCatalogAttribute",
  "0 4 retail.projects.locations.catalogs.completeQuery",
  "1 5 retail.projects.locations.catalogs.exportAnalyticsMetrics",
  "0 6 retail.projects.locations.catalogs.getDefaultBranch",
  "1 7 retail.projects.locations.catalogs.setDefaultBranch",
  "4 8 retail.projects.locations.catalogs.servingConfigs.delete",
  "0 8 retail.projects.operations.get",
  "3 8 retail.projects.locations.catalogs.servingConfigs.patch",
  "0 9 retail.projects.operations.list",
  "1 10 retail.projects.locations.catalogs.models.pause",
  "1 11 retail.projects.locations.catalogs.models.resume",
  "1 12 retail.projects.locations.catalogs.branches.products.setInventory",
  "1 13 retail.projects.locations.catalogs.models.tune",
  "0 14 retail.projects.locations.catalogs.list",
  "1 15 retail.projects.locations.catalogs.completionData.import",
  "0 16 retail.projects.locations.catalogs.controls.list",
  "1 16 retail.projects.locations.catalogs.controls.create",
  "0 17 retail.projects.locations.catalogs.models.list",
  "1 17 retail.projects.locations.catalogs.models.create",
  "0 18 retail.projects.locations.catalogs.branches.products.list",
  "1 18 retail.projects.locations.catalogs.branches.products.create",
  "1 19 retail.projects.locations.catalogs.branches.products.import",
  "1 20 retail.projects.locations.catalogs.branches.products.purge",
  "0 21 retail.projects.locations.catalogs.servingConfigs.list",
  "1 21 retail.projects.locations.catalogs.servingConfigs.create",
  "0 22 retail.projects.locations.catalogs.userEvents.collect",
  "1 23 retail.projects.locations.catalogs.userEvents.import",
  "1 24 retail.projects.locations.catalogs.userEvents.purge",
  "1 25 retail.projects.locations.catalogs.userEvents.rejoin",
  "1 26 retail.projects.locations.catalogs.userEvents.write",
  "1 27 retail.projects.locations.catalogs.servingConfigs.predict",
  "1 28 retail.projects.locations.catalogs.servingConfigs.search",
  "1 29 retail.projects.locations.catalogs.branches.products.addFulfillmentPlaces",
  "1 30 retail.projects.locations.catalogs.branches.products.addLocalInventories",
  "1 31 retail.projects.locations.catalogs.branches.products.removeFulfillmentPlaces",
  "1 32 retail.projects.locations.catalogs.branches.products.removeLocalInventories",
  "1 33 retail.projects.locations.catalogs.servingConfigs.addControl",
  "1 34 retail.projects.locations.catalogs.servingConfigs.removeControl",
];

function buildEndpoints(): readonly EndpointSpec[] {
  return OPS.map((line) => {
    const first = line.indexOf(" ");
    const second = line.indexOf(" ", first + 1);
    return {
      method: METHODS[Number(line.slice(0, first))] ?? "GET",
      path: PATHS[Number(line.slice(first + 1, second))] ?? "",
      operationId: line.slice(second + 1),
    };
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = buildEndpoints();
