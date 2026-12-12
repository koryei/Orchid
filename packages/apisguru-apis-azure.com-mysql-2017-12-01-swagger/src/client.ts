/**
 * Zero-dependency TypeScript SDK for the Azure MySQL management API
 * (`apisguru-apis-azure.com-mysql-2017-12-01-swagger`).
 *
 * Servers, databases, firewall rules, VNET rules, configurations, advisors,
 * query/wait statistics and administrators for Azure Database for MySQL, using
 * only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The request engine, the route table, the input guards and the models live in
 * the shared `@factory/core` kit so this package only declares its surface.
 */
export {
  ApiError,
  MySqlClient,
  TimeoutError,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-mysql-2017-12-01-swagger/client-impl";
export {
  ROWS,
  SDK_ENDPOINTS,
  toolNameOf,
  type EndpointSpec,
  type Row,
} from "@factory/core/kits/apisguru-apis-azure.com-mysql-2017-12-01-swagger/endpoints";
export {
  assertSafePayload,
  boundedInputError,
  fillPath,
  isUnsafeKey,
  pathParamNames,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "@factory/core/kits/apisguru-apis-azure.com-mysql-2017-12-01-swagger/guards";
export type { Operations } from "@factory/core/kits/apisguru-apis-azure.com-mysql-2017-12-01-swagger/operations";
export type * from "@factory/core/kits/apisguru-apis-azure.com-mysql-2017-12-01-swagger/models";
