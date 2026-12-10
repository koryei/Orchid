export {
  CloudSearchApiError,
  CloudSearchDomainClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  SEARCH_PATH,
  SUGGEST_PATH,
  UPLOAD_DOCUMENTS_PATH,
  createClient,
  splitEndpointPath,
} from "./client";

export type {
  Bucket,
  BucketInfo,
  CloudSearchDomainClientConfig,
  DocumentContentType,
  DocumentServiceWarning,
  EndpointSpec,
  Facets,
  FieldStats,
  Hit,
  Hits,
  JsonObject,
  QueryParams,
  QueryParser,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
  SearchParams,
  SearchResponse,
  Stats,
  StatusInfo,
  SuggestModel,
  SuggestParams,
  SuggestResponse,
  SuggestionMatch,
  UploadDocumentsParams,
  UploadDocumentsResponse,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
