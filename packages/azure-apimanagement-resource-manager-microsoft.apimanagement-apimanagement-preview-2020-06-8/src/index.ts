export {
  ApiError,
  ApiManagementClient,
  AZURE_MANAGEMENT_BASE_URL,
  DEFAULT_API_VERSION,
  PRODUCTS_BY_TAGS_PATH,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type ClientOptions,
  type ErrorBody,
  type ProductListByTagsParams,
  type RetryOptions,
  type SdkEndpoint,
  type TagResourceCollection,
  type TagResourceCollectionItem,
  type TagResourceContractProperties,
} from "./client.js";

export {
  MCP_TOOLS,
  ProductListByTagsInput,
  createProductListByTagsTool,
  findTool,
  type McpTool,
} from "./mcp.js";
