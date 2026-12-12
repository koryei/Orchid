/**
 * Zero-dependency TypeScript SDK for the Azure Database for MariaDB management
 * API (`apisguru-apis-azure.com-mariadb-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The request engine, the operation table and the input guards live in the
 * shared `@factory/core` kit, so this package only declares its surface.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-mariadb-2018-06-01-swagger/client";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  Params,
  QueryValue,
  RequestOptions,
  ServerChildParams,
  ServerParams,
  SubscriptionParams,
} from "@factory/core/kits/apisguru-apis-azure.com-mariadb-2018-06-01-swagger/api-params";

export type * from "@factory/core/kits/apisguru-apis-azure.com-mariadb-2018-06-01-swagger/models";
