/**
 * Zero-dependency TypeScript SDK for the Azure Data Box Edge management API
 * (`apisguru-apis-azure.com-databoxedge-2019-08-01-swagger`).
 *
 * The implementation lives in `@factory/core` so it can be shared with the
 * other generated Azure resource-provider packages; this module is the stable
 * public entry point of the package.
 */
export {
  ApiError,
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/client";

export {
  DEVICES,
  DOC_PATHS,
  OPERATIONS_PATH,
  ROUTES,
  SDK_ENDPOINTS,
  SUBSCRIPTION_ROOT,
  methodName,
  pathParamNames,
  routePath,
} from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/endpoints";

export type {
  EndpointSpec,
  Route,
} from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/endpoints";

export type { OrchidOperations } from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/operations";

export type {
  ClientOptions,
  ContainerParams,
  DeviceParams,
  ExpandListOptions,
  FetchLike,
  FilterListOptions,
  NamedDeviceParams,
  PathParams,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  StorageAccountParams,
  SubscriptionParams,
} from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/params";

export type * from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/types";
