/**
 * Public entry point for the Service Consumer Management SDK and MCP server.
 */
export {
  ApiError,
  SDK_ENDPOINTS,
  ServiceConsumerManagementClient,
  buildUrl,
  createClient,
  encodeResourcePath,
  toQueryParams,
} from "./client.js";

export type {
  ClientConfig,
  CommonQuery,
  CreateProducerOverrideOptions,
  DeleteProducerOverrideOptions,
  EndpointSpec,
  FetchLike,
  GetLimitOptions,
  HttpMethod,
  Json,
  ListConsumerQuotaMetricsOptions,
  ListProducerOverridesOptions,
  Operation,
  PatchProducerOverrideOptions,
  QueryParams,
  QueryValue,
  QuotaSafetyCheck,
  QuotaView,
  RequestOptions,
  Status,
  V1Beta1ConsumerQuotaLimit,
  V1Beta1ConsumerQuotaMetric,
  V1Beta1ImportProducerOverridesRequest,
  V1Beta1ImportProducerOverridesResponse,
  V1Beta1ListConsumerQuotaMetricsResponse,
  V1Beta1ListProducerOverridesResponse,
  V1Beta1OverrideInlineSource,
  V1Beta1ProducerQuotaPolicy,
  V1Beta1QuotaBucket,
  V1Beta1QuotaOverride,
} from "./client.js";

export { EMPTY_INPUT_SCHEMA, MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
