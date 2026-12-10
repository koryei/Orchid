/**
 * Public entry point for the BikeWise SDK and MCP server.
 */
export {
  ApiError,
  BikeWiseClient,
  DEFAULT_BASE_URL,
  INCIDENT_TYPES,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type Incident,
  type IncidentByIdParams,
  type IncidentFilters,
  type IncidentType,
  type IncidentsQuery,
  type IncidentsResponse,
  type LocationFeature,
  type LocationProperties,
  type LocationsQuery,
  type LocationsResponse,
  type PointGeometry,
  type RetryOptions,
  type SdkEndpoint,
} from "./client.js";

export {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  incidentByIdInput,
  incidentsQueryInput,
  locationMarkersQueryInput,
  locationsQueryInput,
  type IncidentByIdInput,
  type IncidentsQueryInput,
  type LocationsQueryInput,
  type McpServer,
  type McpTool,
} from "./mcp.js";
