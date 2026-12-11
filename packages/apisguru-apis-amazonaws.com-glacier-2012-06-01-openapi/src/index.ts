export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  GlacierApiError,
  GlacierClient,
  PATHS,
  SDK_ENDPOINTS,
  SERVICE_NAME,
  appendQuery,
  createClient,
} from "./client";

export type {
  AccountScoped,
  ArchiveCreationOutput,
  ArchiveScoped,
  CallOptions,
  CreateVaultOutput,
  DescribeVaultOutput,
  EndpointSpec,
  GetDataRetrievalPolicyOutput,
  GetJobOutputOutput,
  GetVaultAccessPolicyOutput,
  GetVaultLockOutput,
  GetVaultNotificationsOutput,
  GlacierClientConfig,
  GlacierJobDescription,
  InitiateJobOutput,
  InitiateMultipartUploadOutput,
  InitiateVaultLockOutput,
  JobScoped,
  JsonObject,
  ListJobsOutput,
  ListMultipartUploadsOutput,
  ListPartsOutput,
  ListProvisionedCapacityOutput,
  ListTagsForVaultOutput,
  ListVaultsOutput,
  LockScoped,
  PartListElement,
  ProvisionedCapacityDescription,
  PurchaseProvisionedCapacityOutput,
  QueryParams,
  RequestOptions,
  TagMap,
  UploadListElement,
  UploadMultipartPartOutput,
  UploadScoped,
  VaultScoped,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";

export {
  HardenedGlacierClient,
  createHardenedClient,
  guardedFetch,
} from "./hardened";

export type { HardenedClientConfig } from "./hardened";

export { callToolHardened, requireTool, validateToolInput } from "./mcp-guard";

export {
  AuthTokenProvider,
  MAX_JSON_DEPTH,
  MAX_JSON_NODES,
  UnsafeInputError,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  assertSameOrigin,
  collectSecrets,
  isForbiddenKey,
  jsonSafetyProblem,
  redactSecrets,
  redactUrl,
  safeErrorMessage,
  sanitizeTransportError,
} from "./security";

export type { JsonSafetyOptions, TokenFetcher } from "./security";
