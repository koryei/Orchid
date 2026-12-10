export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  pathSegment,
} from "./client";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  GetPrefixQuery,
  IPVersion,
  IpTag,
  PrefixParams,
  ProvisioningState,
  PublicIPPrefix,
  PublicIPPrefixListResult,
  PublicIPPrefixPropertiesFormat,
  PublicIPPrefixSku,
  QueryValue,
  ReferencedPublicIpAddress,
  RequestOptions,
  ResourceBase,
  ResourceGroupParams,
  SubResource,
  Tags,
  TagsObject,
} from "./client";
export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "./mcp";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";
