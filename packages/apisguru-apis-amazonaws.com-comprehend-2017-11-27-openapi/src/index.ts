/**
 * Public entry point of the Amazon Comprehend (2017-11-27) SDK package.
 *
 * Re-exports the SDK client, the generated endpoint manifest, the typed
 * response models and the semantic MCP server that wraps every operation.
 */
export {
  ComprehendApiError,
  ComprehendClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATIONS,
  SDK_ENDPOINTS,
  SERVICE_NAME,
  SERVICE_TARGET_PREFIX,
  appendQuery,
  assertSafeHeader,
  createClient,
  jsonDepth,
  methodName,
  resolveSameOrigin,
  sanitizeErrorBody,
  sanitizeJson,
  signRequest,
} from "./client";

export { MAX_BACKOFF_MS, MAX_RESPONSE_BYTES, MAX_SAFE_DEPTH } from "@factory/core/aws-json-hardening";
export {
  encodePathParamStrict as encodePathParam,
  fillStrictPath as fillPath,
  redactSecret,
} from "@factory/core/aws-json-hardening";
export { splitTemplate } from "@factory/core/origin-lock";

export type {
  AwsCredentials,
  BatchItemError,
  BatchResponse,
  ComprehendApi,
  ComprehendClientConfig,
  DetectDominantLanguageResponse,
  DetectEntitiesResponse,
  DetectPiiEntitiesResponse,
  DetectSentimentResponse,
  DetectSyntaxResponse,
  DominantLanguage,
  EndpointSpec,
  Entity,
  JobResponse,
  JsonObject,
  ListResponse,
  OperationId,
  OperationMethods,
  PartOfSpeechTag,
  PiiEntity,
  QueryParams,
  QueryValue,
  RequestOptions,
  SdkMethod,
  SentimentScore,
  SyntaxToken,
  TemplateParts,
} from "./client";

export {
  MAX_PAYLOAD_DEPTH,
  MCP_TOOLS,
  callTool,
  describeIssues,
  findTool,
  getSharedClient,
  listTools,
  parseToolInput,
} from "./mcp";

export type { McpTool } from "./mcp";
