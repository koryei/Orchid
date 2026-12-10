/**
 * Amazon Cloud Directory (2017-01-11) SDK and MCP server.
 *
 * Re-exports the zero-dependency client, its types and the semantic MCP tools.
 */
export {
  API_PREFIX,
  CloudDirectoryApiError,
  CloudDirectoryClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
} from "./client";
export type {
  Arn,
  AttributeKey,
  AttributeKeyAndValue,
  AttributeName,
  AttributeNameAndValue,
  CloudDirectoryClientConfig,
  CloudDirectoryRequests,
  CloudDirectoryResponses,
  ConsistencyLevel,
  ConsistencyRequestOptions,
  DirectoryConsistencyRequestOptions,
  DirectoryRequestOptions,
  EndpointSpec,
  FacetName,
  JsonObject,
  NextToken,
  ObjectIdentifier,
  ObjectReference,
  OperationId,
  OperationResponse,
  RequestOptions,
  SchemaFacet,
  Tag,
  TypedAttributeValue,
  TypedLinkFacet,
  TypedLinkName,
  TypedLinkSchemaAndFacetName,
  TypedLinkSpecifier,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool } from "./mcp";
export { appendQuery } from "./query";
export type { QueryValue } from "./query";
export { resolveUrl, splitPathFragment } from "./url";
