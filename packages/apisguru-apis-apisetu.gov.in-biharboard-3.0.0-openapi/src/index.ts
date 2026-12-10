export {
  ApiError,
  BiharBoardClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type ApiErrorBody,
  type AuthOptions,
  type CertificateFormat,
  type CertificateParameters,
  type CertificateRequest,
  type CertificateResponse,
  type ClientOptions,
  type ConsentArtifact,
  type ConsentPermission,
  type RetryOptions,
  type SdkEndpoint,
} from "./client.js";

export {
  ClassXMarksheetInput,
  ClassXProvisionalCertificateInput,
  MCP_TOOLS,
  createClassXMarksheetTool,
  createClassXProvisionalCertificateTool,
  findTool,
  type McpTool,
} from "./mcp.js";
