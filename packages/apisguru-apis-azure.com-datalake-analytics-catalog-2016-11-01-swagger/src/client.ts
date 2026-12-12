/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics catalog
 * service (`apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger`).
 *
 * The transport (same-origin URL building, traversal-proof path parameters,
 * CRLF-safe headers, bounded payloads, timeouts, `Retry-After`-aware retries,
 * single-flight token refresh and secret redaction) lives in `@factory/core`,
 * and every operation is one row of the shared `ROWS` table, so this module
 * keeps only the public surface.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  CatalogTransport,
  PATH_PLACEHOLDER,
} from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/transport";
import {
  ROWS,
  SDK_ENDPOINTS,
  type Operation,
} from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/endpoints";
import type {
  CatalogOperations,
  ClientOptions,
  PathValue,
  QueryValue,
} from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/types";

export { ApiError } from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/transport";
export { ROWS, SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/endpoints";
export type {
  EndpointSpec,
  Operation,
} from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/endpoints";
export type * from "@factory/core/kits/apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger/types";

/** Runtime shape of one table-driven SDK method. */
type OperationDispatch = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

/**
 * Typed client for the Azure Data Lake Analytics catalog service.
 *
 * One method per endpoint row is installed from the table, so the class only
 * carries configuration and the typed surface is merged in by
 * {@link CatalogOperations}.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const databases = await client.catalogListDatabases({ top: 10 });
 */
export class OrchidClient extends CatalogTransport {
  constructor(options: ClientOptions = {}) {
    super(options);
    const self = this as unknown as Record<string, OperationDispatch>;
    for (const row of ROWS) {
      self[row[3]] = function dispatch(this: OrchidClient, ...args: unknown[]): Promise<unknown> {
        return this.call(row, args);
      };
    }
  }

  /** Dispatch one operation row with its positional arguments. */
  call(row: Operation, args: readonly unknown[]): Promise<unknown> {
    return super.call(row, args);
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    return super.buildUrl(pathTemplate, pathParams, query);
  }
}

/** Merges the typed operation surface into the client class. */
export interface OrchidClient extends CatalogOperations {}

/** Path placeholder pattern re-exported for callers building their own templates. */
export { PATH_PLACEHOLDER };

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
