export {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  JuitSdkClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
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
  DegreeCertificateInput,
  MCP_TOOLS,
  createDegreeCertificateTool,
  findTool,
  type JuitMcpTool,
  type McpTool,
} from "./mcp.js";
