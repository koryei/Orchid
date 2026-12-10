export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  SDB_ACTIONS,
  SimpleDbClient,
  SimpleDbError,
  createClient,
} from "./client";

export { appendQuery, escapeXml, resolveSameOrigin, sanitizeHeaderValue, unescapeXml } from "./url";

export { findAll, findFirst, parseXml, renderDocument, renderElement, textOf } from "./xml";

export type {
  Attribute,
  BatchDeleteAttributesParams,
  BatchPutAttributesParams,
  CreateDomainParams,
  DeletableAttribute,
  DeletableItem,
  DeleteAttributesParams,
  DeleteDomainParams,
  DomainMetadataParams,
  DomainMetadataResult,
  EndpointSpec,
  GetAttributesParams,
  GetAttributesResult,
  Item,
  ListDomainsParams,
  ListDomainsResult,
  PutAttributesParams,
  ReplaceableAttribute,
  ReplaceableItem,
  RequestOptions,
  ResponseMetadata,
  SdbAction,
  SdkEndpoint,
  SelectParams,
  SelectResult,
  SimpleDbClientConfig,
  SimpleDbResult,
  UpdateCondition,
} from "./client";

export type { XmlFields, XmlNode, XmlValue } from "./xml";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
