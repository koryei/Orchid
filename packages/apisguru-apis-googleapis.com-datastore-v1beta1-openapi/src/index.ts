export {
  DatastoreAdminClient,
  DatastoreApiError,
  SDK_ENDPOINTS,
  DEFAULT_BASE_URL,
  createClient,
  fillPath,
} from "./client";

export type {
  DatastoreAdminClientConfig,
  EndpointSpec,
  GoogleDatastoreAdminV1beta1EntityFilter,
  GoogleDatastoreAdminV1beta1ExportEntitiesRequest,
  GoogleDatastoreAdminV1beta1ImportEntitiesRequest,
  GoogleDatastoreAdminV1beta1Progress,
  GoogleLongrunningOperation,
  JsonObject,
  ProjectPathParams,
  RequestOptions,
  SdkEndpoint,
  Status,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
