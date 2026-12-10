export {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  UiicSdkClient,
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
  MCP_TOOLS,
  CarPolicyInput,
  TwoWheelerPolicyInput,
  createCarPolicyTool,
  createTwoWheelerPolicyTool,
  findTool,
  type UiicMcpTool,
  type McpTool,
} from "./mcp.js";
