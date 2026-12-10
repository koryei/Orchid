export {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  DuexamSdkClient,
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
  type DegreeCertificateInput as DegreeCertificateInputType,
  type McpTool,
} from "./mcp.js";
