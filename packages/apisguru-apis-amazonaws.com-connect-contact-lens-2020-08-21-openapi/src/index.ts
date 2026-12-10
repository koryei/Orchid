export {
  ANALYSIS_SEGMENTS_PATH,
  ContactLensApiError,
  ContactLensClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery } from "./query";
export { resolveSameOrigin } from "./url";

export type {
  Categories,
  CategoryDetails,
  CategoryName,
  CharacterOffset,
  CharacterOffsets,
  ContactId,
  ContactLensClientConfig,
  EndpointSpec,
  InstanceId,
  IssueDetected,
  IssuesDetected,
  JsonObject,
  ListRealtimeContactAnalysisSegmentsRequest,
  ListRealtimeContactAnalysisSegmentsResponse,
  MatchedCategories,
  MatchedDetails,
  MaxResults,
  NextToken,
  OffsetMillis,
  OperationId,
  ParticipantId,
  ParticipantRole,
  PointOfInterest,
  PointsOfInterest,
  RealtimeContactAnalysisSegment,
  RealtimeContactAnalysisSegments,
  RequestOptions,
  SentimentValue,
  Transcript,
  TranscriptContent,
  TranscriptId,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
