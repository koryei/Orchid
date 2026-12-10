export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  MacieApiError,
  MacieClient,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
} from "./client";

export { appendQuery, resolveSameOrigin } from "./url";

export type {
  AWSAccountId,
  AssociateMemberAccountRequest,
  AssociateS3ResourcesRequest,
  AssociateS3ResourcesResult,
  BucketName,
  ClassificationType,
  ClassificationTypeUpdate,
  DisassociateMemberAccountRequest,
  DisassociateS3ResourcesRequest,
  DisassociateS3ResourcesResult,
  EndpointSpec,
  ErrorCode,
  ExceptionMessage,
  FailedS3Resource,
  JsonObject,
  ListMemberAccountsRequest,
  ListMemberAccountsResult,
  ListS3ResourcesRequest,
  ListS3ResourcesResult,
  MacieClientConfig,
  MaxResults,
  MemberAccount,
  NextToken,
  Prefix,
  RequestOptions,
  S3ContinuousClassificationType,
  S3OneTimeClassificationType,
  S3Resource,
  S3ResourceClassification,
  S3ResourceClassificationUpdate,
  SdkEndpoint,
  UpdateS3ResourcesRequest,
  UpdateS3ResourcesResult,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
