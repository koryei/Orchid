/**
 * Re-exports of the SDK client, MCP server and the defensive helpers.
 */

export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type InventoryParams,
  type RequestOptions,
  type SalesOrderListParams,
} from "./client";

export type {
  Customer,
  CustomerLocation,
  EndpointSpec,
  FetchLike,
  InventoryItemAvailability,
  PagedResult,
  QueryValue,
  SalesOrder,
  SalesOrderCommission,
  SalesOrderDiscount,
  SalesOrderLine,
  SalesOrderList,
  SalesOrderRotRut,
  SalesOrderRotRutDistribution,
  SalesOrderShipment,
  SalesOrderTax,
  WarehouseAvailability,
} from "./client";

export type {
  AddSalesOrderLinesCommand,
  NewSalesOrderCommand,
  NewSalesOrderLine,
  PatchSalesOrderCommand,
  PatchSalesOrderLine,
  PatchSalesOrderLinesCommand,
} from "./client";

export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "./mcp";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";

export {
  DEFAULT_PAYLOAD_LIMITS,
  assertBounded,
  assertPathSegment,
  assertSafeKey,
  sanitizeHeaderValue,
  sanitizeMessage,
} from "./security";
export type { PayloadLimits } from "./security";
