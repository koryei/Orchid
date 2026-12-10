/**
 * Public entry point for the Twilio Messaging SDK and MCP server.
 */
export {
  ApiError,
  SDK_ENDPOINTS,
  TwilioMessagingClient,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  AlphaSenderListResponse,
  BrandRegistrationsListResponse,
  BrandVettingListResponse,
  ChannelSenderListResponse,
  ClientConfig,
  CreateAlphaSenderParams,
  CreateBrandRegistrationsParams,
  CreateBrandVettingParams,
  CreateExternalCampaignParams,
  CreatePhoneNumberParams,
  CreateServiceParams,
  CreateShortCodeParams,
  EndpointSpec,
  FetchLike,
  FormBody,
  FormValue,
  HttpMethod,
  Json,
  MessagingService,
  PageMeta,
  PageParams,
  PathParams,
  PhoneNumberListResponse,
  QueryParams,
  QueryValue,
  RequestOptions,
  Resource,
  ServiceListResponse,
  ShortCodeListResponse,
  TollfreeVerificationListResponse,
  UsAppToPersonListResponse,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
