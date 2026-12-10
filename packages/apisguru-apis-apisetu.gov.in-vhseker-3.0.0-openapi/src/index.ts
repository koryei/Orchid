export {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  VhseKeralaSdkClient,
  ApiError,
  DEFAULT_BASE_URL,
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
  VocationalHigherSecondaryCertificateInput,
  MCP_TOOLS,
  createVocationalHigherSecondaryCertificateTool,
  findTool,
  type VhseKeralaMcpTool,
  type McpTool,
} from "./mcp.js";
