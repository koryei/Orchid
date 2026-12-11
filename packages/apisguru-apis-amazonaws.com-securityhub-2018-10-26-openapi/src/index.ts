/**
 * Public entry point for the AWS Security Hub (2018-10-26) SDK and MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  ProtocolError,
  SDK_ENDPOINTS,
  SecurityHubApiError,
  SecurityHubClient,
  appendQuery,
  createClient,
  expandPath,
  findEndpoint,
  resolveSameOrigin,
} from "./client";
export type {
  AccountIdsRequest,
  AdminAccountIdRequest,
  AwsSecurityFindingIdentifier,
  CallOptions,
  DescribeProductsQuery,
  EndpointSpec,
  FindingFilters,
  GetFindingsRequest,
  JsonObject,
  ListMembersQuery,
  ListStandardsControlAssociationsQuery,
  NoteUpdate,
  PaginationBody,
  PaginationQuery,
  ProductArnRequest,
  QueryParams,
  QueryValue,
  RequestOptions,
  SecurityHubClientConfig,
  SortCriterion,
  TagRequest,
  UpdateFindingsRequest,
} from "./client";
export { DEFAULT_TOKEN_TTL_MS, TokenCache, TokenRefreshError } from "./auth";
export type { TokenProvider } from "./auth";
export { toSafeError } from "./errors";
export {
  MAX_PAYLOAD_DEPTH,
  MAX_PAYLOAD_NODES,
  REDACTED,
  assertSafeHeader,
  assertSafeHeaders,
  assertSafeKey,
  assertSafePathValue,
  assertSafePayload,
  expandPathTemplate,
  redactSecrets,
  redactText,
  resolveSameOriginPath,
  sanitizeJson,
} from "./guards";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool } from "./mcp";
