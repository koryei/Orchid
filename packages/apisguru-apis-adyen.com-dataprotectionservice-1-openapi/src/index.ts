export {
  DataProtectionClient,
  DataProtectionError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type SDKConfig,
  type SDKEndpoint,
  type ServiceError,
  type SubjectErasureByPspReferenceRequest,
  type SubjectErasureResponse,
  type SubjectErasureResult,
} from "./client";

export {
  MCP_TOOLS,
  createMcpTools,
  findTool,
  subjectErasureInput,
  type MCPTool,
} from "./mcp";
