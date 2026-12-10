export {
  ApiError,
  DEFAULT_BASE_URL,
  HptechBoardClient,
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
  DiplomaCertificateInput,
  MCP_TOOLS,
  createDiplomaCertificateTool,
  findTool,
  type McpTool,
} from "./mcp.js";
