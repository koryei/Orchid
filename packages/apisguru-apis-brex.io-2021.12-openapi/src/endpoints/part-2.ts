/**
 * Endpoint table, part 2 of 2.
 *
 * One row per OpenAPI operation: `"<METHOD> <path> <operationId>"`.
 * Rows are parsed once in `client.ts` into `SDK_ENDPOINTS`, which feeds both
 * the SDK method generator and the semantic MCP tool catalogue.
 */
export const PART_2 = [
  "GET /api/v1/pepsanction/monitor/list PepMonitorList",
  "POST /api/v1/pepsanction/monitor/unregister/{id} PepMonitorUnregister",
  "POST /api/v1/pepsanction/monitor/update/{id} PepMonitorUpdate",
  "POST /api/v1/pepsanction/order/{type}/{search} PepOrder",
  "GET /api/v1/pepsanction/retrieve/{id} PepRetrieve",
  "GET /api/v1/product/availability/{sku}/{subjectId} ProductAvailability",
  "GET /api/v1/product/catalog/{country} ProductCatalog",
  "GET /api/v1/product/notifier/{notifierId} ProductNotifier",
  "POST /api/v1/product/notifier/{orderId}/{type}/{uri} ProductNotifierCreate",
  "POST /api/v1/product/order/concierge ProductOrderConcierge",
  "POST /api/v1/product/order/ubo ProductOrderUbo",
  "POST /api/v1/product/order/{sku}/{option}/{subjectId} ProductOrderWithOption",
  "POST /api/v1/product/order/{sku}/{subjectId} ProductOrder",
  "GET /api/v1/product/search/{subjectId} ProductSearch",
  "GET /api/v1/product/status/{orderId} ProductStatus",
  "POST /api/v1/product/update/{action}/{orderId} ProductUpdateAction",
  "GET /api/v1/product/{orderId} ProductRetrieve",
  "GET /api/v1/system/countries SystemCountries",
  "GET /api/v1/system/health HealthCheck",
  "GET /api/v1/system/pricelist SystemPricelist",
  "GET /api/v1/tin-verification/basic-check TinVerificationBasicCheck",
  "GET /api/v1/tin-verification/comprehensive-check TinVerificationComprehensiveCheck",
  "GET /api/v1/tin-verification/name-lookup TinVerificationNameLookup",
  "POST /api/v1/vat-verification/basic-check/{country} VatBasic",
  "POST /api/v1/vat-verification/comprehensive-check/{country} VatComprehensive",
  "POST /api/v1/vat-verification/leveltwo-check/{country} VatLevelTwo",
  "POST /api/v1/vat-verification/lookup/{country} VatLookup",
] as const;
