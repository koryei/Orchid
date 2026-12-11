/**
 * Public entry point for the GoDaddy Domains SDK and MCP server.
 */
export {
  ApiError,
  GoDaddyDomainsClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  Action,
  Address,
  ClientConfig,
  Contact,
  DNSRecord,
  DNSRecordCreate,
  DomainAvailableBulk,
  DomainAvailableResponse,
  DomainContacts,
  DomainDetail,
  DomainDetailV2,
  DomainForwarding,
  DomainForwardingCreate,
  DomainNotification,
  DomainPurchaseResponse,
  DomainPurchaseV2,
  DomainSuggestion,
  DomainSummary,
  DomainTransferAuthCode,
  DomainUpdate,
  EndpointSpec,
  FetchLike,
  HeaderMap,
  HttpMethod,
  Json,
  JsonSchema,
  LegalAgreement,
  Maintenance,
  MaintenanceDetail,
  PathParams,
  QueryParams,
  QueryScalar,
  QueryValue,
  RequestOptions,
  TldSummary,
} from "./client.js";

export { SecureDomainsClient, createSecureClient } from "./secure.js";
export { describeIssue, guarded } from "./guard.js";
export {
  TokenCache,
  assertPathParam,
  assertSafeHeader,
  assertSafeText,
  assertSafeToken,
  assertSafeUrl,
  encodePathParam,
  redact,
  sanitize,
} from "./security.js";
export type { TokenState } from "./security.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
