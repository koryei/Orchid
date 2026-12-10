export {
  KinesisVideoSignalingClient,
  KinesisVideoSignalingApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  SERVICE_NAME,
  createClient,
} from "./client";

export { appendQuery, resolveSameOrigin } from "./url";

export type {
  ClientId,
  EndpointSpec,
  GetIceServerConfigRequest,
  GetIceServerConfigResponse,
  IceServer,
  IceServerService,
  JsonObject,
  KinesisVideoSignalingClientConfig,
  MessagePayload,
  Password,
  RequestOptions,
  ResourceARN,
  SdkEndpoint,
  SendAlexaOfferToMasterRequest,
  SendAlexaOfferToMasterResponse,
  Uri,
  Username,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
