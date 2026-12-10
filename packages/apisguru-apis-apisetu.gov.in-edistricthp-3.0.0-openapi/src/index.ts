export {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  EdistrictHpSdkClient,
  ApiError,
  DEFAULT_BASE_URL,
  OPERATIONS,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
  type AuthParams,
  type CertificateParameters,
  type CertificateRequest,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
  type ErrorBody,
  type RetryOptions,
  type SdkEndpoint,
} from "./client.js";

export {
  CertificateInput,
  MCP_TOOLS,
  createCertificateTool,
  findTool,
  type EdistrictHpMcpTool,
  type McpTool,
} from "./mcp.js";
