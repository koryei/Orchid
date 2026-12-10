/**
 * Public entry point for the Azure CertificateRegistrationProvider SDK and
 * MCP server.
 */
export {
  API_VERSION,
  CertificateRegistrationApiError,
  CertificateRegistrationProviderClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  AppServiceErrorDetails,
  AppServiceErrorResponse,
  CertificateRegistrationProviderClientOptions,
  CsmOperationCollection,
  CsmOperationDescription,
  CsmOperationDisplay,
  CsmOperationProperties,
  ListOperationsQuery,
  LogSpecification,
  MetricAvailability,
  MetricDimension,
  MetricSpecification,
  RequestOptions,
  SdkEndpoint,
  ServiceSpecification,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
