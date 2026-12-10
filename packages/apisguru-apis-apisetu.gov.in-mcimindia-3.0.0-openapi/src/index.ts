export {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  McimIndiaSdkClient,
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
  CertificateInput,
  MCP_TOOLS,
  createIdCardTool,
  createPharmacistRegistrationCertificateTool,
  findTool,
  type McimIndiaMcpTool,
  type McpTool,
} from "./mcp.js";
