export {
  ApiError,
  DnsClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export type {
  CallOptions,
  Change,
  ClientOptions,
  DnsKey,
  EndpointSpec,
  FetchLike,
  IamPolicy,
  JsonObject,
  JsonValue,
  ListResponse,
  ManagedZone,
  Operation,
  PathValue,
  Policy,
  Project,
  QueryValue,
  Quota,
  ResourceRecordSet,
  ResponsePolicy,
  ResponsePolicyRule,
  TestIamPermissionsResponse,
} from "./client";

export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "./mcp";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";
