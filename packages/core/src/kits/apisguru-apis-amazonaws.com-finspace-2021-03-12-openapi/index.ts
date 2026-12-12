/**
 * `@factory/core` kit for the Amazon FinSpace API (2021-03-12).
 *
 * Transfer of the package's HTTP pipeline, path/header hardening, bounded JSON
 * handling, Zod vocabulary and MCP tool factory into the shared core.
 */
export {
  appendQuery,
  assertSafeHeader,
  assertSafeValue,
  encodePathParam,
  fillPath,
  isUnsafeKey,
  resolveSameOrigin,
  safeAssign,
  splitTemplate,
  type QueryParams,
  type QueryValue,
  type TemplateParts,
} from "./paths";

export {
  assertJsonDepth,
  parseJsonBounded,
  redactSecrets,
  safeJsonStringify,
  sanitizeInput,
  MAX_INPUT_DEPTH,
  type JsonLimits,
} from "./security";

export {
  DEFAULT_BASE_URL,
  DEFAULT_JSON_LIMITS,
  DEFAULT_REGION,
  FinSpaceApiError,
  FinSpaceTransport,
  type CredentialRefresher,
  type EndpointSpec,
  type FinSpaceClientConfig,
  type JsonObject,
  type RequestOptions,
} from "./transport";

export {
  endpointSpecs,
  fieldName,
  fieldOptional,
  indexRows,
  isBodyMethod,
  methodName,
  parseRow,
  parseRows,
  pathParamNames,
  requiredQueryNames,
  type Row,
} from "./catalog";

export {
  buildInputSchema,
  changeRequestSchema,
  clientTokenSchema,
  clusterTypeSchema,
  dnsServerSchema,
  federationModeSchema,
  federationParametersSchema,
  iamRoleSchema,
  idSchema,
  maxResultsSchema,
  nameSchema,
  paginationTokenSchema,
  superuserParametersSchema,
  tagMapSchema,
  transitGatewayConfigurationSchema,
} from "./schemas";

export { defineMcpSurface, type McpSurface, type McpTool } from "./mcp-surface";
