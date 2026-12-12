/**
 * Zero-dependency TypeScript SDK for the Frankie Financial compliance API
 * (`apisguru-apis-frankiefinancial.io-1.5.3-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Shared request, retry, guard and endpoint-table helpers live in
 * `@factory/core`.
 */

import { EntityOperations } from "@factory/core/kits/apisguru-apis-frankiefinancial.io-1.5.3-swagger/operations-entity";
import { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-frankiefinancial.io-1.5.3-swagger/endpoints";
import type { ClientOptions } from "@factory/core/kits/apisguru-apis-frankiefinancial.io-1.5.3-swagger/types";

export { SDK_ENDPOINTS };
export { ApiError } from "@factory/core/kits/apisguru-apis-frankiefinancial.io-1.5.3-swagger/transport";

/** Typed client for the Frankie Financial compliance API. */
export class OrchidClient extends EntityOperations {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export type {
  ApiResult,
  BlacklistParams,
  BusinessCheckParams,
  BusinessOwnershipParams,
  BusinessReportsParams,
  CheckClassParams,
  ClientOptions,
  EndpointSpec,
  EntityChecksParams,
  EntityStatusParams,
  EntityVerifyParams,
  FetchLike,
  PuppyStatus,
  PushToMobileParams,
  QueryValue,
  QueryValues,
  RequestBody,
  RequestOptions,
  RetrieveParams,
  SetFlagParams,
  StatusParams,
  UpdateFlagsParams,
  UtilityCompareParams,
  WatchlistParams,
} from "@factory/core/kits/apisguru-apis-frankiefinancial.io-1.5.3-swagger/types";
