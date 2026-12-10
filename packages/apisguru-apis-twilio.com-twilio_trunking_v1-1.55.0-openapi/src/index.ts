/**
 * Public entry point for the Twilio Trunking SDK and MCP server.
 */
export {
  ApiError,
  SDK_ENDPOINTS,
  TwilioTrunkingClient,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  ClientConfig,
  CredentialList,
  CredentialListPage,
  EndpointSpec,
  FetchLike,
  FormBody,
  FormValue,
  HttpMethod,
  IpAccessControlList,
  IpAccessControlListPage,
  Json,
  Meta,
  OriginationUrl,
  OriginationUrlForm,
  OriginationUrlPage,
  PageQuery,
  PhoneNumber,
  PhoneNumberPage,
  QueryParams,
  Recording,
  RecordingForm,
  RequestOptions,
  Trunk,
  TrunkForm,
  TrunkPage,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
