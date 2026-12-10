export {
  ApiError,
  SDK_ENDPOINTS,
  WeatherClient,
  createClient,
  type ClientOptions,
  type GetWeatherParams,
  type RetryOptions,
  type SdkEndpoint,
  type WeatherInfo,
} from "./client.js";

export {
  GetWeatherInput,
  MCP_TOOLS,
  createGetWeatherTool,
  findTool,
  type McpTool,
} from "./mcp.js";
