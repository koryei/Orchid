export {
  API_KEY_HEADER,
  ApiError,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  HsbteClient,
  SDK_ENDPOINTS,
  createClient,
  type AcademicCertificate,
  type CertificateRequest,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
  type ConsentData,
  type ErrorDetail,
  type MarksheetParams,
  type SdkEndpoint,
  type Subject,
} from "./client.js";

export {
  ConsentArtifactInput,
  MCP_TOOLS,
  MarksheetInput,
  MarksheetParamsInput,
  createMarksheetTool,
  findTool,
  type McpTool,
} from "./mcp.js";
