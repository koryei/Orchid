/**
 * Public entry point for the Google People API v1 SDK and MCP server.
 */
export { PeopleClient, PeopleApiError, SDK_ENDPOINTS, buildUrl, encodePathValue } from "./client";
export type {
  PeopleClientOptions,
  QueryParams,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
  ContactGroupsListParams,
  ContactGroupsBatchGetParams,
  ContactGroupsDeleteParams,
  OtherContactsListParams,
  OtherContactsSearchParams,
  PeopleBatchGetParams,
  PeopleCreateContactParams,
  PeopleListDirectoryPeopleParams,
  PeopleSearchContactsParams,
  PeopleSearchDirectoryPeopleParams,
  PeopleGetParams,
  PeopleConnectionsListParams,
  PeopleDeleteContactPhotoParams,
  PeopleUpdateContactParams,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
