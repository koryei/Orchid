/**
 * Public entry point for the Google Cloud Natural Language SDK and MCP server.
 */
export {
  ApiError,
  DEFAULT_BASE_URL,
  LanguageClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  AnalyzeEntitiesRequest,
  AnalyzeEntitiesResponse,
  AnalyzeEntitySentimentRequest,
  AnalyzeEntitySentimentResponse,
  AnalyzeSentimentRequest,
  AnalyzeSentimentResponse,
  AnalyzeSyntaxRequest,
  AnalyzeSyntaxResponse,
  AnnotateTextRequest,
  AnnotateTextRequestFeatures,
  AnnotateTextResponse,
  BoilerplateHandling,
  ClassificationCategory,
  ClassificationModelOptions,
  ClassificationModelOptionsV1Model,
  ClassificationModelOptionsV2Model,
  ClassifyTextRequest,
  ClassifyTextResponse,
  ClientConfig,
  ContentCategoriesVersion,
  DependencyEdge,
  DependencyLabel,
  Document,
  DocumentType,
  EncodingType,
  EndpointSpec,
  Entity,
  EntityMention,
  EntityMentionType,
  EntityType,
  FetchLike,
  HttpMethod,
  Json,
  ModerateTextRequest,
  ModerateTextResponse,
  PartOfSpeech,
  QueryValue,
  RequestOptions,
  Sentence,
  Sentiment,
  Status,
  SystemParams,
  TextSpan,
  Token,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
