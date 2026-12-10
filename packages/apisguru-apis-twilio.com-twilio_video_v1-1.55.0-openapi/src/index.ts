/**
 * Public entry point for the Twilio Video SDK and semantic MCP server.
 */
export {
  ApiError,
  SDK_ENDPOINTS,
  TwilioVideoClient,
  buildUrl,
  createClient,
  encodeForm,
} from "./client.js";

export type {
  ClientConfig,
  CompositionHookParams,
  CompositionMediaParams,
  CompositionParams,
  DateRangeQuery,
  EndpointSpec,
  FetchLike,
  FormParams,
  FormValue,
  HttpMethod,
  Json,
  ListCompositionHooksParams,
  ListCompositionsParams,
  ListParticipantsParams,
  ListRecordingsParams,
  ListRoomRecordingsParams,
  ListRoomsParams,
  ListResponse,
  ListTracksParams,
  PageMeta,
  PageQuery,
  ParticipantUpdateParams,
  QueryParams,
  QueryValue,
  RequestOptions,
  RoomParams,
  RoomUpdateParams,
  RulesParams,
  StorageSettingsParams,
  VideoResource,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
