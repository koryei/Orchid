/**
 * Public entry point for the Google Cloud Text-to-Speech API v1beta1 SDK and
 * semantic MCP server.
 */
export {
  TextToSpeechClient,
  TextToSpeechApiError,
  SDK_ENDPOINTS,
  buildUrl,
  encodeResourceName,
} from "./client";
export type {
  SdkEndpoint,
  TextToSpeechClientOptions,
  RequestOptions,
  QueryParams,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type {
  AudioConfig,
  CustomVoiceParams,
  GoogleStandardQueryParams,
  ListOperationsResponse,
  ListVoicesResponse,
  Operation,
  Status,
  SynthesisInput,
  SynthesizeLongAudioMetadata,
  SynthesizeLongAudioRequest,
  SynthesizeSpeechRequest,
  SynthesizeSpeechResponse,
  Timepoint,
  Voice,
  VoiceSelectionParams,
} from "./types";
