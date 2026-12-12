/**
 * Zero-dependency TypeScript SDK for the Ad Exchange Buyer API II (v2beta1).
 *
 * Every endpoint is one row of {@link ROUTES}: the SDK surface is generated
 * from that table, and all transport, retry and URL logic lives in
 * `@factory/core`. Uses only Web Standards: fetch, URL, Headers, AbortController.
 */
import {
  AdExchangeBuyerApiError,
  AdExchangeBuyerClient,
  DEFAULT_BASE_URL,
  operationId,
  type Route,
} from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/transport";
import {
  attachMethods,
  buildEndpoints,
  type MethodTable,
} from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/sdk-builders";
import { buildRoutes } from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/routes";
import type {
  AdExchangeBuyerClientConfig,
  EndpointSpec,
} from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/types";
import { ROUTES_PART_1 } from "./endpoints/part-1";
import { ROUTES_PART_2 } from "./endpoints/part-2";

export * from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/types";
export {
  AdExchangeBuyerApiError,
  AdExchangeBuyerClient,
  DEFAULT_BASE_URL,
  operationId,
  type Route,
} from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/transport";

const ROUTE_SPECS = buildRoutes([...ROUTES_PART_1, ...ROUTES_PART_2]);

/** Tool names of every route, the key of the generated method table. */
export type ToolName = (typeof ROUTE_SPECS)[number]["tool"];

/** Every route of the API, in the order the SDK methods are declared. */
export const ROUTES: readonly Route[] = ROUTE_SPECS.map(
  (route) => [route.method, route.path] as const
);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = buildEndpoints(ROUTE_SPECS);

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** The Ad Exchange Buyer client with one generated method per endpoint. */
export type AdExchangeBuyerSdk = AdExchangeBuyerClient & MethodTable<ToolName>;

/** Creates a client with the given configuration. */
export function createClient(config: AdExchangeBuyerClientConfig = {}): AdExchangeBuyerSdk {
  const client = new AdExchangeBuyerClient(config);
  return Object.assign(client, attachMethods(client, ROUTE_SPECS)) as AdExchangeBuyerSdk;
}
