/**
 * Zero-dependency TypeScript SDK for the College Football Data API
 * (`apisguru-apis-collegefootballdata.com-4.4.12-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in the shared endpoint table and
 * dispatched through one generic request function.
 */
import { TableClient, type ClientOptions, type QueryParams, type RequestOptions } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/http";
import { ENDPOINT_ROWS, SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/endpoints";
import type { ApiMethods } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/params";

export { ApiError, TimeoutError } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/http";
export type {
  ClientOptions,
  FetchLike,
  QueryParams,
  QueryValue,
  RequestOptions,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/http";
export type { EndpointSpec } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/endpoints";
export type { JsonObject, JsonValue } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/models";
export type { ApiMethods } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/params";
export { ENDPOINT_ROWS, SDK_ENDPOINTS };

const BASE_URL = "https://api.collegefootballdata.com";

/**
 * Typed client for the College Football Data API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CFBD_KEY });
 * const teams = await client.getTeams({ conference: "SEC" });
 */
export class OrchidClient extends TableClient {
  constructor(options: ClientOptions = {}) {
    super(options, BASE_URL);
  }
}

/** Typed method surface (declarations only; implementations are table-driven). */
export interface OrchidClient extends ApiMethods {}

type RouteHandler = (this: OrchidClient, p?: QueryParams, o?: RequestOptions) => Promise<unknown>;

const methods = OrchidClient.prototype as unknown as Record<string, RouteHandler | undefined>;
for (const [path, operationId] of ENDPOINT_ROWS) {
  methods[operationId] = function (this: OrchidClient, p?: QueryParams, o?: RequestOptions): Promise<unknown> {
    return this.call("GET", path, p ?? {}, o);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
