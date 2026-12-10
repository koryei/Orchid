/**
 * Public entry point for the Google Cloud Network Services API v1 SDK and MCP
 * server.
 */
export {
  API_BASE_URL,
  NetworkServicesClient,
  NetworkServicesError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  CancelOperationRequest,
  Empty,
  EndpointPolicy,
  Gateway,
  GrpcRoute,
  HttpRoute,
  JsonObject,
  JsonValue,
  LbRouteExtension,
  LbTrafficExtension,
  ListLocationsResponse,
  ListOperationsResponse,
  ListParams,
  Mesh,
  NetworkServicesClientOptions,
  Operation,
  Policy,
  RequestOptions,
  Resource,
  SdkEndpoint,
  ServiceBinding,
  ServiceLbPolicy,
  SetIamPolicyRequest,
  TcpRoute,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  TlsRoute,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
