export {
  ApiError,
  EcowetterClient,
  MAX_RANGE_DAYS,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type HistoryParams,
  type RetryOptions,
  type SdkEndpoint,
  type WeatherDay,
  type WeatherHistory,
  type WeatherHour,
  type WeatherNormal,
  type WeatherStation,
} from "./client.js";

export {
  GetHistoryInput,
  MCP_TOOLS,
  createGetHistoryTool,
  findTool,
  type McpTool,
} from "./mcp.js";
