/**
 * Public entry point of the setlist.fm SDK package.
 *
 * Re-exports the zero-dependency SDK client, its TypeScript types and the
 * semantic MCP server built on top of it.
 */

export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Artist,
  type ArtistsResult,
  type CitiesResult,
  type City,
  type ClientOptions,
  type Coords,
  type Country,
  type CountriesResult,
  type EndpointSpec,
  type FetchLike,
  type Page,
  type PageParams,
  type QueryValue,
  type RequestOptions,
  type SearchArtistsParams,
  type SearchCitiesParams,
  type SearchSetlistsParams,
  type SearchVenuesParams,
  type Set,
  type Setlist,
  type SetlistsResult,
  type Song,
  type Tour,
  type User,
  type Venue,
  type VenuesResult,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
