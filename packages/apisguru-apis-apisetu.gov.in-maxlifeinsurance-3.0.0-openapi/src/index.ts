export {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  MaxLifeInsuranceSdkClient,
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
  LifeInsuranceCertificateInput,
  MCP_TOOLS,
  createLifeInsuranceCertificateTool,
  findTool,
  type MaxLifeInsuranceMcpTool,
  type McpTool,
} from "./mcp.js";
