export {
  AirlineCodeLookupClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type Airline,
  type AirlinesCollection,
  type ClientOptions,
  type CollectionLinks,
  type CollectionMeta,
  type ErrorPayload,
  type GetAirlinesParams,
  type Issue,
  type IssueSource,
  type RetryOptions,
  type SdkEndpoint,
} from "./client.js";

export {
  GetAirlinesInput,
  MCP_TOOLS,
  createGetAirlinesTool,
  findTool,
  type McpTool,
} from "./mcp.js";
