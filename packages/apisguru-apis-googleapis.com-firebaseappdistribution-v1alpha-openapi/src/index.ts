/**
 * Public entry point for the Firebase App Distribution SDK and MCP server.
 */
export {
  ApiError,
  FirebaseAppDistributionClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  AabCertificate,
  AabState,
  App,
  AppCrash,
  AppView,
  ClientConfig,
  CreateReleaseNotesRequest,
  CreateReleaseNotesResponse,
  DeviceExecution,
  DeviceTestState,
  EnableAccessOnReleaseRequest,
  EnableAccessOnReleaseResponse,
  EndpointSpec,
  FetchLike,
  GetReleaseByUploadHashResponse,
  GetTesterUdidsResponse,
  GetUploadStatusResponse,
  HttpMethod,
  Json,
  Jwt,
  ListReleaseTestsResponse,
  LoginCredential,
  LoginCredentialFieldHints,
  ProvisionAppResponse,
  QueryParams,
  QueryValue,
  Release,
  ReleaseNotes,
  ReleaseTest,
  RequestOptions,
  RoboCrawler,
  RoboStats,
  TesterUdid,
  TestConfig,
  TestDevice,
  UploadErrorCode,
  UploadStatus,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
