/**
 * Zero-dependency TypeScript SDK for the Azure API Management Products API.
 *
 * The runtime lives in the shared `@factory/core` Products kit; this module
 * re-exports it so the package keeps its public surface while shipping almost
 * no source of its own.
 */
export * from "@factory/core/kits/apisguru-apis-azure.com-apimanagement-apimproducts-2018-06-01-preview-swagger/types";
export * from "@factory/core/kits/apisguru-apis-azure.com-apimanagement-apimproducts-2018-06-01-preview-swagger/params";
export {
  ApiError,
  OPERATION_SPECS,
  OPERATIONS,
  OrchidClient,
  ProductClient,
  SDK_ENDPOINTS,
  createClient,
  methodName,
} from "@factory/core/kits/apisguru-apis-azure.com-apimanagement-apimproducts-2018-06-01-preview-swagger/client";
export type {
  Operation,
  Row,
} from "@factory/core/kits/apisguru-apis-azure.com-apimanagement-apimproducts-2018-06-01-preview-swagger/client";
