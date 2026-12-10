export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  REQUEST_NAMESPACE,
  SDK_ENDPOINTS,
  STS_ACTIONS,
  StsClient,
  StsError,
  createClient,
  pathOf,
} from "./client";

export {
  allTagContent,
  appendQuery,
  escapeXml,
  resolveSameOrigin,
  sanitizeHeaderValue,
  tagContent,
  tagText,
  unescapeXml,
} from "./util";

export type { QueryValue, QueryValues } from "./util";

export type {
  AssumeRoleParams,
  AssumeRoleResult,
  AssumeRoleWithSamlParams,
  AssumeRoleWithSamlResult,
  AssumeRoleWithWebIdentityParams,
  AssumeRoleWithWebIdentityResult,
  AssumedRoleUser,
  Credentials,
  DecodeAuthorizationMessageParams,
  DecodeAuthorizationMessageResult,
  EndpointSpec,
  FederatedUser,
  GetAccessKeyInfoParams,
  GetAccessKeyInfoResult,
  GetCallerIdentityParams,
  GetCallerIdentityResult,
  GetFederationTokenParams,
  GetFederationTokenResult,
  GetSessionTokenParams,
  GetSessionTokenResult,
  HttpMethod,
  PolicyDescriptor,
  ProvidedContext,
  RequestOptions,
  SdkEndpoint,
  StsAction,
  StsClientConfig,
  StsResult,
  Tag,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
