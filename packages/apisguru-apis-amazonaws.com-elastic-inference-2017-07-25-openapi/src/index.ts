export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  ElasticInferenceApiError,
  ElasticInferenceClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery, expandPath } from "./query";
export type { QueryValue } from "./query";
export { resolveSameOrigin } from "./url";

export type {
  AcceleratorHealthStatus,
  AcceleratorId,
  AcceleratorType,
  AcceleratorTypeName,
  AcceleratorTypeOffering,
  AvailabilityZone,
  DescribeAcceleratorOfferingsRequest,
  DescribeAcceleratorOfferingsResponse,
  DescribeAcceleratorTypesResponse,
  DescribeAcceleratorsRequest,
  DescribeAcceleratorsResponse,
  ElasticInferenceAccelerator,
  ElasticInferenceAcceleratorHealth,
  ElasticInferenceClientConfig,
  EmptyResult,
  EndpointSpec,
  Filter,
  FilterName,
  Integer,
  JsonObject,
  KeyValuePair,
  ListTagsForResourceResult,
  Location,
  LocationType,
  MaxResults,
  MemoryInfo,
  NextToken,
  OperationId,
  Region,
  RequestOptions,
  ResourceArn,
  String_,
  TagKey,
  TagMap,
  TagResourceRequest,
  TagResourceResult,
  TagValue,
  UntagResourceResult,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
