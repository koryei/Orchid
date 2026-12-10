export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  KinesisVideoMediaApiError,
  KinesisVideoMediaClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { resolveSameOrigin } from "./url";

export type {
  ContinuationToken,
  EndpointSpec,
  FragmentNumberString,
  GetMediaInput,
  GetMediaOutput,
  JsonObject,
  KinesisVideoMediaClientConfig,
  Payload,
  RequestOptions,
  ResourceARN,
  SdkEndpoint,
  StartSelector,
  StartSelectorType,
  StreamName,
  Timestamp,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
