/**
 * Endpoint table of the Azure Search Service data-plane API.
 *
 * One short row per OpenAPI operation, plus the path-template helper the MCP
 * catalogue uses to derive its per-operation input schemas. Nothing here is
 * hand-written per method: the SDK manifest and the MCP tools are both
 * derived from these rows.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the SearchService OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/datasources", operationId: "DataSources_List" },
  { method: "POST", path: "/datasources", operationId: "DataSources_Create" },
  { method: "DELETE", path: "/datasources('{dataSourceName}')", operationId: "DataSources_Delete" },
  { method: "GET", path: "/datasources('{dataSourceName}')", operationId: "DataSources_Get" },
  { method: "PUT", path: "/datasources('{dataSourceName}')", operationId: "DataSources_CreateOrUpdate" },
  { method: "GET", path: "/indexers", operationId: "Indexers_List" },
  { method: "POST", path: "/indexers", operationId: "Indexers_Create" },
  { method: "DELETE", path: "/indexers('{indexerName}')", operationId: "Indexers_Delete" },
  { method: "GET", path: "/indexers('{indexerName}')", operationId: "Indexers_Get" },
  { method: "PUT", path: "/indexers('{indexerName}')", operationId: "Indexers_CreateOrUpdate" },
  { method: "POST", path: "/indexers('{indexerName}')/search.reset", operationId: "Indexers_Reset" },
  { method: "POST", path: "/indexers('{indexerName}')/search.run", operationId: "Indexers_Run" },
  { method: "GET", path: "/indexers('{indexerName}')/search.status", operationId: "Indexers_GetStatus" },
  { method: "GET", path: "/indexes", operationId: "Indexes_List" },
  { method: "POST", path: "/indexes", operationId: "Indexes_Create" },
  { method: "DELETE", path: "/indexes('{indexName}')", operationId: "Indexes_Delete" },
  { method: "GET", path: "/indexes('{indexName}')", operationId: "Indexes_Get" },
  { method: "PUT", path: "/indexes('{indexName}')", operationId: "Indexes_CreateOrUpdate" },
  { method: "POST", path: "/indexes('{indexName}')/search.analyze", operationId: "Indexes_Analyze" },
  { method: "GET", path: "/indexes('{indexName}')/search.stats", operationId: "Indexes_GetStatistics" },
  { method: "GET", path: "/servicestats", operationId: "GetServiceStatistics" },
  { method: "GET", path: "/skillsets", operationId: "Skillsets_List" },
  { method: "POST", path: "/skillsets", operationId: "Skillsets_Create" },
  { method: "DELETE", path: "/skillsets('{skillsetName}')", operationId: "Skillsets_Delete" },
  { method: "GET", path: "/skillsets('{skillsetName}')", operationId: "Skillsets_Get" },
  { method: "PUT", path: "/skillsets('{skillsetName}')", operationId: "Skillsets_CreateOrUpdate" },
  { method: "GET", path: "/synonymmaps", operationId: "SynonymMaps_List" },
  { method: "POST", path: "/synonymmaps", operationId: "SynonymMaps_Create" },
  { method: "DELETE", path: "/synonymmaps('{synonymMapName}')", operationId: "SynonymMaps_Delete" },
  { method: "GET", path: "/synonymmaps('{synonymMapName}')", operationId: "SynonymMaps_Get" },
  { method: "PUT", path: "/synonymmaps('{synonymMapName}')", operationId: "SynonymMaps_CreateOrUpdate" },
];

const PATH_PARAM = /\{([^}]+)\}/g;

/** Names of the path parameters of a template, in order of appearance. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM)) {
    const key = (match[1] ?? "").trim();
    if (key.length > 0 && !names.includes(key)) {
      names.push(key);
    }
  }
  return names;
}
