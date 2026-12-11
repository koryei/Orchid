export {
  API_VERSION,
  ApiError,
  ApiManagementContentClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "./client";
export type {
  AuthToken,
  ClientConfig,
  ConditionalOptions,
  EndpointSpec,
  EntityTag,
  PathParams,
  RequestOptions,
  ResponseMeta,
} from "./client";

export {
  MCP_TOOLS,
  callTool,
  contentItemContractSchema,
  contentItemScopeSchema,
  contentTypeContractSchema,
  contentTypePropertySchema,
  contentTypeScopeSchema,
  createMcpServer,
  createOrUpdateContentItemSchema,
  createOrUpdateContentTypeSchema,
  deleteContentItemSchema,
  deleteContentTypeSchema,
  findTool,
  serviceScopeSchema,
} from "./mcp";
export type { McpServer, McpTool } from "./mcp";

export type {
  ContentItemCollection,
  ContentItemContract,
  ContentTypeCollection,
  ContentTypeContract,
  ContentTypeProperty,
  ErrorDetail,
  ErrorResponse,
} from "./types";
