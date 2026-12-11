/**
 * Public entry point for the Azure API Management (User) SDK and MCP server.
 */
export {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  ClientConfig,
  CreateOrUpdateUserQuery,
  DeleteUserQuery,
  EndpointSpec,
  EntityTag,
  ErrorResponse,
  FetchLike,
  GenerateSsoUrlResult,
  GroupCollection,
  GroupContract,
  HttpMethod,
  Json,
  PagedQuery,
  QueryParams,
  QueryValue,
  RequestOptions,
  SendConfirmationQuery,
  SubscriptionCollection,
  SubscriptionContract,
  UserCollection,
  UserContract,
  UserCreateParameters,
  UserIdentityCollection,
  UserIdentityContract,
  UserListQuery,
  UserTokenParameters,
  UserTokenResult,
  UserUpdateParameters,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
