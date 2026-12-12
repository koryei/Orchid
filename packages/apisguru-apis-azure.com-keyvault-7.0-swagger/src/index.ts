export {
  ApiError,
  KeyVaultClient,
  SDK_ENDPOINTS,
  ValidationError,
  createClient,
  encodePathSegment,
  isPollutingKey,
  redact,
  sanitizeJson,
  serializeJsonBody,
} from "./client";
export type {
  Attributes,
  CertificateBundle,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonObject,
  JsonWebKey,
  KeyBundle,
  KeyOperationResult,
  KeyOperationsParameters,
  KeyVerifyParameters,
  KeyVerifyResult,
  ListResult,
  OperationId,
  QueryValue,
  RequestOptions,
  SasDefinitionBundle,
  SecretBundle,
  StorageBundle,
  Tags,
} from "./client";

export { OAuthTokenProvider, authorizedFetch } from "./auth";
export type { OAuthTokenProviderOptions, TokenCredential, TokenRequestOptions } from "./auth";

export {
  MCP_SERVER,
  MCP_TOOLS,
  OPERATION_META,
  buildInputSchema,
  createMcpServer,
  createMcpTools,
  listResultSchema,
  pathKey,
  resolvePath,
  resolveQuery,
  snakeCase,
} from "./mcp";
export type { McpServer, McpTextContent, McpTool, McpToolResult, OperationMeta } from "./mcp";
export { resolvePath as resolveOpenApiPath } from "./hardening";
