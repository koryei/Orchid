export {
  ApiError,
  HaryanaTransportClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export type {
  CertificateFormat,
  CertificateRequestBase,
  CertificateResponse,
  ClientOptions,
  ConsentArtifact,
  DrivingLicenseParameters,
  DrivingLicenseRequest,
  EndpointSpec,
  FetchLike,
  QueryValue,
  RequestOptions,
  VehicleRegistrationParameters,
  VehicleRegistrationRequest,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "./mcp";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "./mcp";
