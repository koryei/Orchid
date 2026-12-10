export {
  ApiError,
  HotelNameAutocompleteClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type ErrorPayload,
  type GetHotelsParams,
  type HotelLocation,
  type HotelNameAutocompleteResponse,
  type HotelSubType,
  type Issue,
  type IssueSource,
  type LocationAddress,
  type LocationGeoCode,
  type RetryOptions,
  type SdkEndpoint,
} from "./client.js";

export {
  GetHotelsInput,
  MCP_TOOLS,
  createGetHotelsTool,
  findTool,
  type McpTool,
} from "./mcp.js";
