/**
 * Public entry point for the VTEX Checkout SDK and MCP server.
 */
export { ApiError, SDK_ENDPOINTS, VtexCheckoutClient, buildUrl, createClient } from "./client.js";

export type {
  Address,
  CartSimulationInput,
  CartSimulationResult,
  ClientConfig,
  ClientPreferences,
  ClientProfile,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  Json,
  LogisticsInfo,
  MarketingData,
  MerchantContextData,
  OrderForm,
  OrderFormConfiguration,
  OrderFormItem,
  OrderItemInput,
  OrderItemsInput,
  OrderItemsUpdateInput,
  PathParams,
  Payment,
  PaymentData,
  PlaceOrderFromExistingCart,
  PlaceOrderInput,
  PlaceOrderResult,
  QueryParams,
  QueryValue,
  RegionSellersResult,
  RequestOptions,
  ShippingData,
  SimulationItem,
  UserProfileResult,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
