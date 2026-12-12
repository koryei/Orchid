/**
 * Zero-dependency TypeScript SDK for the Azure Search Service data-plane API
 * (`apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger`).
 *
 * The endpoint table, the hostile-input guards, the retrying request engine and
 * the single-flight token refresher are shared code from `@factory/core`; this
 * file only adds the typed method per OpenAPI operation and re-exports the
 * public surface. Uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */
import {
  SearchServiceClient as CoreClient,
  createClient as createCoreClient,
  type QueryValue,
  type SendOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/engine";
import type {
  AnalyzeRequest,
  AnalyzeResult,
  ClientOptions,
  DataSource,
  DataSourceListResult,
  Index,
  Indexer,
  IndexerExecutionInfo,
  IndexerListResult,
  IndexGetStatisticsResult,
  IndexListResult,
  ListIndexesOptions,
  RequestOptions,
  ServiceStatistics,
  Skillset,
  SkillsetListResult,
  SynonymMap,
  SynonymMapListResult,
  UpdateIndexOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/types";

export * from "@factory/core/kits/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/types";
export {
  ApiError,
  ENDPOINT_BY_OPERATION,
  assertSafePayload,
  attachTokenProvider,
  operationKey,
  pathParamsOf,
} from "@factory/core/kits/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/engine";
export {
  SDK_ENDPOINTS,
  pathParamNames,
  type EndpointSpec,
} from "@factory/core/kits/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/endpoints";
export { TokenRefreshCoordinator } from "@factory/core/kits/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/auth";

/** Typed client: one short method per OpenAPI operation over the shared engine. */
export class SearchServiceClient extends CoreClient {
  private static readonly PUT_HEADERS: RequestOptions = { prefer: "return=representation" };

  private call<T>(
    operationId: string,
    params: Readonly<Record<string, string>> = {},
    options: SendOptions & RequestOptions = {}
  ): Promise<T> {
    return this.callOperation<T>(operationId, params, options);
  }

  listDataSources(options: RequestOptions = {}): Promise<DataSourceListResult> {
    return this.call("DataSources_List", {}, options);
  }

  createDataSource(body: DataSource, options: RequestOptions = {}): Promise<DataSource> {
    return this.call("DataSources_Create", {}, { ...options, body });
  }

  deleteDataSource(dataSourceName: string, options: RequestOptions = {}): Promise<void> {
    return this.call("DataSources_Delete", { dataSourceName }, options);
  }

  getDataSource(dataSourceName: string, options: RequestOptions = {}): Promise<DataSource> {
    return this.call("DataSources_Get", { dataSourceName }, options);
  }

  createOrUpdateDataSource(
    dataSourceName: string,
    body: DataSource,
    options: RequestOptions = {}
  ): Promise<DataSource> {
    return this.call(
      "DataSources_CreateOrUpdate",
      { dataSourceName },
      { ...SearchServiceClient.PUT_HEADERS, ...options, body }
    );
  }

  listIndexers(options: RequestOptions = {}): Promise<IndexerListResult> {
    return this.call("Indexers_List", {}, options);
  }

  createIndexer(body: Indexer, options: RequestOptions = {}): Promise<Indexer> {
    return this.call("Indexers_Create", {}, { ...options, body });
  }

  deleteIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    return this.call("Indexers_Delete", { indexerName }, options);
  }

  getIndexer(indexerName: string, options: RequestOptions = {}): Promise<Indexer> {
    return this.call("Indexers_Get", { indexerName }, options);
  }

  createOrUpdateIndexer(
    indexerName: string,
    body: Indexer,
    options: RequestOptions = {}
  ): Promise<Indexer> {
    return this.call(
      "Indexers_CreateOrUpdate",
      { indexerName },
      { ...SearchServiceClient.PUT_HEADERS, ...options, body }
    );
  }

  resetIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    return this.call("Indexers_Reset", { indexerName }, options);
  }

  runIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    return this.call("Indexers_Run", { indexerName }, options);
  }

  getIndexerStatus(indexerName: string, options: RequestOptions = {}): Promise<IndexerExecutionInfo> {
    return this.call("Indexers_GetStatus", { indexerName }, options);
  }

  listIndexes(options: ListIndexesOptions = {}): Promise<IndexListResult> {
    return this.call("Indexes_List", {}, { ...options, query: { "$select": options.select } });
  }

  createIndex(body: Index, options: RequestOptions = {}): Promise<Index> {
    return this.call("Indexes_Create", {}, { ...options, body });
  }

  deleteIndex(indexName: string, options: RequestOptions = {}): Promise<void> {
    return this.call("Indexes_Delete", { indexName }, options);
  }

  getIndex(indexName: string, options: RequestOptions = {}): Promise<Index> {
    return this.call("Indexes_Get", { indexName }, options);
  }

  createOrUpdateIndex(
    indexName: string,
    body: Index,
    options: UpdateIndexOptions = {}
  ): Promise<Index> {
    const query: Record<string, QueryValue> = { allowIndexDowntime: options.allowIndexDowntime };
    return this.call(
      "Indexes_CreateOrUpdate",
      { indexName },
      { ...SearchServiceClient.PUT_HEADERS, ...options, body, query }
    );
  }

  analyzeIndex(
    indexName: string,
    body: AnalyzeRequest,
    options: RequestOptions = {}
  ): Promise<AnalyzeResult> {
    return this.call("Indexes_Analyze", { indexName }, { ...options, body });
  }

  getIndexStatistics(
    indexName: string,
    options: RequestOptions = {}
  ): Promise<IndexGetStatisticsResult> {
    return this.call("Indexes_GetStatistics", { indexName }, options);
  }

  getServiceStatistics(options: RequestOptions = {}): Promise<ServiceStatistics> {
    return this.call("GetServiceStatistics", {}, options);
  }

  listSkillsets(options: RequestOptions = {}): Promise<SkillsetListResult> {
    return this.call("Skillsets_List", {}, options);
  }

  createSkillset(body: Skillset, options: RequestOptions = {}): Promise<Skillset> {
    return this.call("Skillsets_Create", {}, { ...options, body });
  }

  deleteSkillset(skillsetName: string, options: RequestOptions = {}): Promise<void> {
    return this.call("Skillsets_Delete", { skillsetName }, options);
  }

  getSkillset(skillsetName: string, options: RequestOptions = {}): Promise<Skillset> {
    return this.call("Skillsets_Get", { skillsetName }, options);
  }

  createOrUpdateSkillset(
    skillsetName: string,
    body: Skillset,
    options: RequestOptions = {}
  ): Promise<Skillset> {
    return this.call(
      "Skillsets_CreateOrUpdate",
      { skillsetName },
      { ...SearchServiceClient.PUT_HEADERS, ...options, body }
    );
  }

  listSynonymMaps(options: RequestOptions = {}): Promise<SynonymMapListResult> {
    return this.call("SynonymMaps_List", {}, options);
  }

  createSynonymMap(body: SynonymMap, options: RequestOptions = {}): Promise<SynonymMap> {
    return this.call("SynonymMaps_Create", {}, { ...options, body });
  }

  deleteSynonymMap(synonymMapName: string, options: RequestOptions = {}): Promise<void> {
    return this.call("SynonymMaps_Delete", { synonymMapName }, options);
  }

  getSynonymMap(synonymMapName: string, options: RequestOptions = {}): Promise<SynonymMap> {
    return this.call("SynonymMaps_Get", { synonymMapName }, options);
  }

  createOrUpdateSynonymMap(
    synonymMapName: string,
    body: SynonymMap,
    options: RequestOptions = {}
  ): Promise<SynonymMap> {
    return this.call(
      "SynonymMaps_CreateOrUpdate",
      { synonymMapName },
      { ...SearchServiceClient.PUT_HEADERS, ...options, body }
    );
  }
}

/** Convenience factory mirroring `new SearchServiceClient(options)`. */
export function createClient(options: ClientOptions = {}): SearchServiceClient {
  return new SearchServiceClient(options);
}

export { createCoreClient };
