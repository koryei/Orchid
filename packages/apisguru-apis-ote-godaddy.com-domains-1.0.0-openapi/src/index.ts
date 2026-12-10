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
  HttpMethod,
  Json,
  JsonSchema,
  LegalAgreement,
  Maintenance,
  MaintenanceDetail,
  QueryParams,
  QueryScalar,
  QueryValue,
  RequestOptions,
  TldSummary,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
