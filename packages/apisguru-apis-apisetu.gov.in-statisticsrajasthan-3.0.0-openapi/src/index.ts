export {
  ApiError,
  RajasthanStatisticsClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";
export type {
  BirthCertificateParameters,
  BirthCertificateRequest,
  CertificateFormat,
  CertificateRequestBase,
  CertificateResponse,
  ClientOptions,
  ConsentArtifact,
  DeathCertificateRequest,
  EndpointSpec,
  FetchLike,
  MarriageCertificateRequest,
  QueryValue,
  RegistrationParameters,
  RequestOptions,
} from "./client";
export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "./mcp";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";
