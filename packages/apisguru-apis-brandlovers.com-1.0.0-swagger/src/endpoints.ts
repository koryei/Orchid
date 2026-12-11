/**
 * Compact route table: one row per OpenAPI operation.
 *
 * Row layout: `METHOD path|operationId`. Everything else is derived: path
 * parameters come from the `{name}` segments of the template, query strings
 * from GET, and JSON bodies from POST/PUT/PATCH.
 */
export const ROWS: readonly string[] = [
  "GET /order/{orderId}|getOrder",
  "POST /order/{orderId}/shipment/cancel|cancelShipment",
  "POST /order/{orderId}/shipment/delivered|confirmShipmentDelivered",
  "POST /order/{orderId}/shipment/exchange|confirmShipmentExchange",
  "POST /order/{orderId}/shipment/return|confirmShipmentReturn",
  "POST /order/{orderId}/shipment/sent|markShipmentSent",
  "GET /orders|listOrders",
  "GET /orders/shipments/delivered|listDeliveredShipments",
  "POST /orders/shipments/delivered|bulkUpdateDeliveredShipments",
  "GET /orders/shipments/shipped|listShippedShipments",
  "POST /orders/shipments/shipped|bulkUpdateShippedShipments",
  "GET /orders/status/approved|listApprovedOrders",
  "GET /orders/status/canceled|listCanceledOrders",
  "GET /orders/status/delivered|listDeliveredOrders",
  "GET /orders/status/new|listNewOrders",
  "GET /orders/status/partiallyDelivered|listPartiallyDeliveredOrders",
  "GET /orders/status/partiallySent|listPartiallySentOrders",
  "GET /orders/status/sent|listSentOrders",
  "POST /product|createProduct",
  "GET /product/{skuSellerId}|getProduct",
  "PUT /product/{skuSellerId}|updateProduct",
  "PUT /product/{skuSellerId}/prices|updateProductPrices",
  "PUT /product/{skuSellerId}/status|updateProductStatus",
  "PUT /product/{skuSellerId}/stock|updateProductStock",
  "GET /products|listProducts",
  "POST /products|createProducts",
  "PUT /products/prices|bulkUpdateProductPrices",
  "GET /products/status|listProductStatuses",
  "PUT /products/status|bulkUpdateProductStatus",
  "GET /products/status/selling|listSellingProducts",
  "PUT /products/stocks|bulkUpdateProductStocks",
  "POST /ticket|createTicket",
  "POST /ticket/{ticketId}/message|addTicketMessage",
  "GET /ticket/{ticketId}/messages|listTicketMessages",
  "PUT /ticket/{ticketId}/status|updateTicketStatus",
  "GET /tickets|listTickets",
];
