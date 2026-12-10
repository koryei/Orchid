/**
 * Public entry point for the UK Parliament Commons Votes API SDK and MCP server.
 */
export {
  ApiError,
  CommonsVotesClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type Call,
  type ClientOptions,
  type DivisionGroupedByParty,
  type EndpointSpec,
  type FetchLike,
  type MemberSearchQueryParameters,
  type MemberVotingRecord,
  type PartyVoteResult,
  type PathParams,
  type PublishedDivision,
  type QueryParameters,
  type QueryValue,
  type RecordedMember,
  type ResponseFormat,
  type SearchQueryParameters,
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
