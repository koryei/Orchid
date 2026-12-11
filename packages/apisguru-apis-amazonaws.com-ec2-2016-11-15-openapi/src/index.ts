export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  Ec2ApiError,
  Ec2Client,
  SDK_ENDPOINTS,
  ACTION_METHODS,
  actionPath,
  appendQuery,
  createClient,
  parseXmlObject,
  resolveSameOrigin,
  serializeParams,
} from "./client";

export type {
  Ec2ClientConfig,
  Ec2Params,
  EndpointSpec,
  HttpMethod,
  JsonObject,
  RequestOptions,
} from "./client";

export { ACTION_NAMES } from "./actions";

export { OPERATIONS, findOperation } from "./operations";

export type { OperationDef, ParamDef, ParamKind } from "./operations";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools, schemaForAction } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
