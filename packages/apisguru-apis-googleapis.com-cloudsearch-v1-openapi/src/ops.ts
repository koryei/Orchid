/**
 * Operation surface of the Google Cloud Search SDK v1: one thin method per
 * OpenAPI operation, all delegating to the shared {@link Ops.request}
 * transport implemented by `CloudSearchClient`.
 */
import type {
  CustomerSettings,
  DataSource,
  Item,
  JsonObject,
  ListDataSourceResponse,
  ListOperationsResponse,
  ListQuerySourcesResponse,
  ListSearchApplicationsResponse,
  Media,
  Operation,
  Schema,
  SearchApplication,
  SearchRequest,
  SearchResponse,
  SuggestRequest,
  SuggestResponse,
} from "./types";

/** Query string values accepted by the transport. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Date range accepted by the stats endpoints. */
export interface DateRangeParams {
  fromDay?: number;
  fromMonth?: number;
  fromYear?: number;
  toDay?: number;
  toMonth?: number;
  toYear?: number;
}

/** Wire names for `debugOptions.enableDebugging`. */
const DEBUG = { enableDebugging: "debugOptions.enableDebugging" };

/** Wire names for the query request options. */
const REQ = {
  enableDebugging: "requestOptions.debugOptions.enableDebugging",
  languageCode: "requestOptions.languageCode",
  searchApplicationId: "requestOptions.searchApplicationId",
  timeZone: "requestOptions.timeZone",
};

/** Wire names for the stats date range. */
const RANGE = {
  fromDay: "fromDate.day",
  fromMonth: "fromDate.month",
  fromYear: "fromDate.year",
  toDay: "toDate.day",
  toMonth: "toDate.month",
  toYear: "toDate.year",
};

/** Compacts a parameter bag into a query object, dropping `undefined` values. */
function q(bag: object, map: Record<string, string> = {}): QueryParams {
  const out: QueryParams = {};
  for (const [key, value] of Object.entries(bag)) {
    if (value !== undefined) {
      out[map[key] ?? key] = value as string | number | boolean;
    }
  }
  return out;
}

/** Every Cloud Search operation, expressed against one shared transport. */
export abstract class Ops {
  /** Sends one request; implemented by the concrete client. */
  abstract request<T>(method: string, pathTemplate: string, opts?: RequestOptions): Promise<T>;

  /** `POST /v1/debug/{name}/items:searchByViewUrl` */
  debugSearchItemsByViewUrl(name: string, body: JsonObject): Promise<JsonObject> {
    return this.request("POST", "/v1/debug/{name}/items:searchByViewUrl", { pathParams: { name }, body });
  }

  /** `POST /v1/debug/{name}:checkAccess` */
  debugCheckAccess(name: string, body: JsonObject, enableDebugging?: boolean): Promise<JsonObject> {
    return this.request("POST", "/v1/debug/{name}:checkAccess", {
      pathParams: { name },
      query: { "debugOptions.enableDebugging": enableDebugging },
      body,
    });
  }

  /** `GET /v1/debug/{parent}/items:forunmappedidentity` */
  debugListItemsForUnmappedIdentity(
    parent: string,
    p: {
      enableDebugging?: boolean;
      groupResourceName?: string;
      pageSize?: number;
      pageToken?: string;
      userResourceName?: string;
    } = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1/debug/{parent}/items:forunmappedidentity", {
      pathParams: { parent },
      query: q(p, DEBUG),
    });
  }

  /** `GET /v1/debug/{parent}/unmappedids` */
  debugListUnmappedIdentities(
    parent: string,
    p: { enableDebugging?: boolean; pageSize?: number; pageToken?: string; resolutionStatusCode?: string } = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1/debug/{parent}/unmappedids", { pathParams: { parent }, query: q(p, DEBUG) });
  }

  /** `DELETE /v1/indexing/{name}` */
  deleteItem(
    name: string,
    p: { connectorName?: string; enableDebugging?: boolean; mode?: string; version?: string } = {}
  ): Promise<Operation> {
    return this.request("DELETE", "/v1/indexing/{name}", { pathParams: { name }, query: q(p, DEBUG) });
  }

  /** `GET /v1/indexing/{name}` */
  getItem(name: string, p: { connectorName?: string; enableDebugging?: boolean } = {}): Promise<Item> {
    return this.request("GET", "/v1/indexing/{name}", { pathParams: { name }, query: q(p, DEBUG) });
  }

  /** `GET /v1/indexing/{name}/items` */
  listItems(
    name: string,
    p: { brief?: boolean; connectorName?: string; enableDebugging?: boolean; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v1/indexing/{name}/items", { pathParams: { name }, query: q(p, DEBUG) });
  }

  /** `POST /v1/indexing/{name}/items:deleteQueueItems` */
  deleteQueueItems(name: string, body: JsonObject): Promise<Operation> {
    return this.request("POST", "/v1/indexing/{name}/items:deleteQueueItems", { pathParams: { name }, body });
  }

  /** `POST /v1/indexing/{name}/items:poll` */
  pollItems(name: string, body: JsonObject): Promise<JsonObject> {
    return this.request("POST", "/v1/indexing/{name}/items:poll", { pathParams: { name }, body });
  }

  /** `POST /v1/indexing/{name}/items:unreserve` */
  unreserveItems(name: string, body: JsonObject): Promise<Operation> {
    return this.request("POST", "/v1/indexing/{name}/items:unreserve", { pathParams: { name }, body });
  }

  /** `DELETE /v1/indexing/{name}/schema` */
  deleteSchema(name: string, p: { enableDebugging?: boolean } = {}): Promise<Operation> {
    return this.request("DELETE", "/v1/indexing/{name}/schema", { pathParams: { name }, query: q(p, DEBUG) });
  }

  /** `GET /v1/indexing/{name}/schema` */
  getSchema(name: string, p: { enableDebugging?: boolean } = {}): Promise<Schema> {
    return this.request("GET", "/v1/indexing/{name}/schema", { pathParams: { name }, query: q(p, DEBUG) });
  }

  /** `PUT /v1/indexing/{name}/schema` */
  updateSchema(name: string, body: JsonObject): Promise<Operation> {
    return this.request("PUT", "/v1/indexing/{name}/schema", { pathParams: { name }, body });
  }

  /** `POST /v1/indexing/{name}:index` */
  indexItem(name: string, body: JsonObject): Promise<Operation> {
    return this.request("POST", "/v1/indexing/{name}:index", { pathParams: { name }, body });
  }

  /** `POST /v1/indexing/{name}:push` */
  pushItem(name: string, body: JsonObject): Promise<Item> {
    return this.request("POST", "/v1/indexing/{name}:push", { pathParams: { name }, body });
  }

  /** `POST /v1/indexing/{name}:upload` */
  startUploadItem(name: string, body: JsonObject): Promise<JsonObject> {
    return this.request("POST", "/v1/indexing/{name}:upload", { pathParams: { name }, body });
  }

  /** `POST /v1/media/{resourceName}` */
  uploadMedia(resourceName: string, body: Blob | ArrayBuffer | string): Promise<Media> {
    return this.request("POST", "/v1/media/{resourceName}", {
      pathParams: { resourceName },
      headers: { "Content-Type": "application/octet-stream" },
      body,
    });
  }

  /** `POST /v1/query/search` */
  search(body: SearchRequest): Promise<SearchResponse> {
    return this.request("POST", "/v1/query/search", { body });
  }

  /** `GET /v1/query/sources` */
  listQuerySources(
    p: {
      pageToken?: string;
      enableDebugging?: boolean;
      languageCode?: string;
      searchApplicationId?: string;
      timeZone?: string;
    } = {}
  ): Promise<ListQuerySourcesResponse> {
    return this.request("GET", "/v1/query/sources", { query: q(p, REQ) });
  }

  /** `POST /v1/query/suggest` */
  suggest(body: SuggestRequest): Promise<SuggestResponse> {
    return this.request("POST", "/v1/query/suggest", { body });
  }

  /** `POST /v1/query:removeActivity` */
  removeActivity(body: JsonObject): Promise<JsonObject> {
    return this.request("POST", "/v1/query:removeActivity", { body });
  }

  /** `GET /v1/settings/customer` */
  getCustomerSettings(): Promise<CustomerSettings> {
    return this.request("GET", "/v1/settings/customer");
  }

  /** `PATCH /v1/settings/customer` */
  updateCustomerSettings(body: CustomerSettings, updateMask?: string): Promise<Operation> {
    return this.request("PATCH", "/v1/settings/customer", { query: { updateMask }, body });
  }

  /** `GET /v1/settings/datasources` */
  listDataSources(
    p: { enableDebugging?: boolean; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListDataSourceResponse> {
    return this.request("GET", "/v1/settings/datasources", { query: q(p, DEBUG) });
  }

  /** `POST /v1/settings/datasources` */
  createDataSource(body: DataSource): Promise<Operation> {
    return this.request("POST", "/v1/settings/datasources", { body });
  }

  /** `GET /v1/settings/searchapplications` */
  listSearchApplications(
    p: { enableDebugging?: boolean; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListSearchApplicationsResponse> {
    return this.request("GET", "/v1/settings/searchapplications", { query: q(p, DEBUG) });
  }

  /** `POST /v1/settings/searchapplications` */
  createSearchApplication(body: SearchApplication): Promise<Operation> {
    return this.request("POST", "/v1/settings/searchapplications", { body });
  }

  /** `DELETE /v1/settings/{name}` */
  deleteSearchApplication(name: string, p: { enableDebugging?: boolean } = {}): Promise<Operation> {
    return this.request("DELETE", "/v1/settings/{name}", { pathParams: { name }, query: q(p, DEBUG) });
  }

  /** `GET /v1/settings/{name}` */
  getSearchApplication(name: string, p: { enableDebugging?: boolean } = {}): Promise<SearchApplication> {
    return this.request("GET", "/v1/settings/{name}", { pathParams: { name }, query: q(p, DEBUG) });
  }

  /** `PATCH /v1/settings/{name}` */
  patchSearchApplication(name: string, body: SearchApplication, updateMask?: string): Promise<Operation> {
    return this.request("PATCH", "/v1/settings/{name}", { pathParams: { name }, query: { updateMask }, body });
  }

  /** `PUT /v1/settings/{name}` */
  updateSearchApplication(name: string, body: SearchApplication, updateMask?: string): Promise<Operation> {
    return this.request("PUT", "/v1/settings/{name}", { pathParams: { name }, query: { updateMask }, body });
  }

  /** `POST /v1/settings/{name}:reset` */
  resetSearchApplication(name: string, body: JsonObject = {}): Promise<Operation> {
    return this.request("POST", "/v1/settings/{name}:reset", { pathParams: { name }, body });
  }

  /** `GET /v1/stats/index` */
  getIndexStats(p: DateRangeParams = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/stats/index", { query: q(p, RANGE) });
  }

  /** `GET /v1/stats/index/{name}` */
  getDataSourceIndexStats(name: string, p: DateRangeParams = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/stats/index/{name}", { pathParams: { name }, query: q(p, RANGE) });
  }

  /** `GET /v1/stats/query` */
  getQueryStats(p: DateRangeParams = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/stats/query", { query: q(p, RANGE) });
  }

  /** `GET /v1/stats/query/{name}` */
  getSearchApplicationQueryStats(name: string, p: DateRangeParams = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/stats/query/{name}", { pathParams: { name }, query: q(p, RANGE) });
  }

  /** `GET /v1/stats/searchapplication` */
  getSearchApplicationStats(p: DateRangeParams = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/stats/searchapplication", { query: q(p, RANGE) });
  }

  /** `GET /v1/stats/session` */
  getSessionStats(p: DateRangeParams = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/stats/session", { query: q(p, RANGE) });
  }

  /** `GET /v1/stats/session/{name}` */
  getSearchApplicationSessionStats(name: string, p: DateRangeParams = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/stats/session/{name}", { pathParams: { name }, query: q(p, RANGE) });
  }

  /** `GET /v1/stats/user` */
  getUserStats(p: DateRangeParams = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/stats/user", { query: q(p, RANGE) });
  }

  /** `GET /v1/stats/user/{name}` */
  getSearchApplicationUserStats(name: string, p: DateRangeParams = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/stats/user/{name}", { pathParams: { name }, query: q(p, RANGE) });
  }

  /** `GET /v1/{name}` */
  getOperation(name: string): Promise<Operation> {
    return this.request("GET", "/v1/{name}", { pathParams: { name } });
  }

  /** `GET /v1/{name}/lro` */
  listOperations(
    name: string,
    p: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListOperationsResponse> {
    return this.request("GET", "/v1/{name}/lro", { pathParams: { name }, query: q(p) });
  }

  /** `POST /v1:initializeCustomer` */
  initializeCustomer(body: JsonObject = {}): Promise<Operation> {
    return this.request("POST", "/v1:initializeCustomer", { body });
  }
}
