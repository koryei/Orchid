/**
 * Public entry point for the Azure API Management certificate SDK and MCP server.
 */
export {
  ApiError,
  ApiManagementCertificateClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  CertificateCollection,
  CertificateContract,
  CertificateContractProperties,
  CertificateCreateOrUpdateParameters,
  CertificateCreateOrUpdateProperties,
  CertificateListQuery,
  ClientConfig,
  EndpointSpec,
  EntityTag,
  ErrorBody,
  ErrorResponse,
  FetchLike,
  HttpMethod,
  Json,
  QueryParams,
  QueryValue,
  RequestOptions,
  Resource,
  ServiceParams,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
