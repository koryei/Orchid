/**
 * Public entry point for the Google Cloud Recommender API v1 SDK and MCP server.
 */
export {
  RecommenderClient,
  RecommenderApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  CostProjection,
  GoogleCommonParams,
  GoogleTypeMoney,
  Impact,
  Insight,
  InsightRecommendationReference,
  InsightStateInfo,
  ListInsightsResponse,
  ListParams,
  ListRecommendationsResponse,
  MarkInsightAcceptedRequest,
  MarkRecommendationClaimedRequest,
  MarkRecommendationDismissedRequest,
  MarkRecommendationFailedRequest,
  MarkRecommendationSucceededRequest,
  Operation,
  OperationGroup,
  QueryParams,
  Recommendation,
  RecommendationContent,
  RecommendationInsightReference,
  RecommendationStateInfo,
  RecommenderClientOptions,
  RecommenderConfig,
  RecommenderGenerationConfig,
  ReliabilityProjection,
  RequestOptions,
  SdkEndpoint,
  SecurityProjection,
  SustainabilityProjection,
  UpdateConfigParams,
  ValueMatcher,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
