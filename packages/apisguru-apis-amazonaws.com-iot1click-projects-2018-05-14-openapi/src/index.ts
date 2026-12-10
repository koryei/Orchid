export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  Iot1ClickProjectsApiError,
  Iot1ClickProjectsClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery, expandPath, resolveSameOrigin } from "./url";

export type { QueryValue } from "./url";

export type {
  AssociateDeviceWithPlacementRequest,
  AttributeMap,
  CreatePlacementRequest,
  CreateProjectRequest,
  DescribePlacementResponse,
  DescribeProjectResponse,
  DeviceId,
  DeviceTemplate,
  DeviceTemplateName,
  DevicesInPlacementRequest,
  DisassociateDeviceFromPlacementRequest,
  EndpointSpec,
  GetDevicesInPlacementResponse,
  Iot1ClickProjectsClientConfig,
  JsonObject,
  ListPlacementsRequest,
  ListPlacementsResponse,
  ListProjectsRequest,
  ListProjectsResponse,
  ListTagsForResourceResponse,
  PlacementDescription,
  PlacementName,
  PlacementSummary,
  PlacementTargetRequest,
  PlacementTemplate,
  ProjectDescription,
  ProjectName,
  ProjectSummary,
  ProjectTargetRequest,
  RequestOptions,
  ResourceArnRequest,
  SdkEndpoint,
  TagMap,
  TagResourceRequest,
  Time,
  UntagResourceRequest,
  UpdatePlacementRequest,
  UpdateProjectRequest,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
