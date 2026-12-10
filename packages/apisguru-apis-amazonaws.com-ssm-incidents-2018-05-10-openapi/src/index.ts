export {
  SsmIncidentsClient,
  SsmIncidentsApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "./url";

export type { QueryParams, QueryValue, TemplateParts } from "./url";

export type {
  Arn,
  CreateReplicationSetInput,
  CreateResponsePlanInput,
  CreateTimelineEventInput,
  DeleteIncidentRecordInput,
  DeleteResourcePolicyInput,
  DeleteResponsePlanInput,
  DeleteTimelineEventInput,
  EndpointSpec,
  GetResponsePlanOutput,
  IncidentRecordStatus,
  JsonObject,
  ListIncidentRecordsInput,
  ListRelatedItemsInput,
  ListTagsForResourceOutput,
  ListTimelineEventsInput,
  NextToken,
  PaginationInput,
  PaginationQuery,
  PutResourcePolicyInput,
  PutResourcePolicyOutput,
  RegionMapInput,
  RequestOptions,
  SdkEndpoint,
  SsmIncidentsClientConfig,
  StartIncidentInput,
  StartIncidentOutput,
  TagMap,
  TagResourceInput,
  Timestamp,
  UpdateDeletionProtectionInput,
  UpdateIncidentRecordInput,
  UpdateRelatedItemsInput,
  UpdateReplicationSetInput,
  UpdateResponsePlanInput,
  UpdateTimelineEventInput,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
