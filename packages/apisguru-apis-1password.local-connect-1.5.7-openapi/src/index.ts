/**
 * Public entry point of the 1Password Connect SDK and MCP server.
 */
export {
  ApiError,
  ConnectClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "./client";
export type {
  AuthToken,
  ConnectClientConfig,
  EndpointSpec,
  RawResponse,
  RequestOptions,
} from "./client";
export {
  MCP_TOOLS,
  callTool,
  createMcpServer,
  findTool,
} from "./mcp";
export type { McpServer, McpTool } from "./mcp";
export type {
  ApiRequest,
  ErrorResponse,
  Field,
  File,
  FullItem,
  GeneratorRecipe,
  HealthReport,
  Item,
  Patch,
  PatchOperation,
  ServiceDependency,
  Vault,
} from "./types";
